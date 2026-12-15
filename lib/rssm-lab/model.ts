/**
 * The recurrent state-space model that runs in Figure 6, and the pendulum it
 * watches.
 *
 * The weights in `weights.json` were trained offline (see
 * `scripts/rssm-lab/`) on simulated pendulum runs: 50 steps of 0.1 s, random
 * start angle and spin, random motor torque, Gaussian sensor noise, and a
 * quarter of the sensor readings dropped so the model is forced to learn the
 * physics rather than lean on the sensor. Inference is a few dozen matrix
 * products per step, so all of it runs in the browser.
 *
 * Nothing here touches the DOM: the component owns the canvas, this owns the
 * mathematics.
 */
import weightsJson from "./weights.json";

type Weights = {
  /** GRU recurrent matrix, 3H x H, rows stacked [reset, update, candidate]. */
  Wr: number[][];
  /** GRU input matrix, 3H x (Z + 1) — the latent state and the last action. */
  Ur: number[][];
  br: number[];
  /** Prior head: hidden layer, then mean and std read-outs. */
  P1: number[][]; pb1: number[]; Pm: number[][]; pbm: number[]; Ps: number[][]; pbs: number[];
  /** Posterior head: same shape, but it also sees the observation. */
  Q1: number[][]; qb1: number[]; Qm: number[][]; qbm: number[]; Qs: number[][]; qbs: number[];
  /** Decoder: latent state back to a bob position. */
  D1: number[][]; db1: number[]; D2: number[][]; db2: number[];
};

const W = weightsJson as Weights;

/** Size of the deterministic memory h. */
export const H_DIM = 32;
/** Size of the stochastic state z. */
export const Z_DIM = 4;
/** Belief samples carried in parallel. */
export const N_PARTICLES = 24;

/** Physics, matching what the model was trained on. */
export const DT = 0.1;
const GRAVITY = 9.8;
const DAMPING = 0.15;
const TORQUE_SCALE = 3;
/** Standard deviation of the position sensor, in bob radii. */
export const SENSOR_SIGMA = 0.15;
/** Sub-steps of the integrator per model step. */
const SUBSTEPS = 4;

/* ------------------------------------------------------------------ maths */

/** Matrix times vector, plus an optional bias. */
function mv(M: number[][], x: number[], b?: number[]): number[] {
  const out = new Array<number>(M.length);
  for (let i = 0; i < M.length; i += 1) {
    const row = M[i];
    let s = b ? b[i] : 0;
    for (let j = 0; j < row.length; j += 1) s += row[j] * x[j];
    out[i] = s;
  }
  return out;
}

const sigmoid = (x: number) => 0.5 * (Math.tanh(0.5 * x) + 1);
/** softplus, written so it does not overflow for large |x|. */
const softplus = (x: number) => Math.log1p(Math.exp(-Math.abs(x))) + Math.max(x, 0);

/**
 * Standard normal draws, Box–Muller with the second value kept for next time.
 * A seedable generator is passed in so a figure can be reproducible.
 */
export function gaussian(rand: () => number): number {
  let u = 0;
  while (u === 0) u = rand();
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/** mulberry32 — small, fast, good enough for a figure, and reproducible. */
export function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ------------------------------------------------------------------ model */

/** One GRU step: h_t = GRU(h_{t-1}, [z_{t-1}, a_{t-1}]). */
export function gru(h: number[], x: number[]): number[] {
  const gh = mv(W.Wr, h);
  const gx = mv(W.Ur, x, W.br);
  const out = new Array<number>(H_DIM);
  for (let i = 0; i < H_DIM; i += 1) {
    const r = sigmoid(gh[i] + gx[i]);
    const u = sigmoid(gh[H_DIM + i] + gx[H_DIM + i]);
    const c = Math.tanh(r * gh[2 * H_DIM + i] + gx[2 * H_DIM + i]);
    out[i] = u * h[i] + (1 - u) * c;
  }
  return out;
}

export type Gaussian = { mu: number[]; sigma: number[] };

function head(
  x: number[],
  A: number[][], b: number[],
  M: number[][], bm: number[],
  S: number[][], bs: number[],
): Gaussian {
  const e = mv(A, x, b).map(Math.tanh);
  // The +0.03 floor keeps the std away from zero, which would make the KL blow up.
  return { mu: mv(M, e, bm), sigma: mv(S, e, bs).map((v) => softplus(v) + 0.03 ) };
}

/** p(z_t | h_t) — what the memory expects before the sensor speaks. */
export const prior = (h: number[]): Gaussian =>
  head(h, W.P1, W.pb1, W.Pm, W.pbm, W.Ps, W.pbs);

/** q(z_t | h_t, o_t) — the same guess, corrected by this step's reading. */
export const posterior = (h: number[], o: readonly number[]): Gaussian =>
  head([...h, ...o], W.Q1, W.qb1, W.Qm, W.qbm, W.Qs, W.qbs);

/** dec(h_t, z_t) — latent state back out to a bob position. */
export const decode = (h: number[], z: number[]): [number, number] => {
  const out = mv(W.D2, mv(W.D1, [...h, ...z], W.db1).map(Math.tanh), W.db2);
  return [out[0], out[1]];
};

/** KL( q ‖ p ) for diagonal Gaussians, in nats. The model's surprise. */
export function klDivergence(q: Gaussian, p: Gaussian): number {
  let kl = 0;
  for (let i = 0; i < q.mu.length; i += 1) {
    kl +=
      Math.log(p.sigma[i] / q.sigma[i]) +
      (q.sigma[i] ** 2 + (q.mu[i] - p.mu[i]) ** 2) / (2 * p.sigma[i] ** 2) -
      0.5;
  }
  return kl;
}

/* ------------------------------------------------------------------ world */

export type Particle = {
  h: number[];
  z: number[];
  /** Where this sample thinks the bob is, after decoding. */
  o: [number, number];
};

export type HistoryPoint = {
  /** True horizontal bob position. */
  x: number;
  /** Sensor reading, or null while the sensor is off. */
  o: number | null;
  /** 10th and 90th percentile of the belief samples. */
  lo: number;
  hi: number;
  /** Mean of the belief samples. */
  m: number;
  /** KL(posterior ‖ prior) in nats, 0 when there was nothing to correct with. */
  kl: number;
  /** True while the sensor was off. */
  dark: boolean;
};

export type WorldState = {
  /** Pendulum angle from straight down, radians. */
  theta: number;
  /** Angular velocity — the thing the model never sees. */
  omega: number;
  /** Motor torque applied this step, in [-1, 1]. */
  action: number;
  prevAction: number;
  step: number;
  sensorOn: boolean;
  /** Consecutive steps with no reading. */
  blind: number;
  particles: Particle[];
  /** Angle at the previous step, so the canvas can interpolate between them. */
  prevTheta: number;
  curTheta: number;
  /** Belief positions at the previous step, for the same reason. */
  prevBelief: [number, number][] | null;
  kl: number;
  /** Distance from the mean belief to the true bob. */
  error: number;
  obs: [number, number] | null;
  history: HistoryPoint[];
};

export const HISTORY_LENGTH = 150;

export function initialWorld(rand: () => number): WorldState {
  const world: WorldState = {
    theta: 2.2 * (rand() < 0.5 ? -1 : 1),
    omega: 0,
    action: 0,
    prevAction: 0,
    step: 0,
    sensorOn: true,
    blind: 0,
    particles: Array.from({ length: N_PARTICLES }, () => ({
      h: new Array<number>(H_DIM).fill(0),
      z: new Array<number>(Z_DIM).fill(0),
      o: [0, 0] as [number, number],
    })),
    prevTheta: 0,
    curTheta: 0,
    prevBelief: null,
    kl: 0,
    error: 0,
    obs: null,
    history: [],
  };
  return world;
}

export type StepInput = {
  /** Torque to apply, or null to pick one at random the way training did. */
  torque: number | null;
  /** A one-off shove, added straight to the angular velocity. */
  kick: number;
};

/**
 * One turn of the loop, in the order the model experiences it: the sensor
 * reads the current state, every belief sample advances its memory and draws
 * a latent state, then the physics moves on.
 *
 * Mutates `w` in place — the component holds it in a ref and re-renders from
 * the derived read-outs, which is far cheaper than cloning 24 particles at
 * 10 Hz.
 */
export function stepWorld(w: WorldState, input: StepInput, rand: () => number): void {
  w.prevTheta = w.curTheta;
  w.curTheta = w.theta;

  // 1. The world. The sensor sees position only, and sees it badly.
  const tx = Math.sin(w.theta);
  const ty = -Math.cos(w.theta);
  w.obs = w.sensorOn
    ? [tx + SENSOR_SIGMA * gaussian(rand), ty + SENSOR_SIGMA * gaussian(rand)]
    : null;

  // 2. The model. Each sample carries its own memory, so the spread across
  //    samples is itself part of the belief.
  w.prevBelief = w.particles.map((p) => [...p.o] as [number, number]);
  let kl = 0;
  for (const p of w.particles) {
    p.h = gru(p.h, [...p.z, w.prevAction]);
    const pri = prior(p.h);
    let use = pri;
    if (w.obs) {
      const post = posterior(p.h, w.obs);
      use = post;
      kl += klDivergence(post, pri);
    }
    p.z = use.mu.map((v, i) => v + use.sigma[i] * gaussian(rand));
    p.o = decode(p.h, p.z);
  }
  w.kl = w.obs ? kl / N_PARTICLES : 0;
  w.blind = w.obs ? 0 : w.blind + 1;

  const xs = w.particles.map((p) => p.o[0]).sort((a, b) => a - b);
  const mx = w.particles.reduce((a, p) => a + p.o[0], 0) / N_PARTICLES;
  const my = w.particles.reduce((a, p) => a + p.o[1], 0) / N_PARTICLES;
  w.error = Math.hypot(mx - tx, my - ty);

  w.history.push({
    x: tx,
    o: w.obs ? w.obs[0] : null,
    lo: xs[2],
    hi: xs[N_PARTICLES - 3],
    m: mx,
    kl: w.kl,
    dark: !w.obs,
  });
  if (w.history.length > HISTORY_LENGTH) w.history.shift();

  // 3. Choose a torque, then integrate. Training used a torque that changes
  //    at random about once every seven steps, so "random" means that here.
  if (input.torque === null) {
    if (rand() < 0.15) w.action = rand() * 2 - 1;
  } else {
    w.action = input.torque;
  }
  if (input.kick) {
    w.action = input.kick;
    w.omega += input.kick * 3;
  }
  for (let k = 0; k < SUBSTEPS; k += 1) {
    w.omega +=
      (DT / SUBSTEPS) * (-GRAVITY * Math.sin(w.theta) - DAMPING * w.omega + TORQUE_SCALE * w.action);
    w.theta += (DT / SUBSTEPS) * w.omega;
  }
  w.prevAction = w.action;
  w.step += 1;
}
