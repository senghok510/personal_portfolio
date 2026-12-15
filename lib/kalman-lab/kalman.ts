/**
 * A one-dimensional Kalman filter, and the train it watches.
 *
 * Everything the Kalman figures need: the two equations, the gain, and a
 * reproducible trajectory with a position-only sensor. The state is
 *
 *     x = (position, velocity)
 *
 * and only position is ever measured, so velocity has to be inferred from how
 * the position readings move — the same situation the pendulum model is in.
 */

export type Vec2 = readonly [number, number];
export type Mat2 = readonly [readonly [number, number], readonly [number, number]];

/* ------------------------------------------------------------------- rng */

/** mulberry32 — a small reproducible generator, so every figure redraws the same. */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeNormal(rand: () => number): () => number {
  let spare: number | null = null;
  return () => {
    if (spare !== null) {
      const s = spare;
      spare = null;
      return s;
    }
    let u = 0;
    while (u === 0) u = rand();
    const v = rand();
    const r = Math.sqrt(-2 * Math.log(u));
    spare = r * Math.sin(2 * Math.PI * v);
    return r * Math.cos(2 * Math.PI * v);
  };
}

/** Normal density, for drawing the belief curves. */
export function normalPdf(x: number, mu: number, sigma: number): number {
  const d = (x - mu) / sigma;
  return Math.exp(-0.5 * d * d) / (sigma * Math.sqrt(2 * Math.PI));
}

/* --------------------------------------------------- the scalar worked example
 * Figure 1 and Figure 2 run on a deliberately small version: one number to
 * track, one number measured, so every quantity in the update is visible at
 * once. The numbers below are the ones the post quotes.
 */

export const scalarExample = {
  /** Where we believe the train is, and how sure we are, in metres. */
  x0: 20,
  sigma0: 2,
  /** Believed speed, m/s, and the step, in seconds. */
  velocity: 10,
  dt: 1,
  /** How much the model itself can be wrong over one step, in metres. */
  sigmaQ: 1.5,
  /** Sensor noise, in metres. */
  sigmaR: 3,
  /** The reading that actually arrives. */
  z: 33.4,
} as const;

export type ScalarStep = {
  /** Belief carried in from the last step. */
  prior0: { mu: number; sigma: number };
  /** After predict: moved by the model, widened by the model's own error. */
  prior: { mu: number; sigma: number };
  /** The reading, as a belief in its own right. */
  measurement: { mu: number; sigma: number };
  /** After correct: the product of the two, which is narrower than either. */
  posterior: { mu: number; sigma: number };
  /** How far the reading fell from the prediction. */
  innovation: number;
  /** The fraction of that gap the filter actually walks. */
  gain: number;
};

/** The worked example, with the sensor noise and process noise as dials. */
export function scalarStep(
  sigmaR: number = scalarExample.sigmaR,
  sigmaQ: number = scalarExample.sigmaQ,
  z: number = scalarExample.z,
): ScalarStep {
  const { x0, sigma0, velocity, dt } = scalarExample;
  // predict: the mean rides the model, the variance only ever grows
  const muPrior = x0 + velocity * dt;
  const varPrior = sigma0 ** 2 + sigmaQ ** 2;
  // correct: the gain is the share of the gap the filter trusts
  const innovation = z - muPrior;
  const gain = varPrior / (varPrior + sigmaR ** 2);
  const muPost = muPrior + gain * innovation;
  const varPost = (1 - gain) * varPrior;
  return {
    prior0: { mu: x0, sigma: sigma0 },
    prior: { mu: muPrior, sigma: Math.sqrt(varPrior) },
    measurement: { mu: z, sigma: sigmaR },
    posterior: { mu: muPost, sigma: Math.sqrt(varPost) },
    innovation,
    gain,
  };
}

/* ------------------------------------------------- the two-state filter ---
 * Constant-velocity model:  position' = position + v dt,  v' = v.
 * The truth does not obey it — the train accelerates — which is exactly what
 * the process noise Q is there to cover.
 */

export const trackConfig = {
  dt: 0.5,
  steps: 70,
  /** Sensor noise on position, in metres. */
  sigmaR: 6,
  /** Process-noise strength: how much unmodelled acceleration we allow for. */
  q: 3.4,
  /** Where the sensor goes dark, and for how many steps. */
  blindFrom: 30,
  blindLen: 16,
} as const;

export type TrackPoint = {
  t: number;
  /** True position and velocity. */
  truePos: number;
  trueVel: number;
  /** Reading, or null during the blackout. */
  z: number | null;
  /** Belief after predict. */
  priorPos: number;
  priorPosSd: number;
  /** Belief after correct (equal to the prior when nothing arrived). */
  pos: number;
  posSd: number;
  vel: number;
  velSd: number;
  /** Gain on position, 0 when there was no reading. */
  gain: number;
  innovation: number;
  blind: boolean;
};

/**
 * The true motion: a train that speeds up, coasts, then brakes. None of this
 * is in the filter's model, so it is the filter's model being wrong on purpose.
 */
function trueAcceleration(t: number): number {
  if (t < 6) return 1.6;          // pulling away
  if (t < 17) return 0;           // coasting
  if (t < 22) return -1.4;        // easing off
  return 0.9 * Math.sin(t / 3.5); // the small shoves of real track
}

export function runTrack(
  opts: { sigmaR?: number; q?: number; blindFrom?: number; blindLen?: number; seed?: number } = {},
): TrackPoint[] {
  const sigmaR = opts.sigmaR ?? trackConfig.sigmaR;
  const q = opts.q ?? trackConfig.q;
  const blindFrom = opts.blindFrom ?? trackConfig.blindFrom;
  const blindLen = opts.blindLen ?? trackConfig.blindLen;
  const { dt, steps } = trackConfig;

  const rn = makeNormal(makeRng(opts.seed ?? 7));

  let truePos = 0;
  let trueVel = 4;

  // The filter opens vague about position and very vague about speed.
  let mu: [number, number] = [6, 0];
  let P: [[number, number], [number, number]] = [
    [100, 0],
    [0, 400],
  ];

  const out: TrackPoint[] = [];
  for (let t = 0; t < steps; t += 1) {
    // --- the world moves, then is measured
    const a = trueAcceleration(t * dt);
    trueVel += a * dt;
    truePos += trueVel * dt;
    const blind = t >= blindFrom && t < blindFrom + blindLen;
    const z = blind ? null : truePos + sigmaR * rn();

    // --- predict:  mu <- F mu,  P <- F P F' + Q
    const muP: [number, number] = [mu[0] + mu[1] * dt, mu[1]];
    const F00 = 1, F01 = dt, F10 = 0, F11 = 1;
    const FP: [[number, number], [number, number]] = [
      [F00 * P[0][0] + F01 * P[1][0], F00 * P[0][1] + F01 * P[1][1]],
      [F10 * P[0][0] + F11 * P[1][0], F10 * P[0][1] + F11 * P[1][1]],
    ];
    // Q for a constant-velocity model driven by white acceleration of
    // strength q: the standard [[dt^3/3, dt^2/2], [dt^2/2, dt]] q^2.
    const q2 = q * q;
    const Pp: [[number, number], [number, number]] = [
      [FP[0][0] * F00 + FP[0][1] * F01 + (q2 * dt ** 3) / 3, FP[0][0] * F10 + FP[0][1] * F11 + (q2 * dt ** 2) / 2],
      [FP[1][0] * F00 + FP[1][1] * F01 + (q2 * dt ** 2) / 2, FP[1][0] * F10 + FP[1][1] * F11 + q2 * dt],
    ];

    const priorPos = muP[0];
    const priorPosSd = Math.sqrt(Pp[0][0]);

    // --- correct, if there is anything to correct with.  H = [1 0].
    let muN = muP;
    let Pn = Pp;
    let gain = 0;
    let innovation = 0;
    if (z !== null) {
      const S = Pp[0][0] + sigmaR * sigmaR;
      const K: [number, number] = [Pp[0][0] / S, Pp[1][0] / S];
      innovation = z - muP[0];
      gain = K[0];
      muN = [muP[0] + K[0] * innovation, muP[1] + K[1] * innovation];
      // P <- (I - K H) P
      Pn = [
        [(1 - K[0]) * Pp[0][0], (1 - K[0]) * Pp[0][1]],
        [Pp[1][0] - K[1] * Pp[0][0], Pp[1][1] - K[1] * Pp[0][1]],
      ];
    }
    mu = muN;
    P = Pn;

    out.push({
      t,
      truePos,
      trueVel,
      z,
      priorPos,
      priorPosSd,
      pos: mu[0],
      posSd: Math.sqrt(Math.max(P[0][0], 1e-9)),
      vel: mu[1],
      velSd: Math.sqrt(Math.max(P[1][1], 1e-9)),
      gain,
      innovation,
      blind,
    });
  }
  return out;
}

/** Root-mean-square position error over a run, skipping the first few steps. */
export function trackRmse(points: TrackPoint[], skip = 6): { filter: number; sensor: number } {
  const rows = points.slice(skip);
  const f = rows.map((p) => p.pos - p.truePos);
  const s = rows.filter((p) => p.z !== null).map((p) => (p.z as number) - p.truePos);
  const rms = (v: number[]) => Math.sqrt(v.reduce((a, b) => a + b * b, 0) / Math.max(1, v.length));
  return { filter: rms(f), sensor: rms(s) };
}
