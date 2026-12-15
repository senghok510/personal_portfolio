/**
 * Measures the RSSM in lib/rssm-lab/weights.json against two yardsticks on the
 * same pendulum trajectories: the raw sensor, and an extended Kalman filter
 * that is handed the true equations of motion and the true sensor noise.
 *
 * Writes lib/rssm-lab/results.json. Every number quoted in the post comes from
 * that file, so re-running this moves the prose with it.
 *
 *   node scripts/rssm-lab/evaluate.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const W = JSON.parse(readFileSync(resolve(ROOT, "lib/rssm-lab/weights.json"), "utf8"));

/* ------------------------------------------------------------- constants */

const H = 32, Z = 4, N = 24;
const DT = 0.1, G = 9.8, DAMP = 0.15, US = 3, SIG = 0.15, SUB = 4;

const EPISODES = 400;
const WARMUP = 10;      // steps dropped while the memory fills up
const FILTER_STEPS = 60; // sensor-on measurement window
const BLIND_AFTER = 25;  // sensor cut here in the blackout protocol
const BLIND_LEN = 30;

/* ------------------------------------------------------------------- rng */

function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function makeNormal(rand) {
  let spare = null;
  return () => {
    if (spare !== null) { const s = spare; spare = null; return s; }
    let u = 0; while (u === 0) u = rand();
    const v = rand(), r = Math.sqrt(-2 * Math.log(u));
    spare = r * Math.sin(2 * Math.PI * v);
    return r * Math.cos(2 * Math.PI * v);
  };
}

/* ----------------------------------------------------------------- model */

const mv = (M, x, b) => M.map((r, i) => { let s = b ? b[i] : 0; for (let j = 0; j < r.length; j++) s += r[j] * x[j]; return s; });
const sg = (x) => 0.5 * (Math.tanh(0.5 * x) + 1);
const sp = (x) => Math.log1p(Math.exp(-Math.abs(x))) + Math.max(x, 0);

function gru(h, x) {
  const gh = mv(W.Wr, h), gx = mv(W.Ur, x, W.br), o = new Array(H);
  for (let i = 0; i < H; i++) {
    const r = sg(gh[i] + gx[i]), u = sg(gh[H + i] + gx[H + i]);
    const c = Math.tanh(r * gh[2 * H + i] + gx[2 * H + i]);
    o[i] = u * h[i] + (1 - u) * c;
  }
  return o;
}
function head(x, A, b, M, bm, S, bs) {
  const e = mv(A, x, b).map(Math.tanh);
  return [mv(M, e, bm), mv(S, e, bs).map((v) => sp(v) + 0.03)];
}
const prior = (h) => head(h, W.P1, W.pb1, W.Pm, W.pbm, W.Ps, W.pbs);
const post = (h, o) => head(h.concat(o), W.Q1, W.qb1, W.Qm, W.qbm, W.Qs, W.qbs);
const dec = (h, z) => mv(W.D2, mv(W.D1, h.concat(z), W.db1).map(Math.tanh), W.db2);

/* --------------------------------------------------------------- physics */

function advance(theta, omega, a) {
  let th = theta, om = omega;
  for (let k = 0; k < SUB; k++) {
    om += (DT / SUB) * (-G * Math.sin(th) - DAMP * om + US * a);
    th += (DT / SUB) * om;
  }
  return [th, om];
}

/* ------------------------------------------------------------------- EKF */
// State (theta, omega). Measurement (sin theta, -cos theta) + noise.
// Given the true dynamics, the true torque and the true R, so it is close to
// the best any filter could do here — the yardstick, not a competitor.

const Q_EKF = [[1e-5, 0], [0, 1e-3]];

function mat2(a, b, c, d) { return [[a, b], [c, d]]; }
function mm(A, B) {
  return mat2(
    A[0][0] * B[0][0] + A[0][1] * B[1][0], A[0][0] * B[0][1] + A[0][1] * B[1][1],
    A[1][0] * B[0][0] + A[1][1] * B[1][0], A[1][0] * B[0][1] + A[1][1] * B[1][1],
  );
}
const T = (A) => mat2(A[0][0], A[1][0], A[0][1], A[1][1]);
const add = (A, B) => mat2(A[0][0] + B[0][0], A[0][1] + B[0][1], A[1][0] + B[1][0], A[1][1] + B[1][1]);

function ekfPredict(st, P, a) {
  const [th, om] = advance(st[0], st[1], a);
  // Numeric Jacobian of the 4-substep integrator — exact enough at eps = 1e-6.
  const eps = 1e-6;
  const [t1, o1] = advance(st[0] + eps, st[1], a);
  const [t2, o2] = advance(st[0], st[1] + eps, a);
  const F = mat2((t1 - th) / eps, (t2 - th) / eps, (o1 - om) / eps, (o2 - om) / eps);
  return [[th, om], add(mm(mm(F, P), T(F)), Q_EKF)];
}

function ekfUpdate(st, P, obs) {
  const th = st[0];
  // h(x) = (sin th, -cos th);  dh/dth = (cos th, sin th);  dh/dom = 0
  const Hm = [[Math.cos(th), 0], [Math.sin(th), 0]];
  // S = H P H^T + R   (2x2)
  const HP = [
    [Hm[0][0] * P[0][0] + Hm[0][1] * P[1][0], Hm[0][0] * P[0][1] + Hm[0][1] * P[1][1]],
    [Hm[1][0] * P[0][0] + Hm[1][1] * P[1][0], Hm[1][0] * P[0][1] + Hm[1][1] * P[1][1]],
  ];
  const S = mat2(
    HP[0][0] * Hm[0][0] + HP[0][1] * Hm[0][1] + SIG * SIG, HP[0][0] * Hm[1][0] + HP[0][1] * Hm[1][1],
    HP[1][0] * Hm[0][0] + HP[1][1] * Hm[0][1], HP[1][0] * Hm[1][0] + HP[1][1] * Hm[1][1] + SIG * SIG,
  );
  const det = S[0][0] * S[1][1] - S[0][1] * S[1][0];
  const Sinv = mat2(S[1][1] / det, -S[0][1] / det, -S[1][0] / det, S[0][0] / det);
  // K = P H^T S^-1  (2x2)
  const PHt = mat2(
    P[0][0] * Hm[0][0] + P[0][1] * Hm[0][1], P[0][0] * Hm[1][0] + P[0][1] * Hm[1][1],
    P[1][0] * Hm[0][0] + P[1][1] * Hm[0][1], P[1][0] * Hm[1][0] + P[1][1] * Hm[1][1],
  );
  const K = mm(PHt, Sinv);
  const innov = [obs[0] - Math.sin(th), obs[1] + Math.cos(th)];
  const stNew = [st[0] + K[0][0] * innov[0] + K[0][1] * innov[1], st[1] + K[1][0] * innov[0] + K[1][1] * innov[1]];
  const KH = mm(K, Hm);
  const IKH = mat2(1 - KH[0][0], -KH[0][1], -KH[1][0], 1 - KH[1][1]);
  return [stNew, mm(IKH, P), K, innov];
}

/* -------------------------------------------------------------- episodes */

/** One episode. `blindFrom`/`blindTo` give the sensor blackout window. */
function episode(seed, steps, blindFrom, blindTo) {
  const rand = makeRng(seed), rn = makeNormal(rand);
  let theta = 2.2 * (rand() < 0.5 ? -1 : 1), omega = 0, action = 0, prevAction = 0;

  const P = Array.from({ length: N }, () => ({
    h: new Array(H).fill(0), z: new Array(Z).fill(0), o: [0, 0],
  }));
  // The EKF starts knowing roughly where the bob is but nothing about its spin.
  let est = [theta + 0.3 * rn(), 0];
  let cov = mat2(0.09, 0, 0, 4);

  const rows = [];
  for (let t = 0; t < steps; t++) {
    const on = !(t >= blindFrom && t < blindTo);
    const tx = Math.sin(theta), ty = -Math.cos(theta);
    const obs = on ? [tx + SIG * rn(), ty + SIG * rn()] : null;

    // --- RSSM
    let kl = 0;
    for (const p of P) {
      p.h = gru(p.h, p.z.concat([prevAction]));
      const [pm, ps] = prior(p.h);
      let m = pm, s = ps;
      if (obs) {
        const [qm, qs] = post(p.h, obs);
        m = qm; s = qs;
        for (let i = 0; i < Z; i++) {
          kl += Math.log(ps[i] / qs[i]) + (qs[i] ** 2 + (qm[i] - pm[i]) ** 2) / (2 * ps[i] ** 2) - 0.5;
        }
      }
      p.z = m.map((v, i) => v + s[i] * rn());
      p.o = dec(p.h, p.z);
    }
    const mx = P.reduce((a, p) => a + p.o[0], 0) / N;
    const my = P.reduce((a, p) => a + p.o[1], 0) / N;
    const xs = P.map((p) => p.o[0]).sort((a, b) => a - b);
    const spread = xs[N - 3] - xs[2];

    // --- EKF, same information
    [est, cov] = ekfPredict(est, cov, prevAction);
    let innovNorm = 0;
    if (obs) {
      const [e2, c2, , innov] = ekfUpdate(est, cov, obs);
      est = e2; cov = c2;
      innovNorm = Math.hypot(innov[0], innov[1]);
    }
    const ex = Math.sin(est[0]), ey = -Math.cos(est[0]);

    rows.push({
      t,
      on,
      rssmErr: Math.hypot(mx - tx, my - ty),
      rssmSpread: spread,
      rssmKl: obs ? kl / N : 0,
      ekfErr: Math.hypot(ex - tx, ey - ty),
      ekfTrace: cov[0][0] + cov[1][1],
      ekfOmegaErr: Math.abs(est[1] - omega),
      sensorErr: obs ? Math.hypot(obs[0] - tx, obs[1] - ty) : null,
      innovNorm,
    });

    // --- world moves on
    if (rand() < 0.15) action = rand() * 2 - 1;
    [theta, omega] = advance(theta, omega, action);
    prevAction = action;
  }
  return rows;
}

/* ----------------------------------------------------------- aggregation */

const mean = (v) => v.reduce((a, b) => a + b, 0) / v.length;
function rms(v) { return Math.sqrt(mean(v.map((x) => x * x))); }
function quantile(v, q) {
  const s = [...v].sort((a, b) => a - b);
  const i = (s.length - 1) * q, lo = Math.floor(i), hi = Math.ceil(i);
  return s[lo] + (s[hi] - s[lo]) * (i - lo);
}

console.log(`filtering: ${EPISODES} episodes x ${FILTER_STEPS} steps`);
const filtRssm = [], filtEkf = [], filtSensor = [], filtKl = [], filtSpread = [];
for (let e = 0; e < EPISODES; e++) {
  const rows = episode(1000 + e, FILTER_STEPS, Infinity, Infinity);
  for (const r of rows.slice(WARMUP)) {
    filtRssm.push(r.rssmErr); filtEkf.push(r.ekfErr); filtSensor.push(r.sensorErr);
    filtKl.push(r.rssmKl); filtSpread.push(r.rssmSpread);
  }
}

console.log(`blackout: ${EPISODES} episodes, sensor off from step ${BLIND_AFTER} for ${BLIND_LEN}`);
const byBlind = Array.from({ length: BLIND_LEN + 1 }, () => ({ rssm: [], ekf: [], spread: [], trace: [] }));
const klAfter = [];
for (let e = 0; e < EPISODES; e++) {
  const rows = episode(5000 + e, BLIND_AFTER + BLIND_LEN + 6, BLIND_AFTER, BLIND_AFTER + BLIND_LEN);
  for (let k = 0; k <= BLIND_LEN; k++) {
    const r = rows[BLIND_AFTER + k - 1];
    if (!r) continue;
    byBlind[k].rssm.push(r.rssmErr); byBlind[k].ekf.push(r.ekfErr);
    byBlind[k].spread.push(r.rssmSpread); byBlind[k].trace.push(r.ekfTrace);
  }
  // Surprise on the first reading after the sensor comes back.
  const back = rows[BLIND_AFTER + BLIND_LEN];
  if (back) klAfter.push(back.rssmKl);
}

const results = {
  config: {
    episodes: EPISODES, warmup: WARMUP, filterSteps: FILTER_STEPS,
    blindAfter: BLIND_AFTER, blindLen: BLIND_LEN,
    particles: N, hDim: H, zDim: Z, dt: DT, sensorSigma: SIG,
    damping: DAMP, gravity: G, torqueScale: US,
  },
  filtering: {
    rssmRmse: rms(filtRssm),
    rssmMedian: quantile(filtRssm, 0.5),
    ekfRmse: rms(filtEkf),
    ekfMedian: quantile(filtEkf, 0.5),
    sensorRmse: rms(filtSensor),
    sensorMedian: quantile(filtSensor, 0.5),
    klMean: mean(filtKl),
    klMedian: quantile(filtKl, 0.5),
    spreadMean: mean(filtSpread),
  },
  blackout: byBlind.map((b, k) => ({
    stepsBlind: k,
    rssmErr: mean(b.rssm),
    rssmErrP90: quantile(b.rssm, 0.9),
    ekfErr: mean(b.ekf),
    rssmSpread: mean(b.spread),
    ekfTrace: mean(b.trace),
  })),
  recovery: { klFirstReading: mean(klAfter), klFilteringMean: mean(filtKl) },
};

writeFileSync(resolve(ROOT, "lib/rssm-lab/results.json"), `${JSON.stringify(results, null, 1)}\n`);
console.log(JSON.stringify(results.filtering, null, 2));
console.log("blackout (steps blind -> rssm err / ekf err / rssm spread):");
for (const b of results.blackout) {
  if (b.stepsBlind % 5 === 0) {
    console.log(`  ${String(b.stepsBlind).padStart(2)}  ${b.rssmErr.toFixed(3)}  ${b.ekfErr.toFixed(3)}  ${b.rssmSpread.toFixed(3)}`);
  }
}
console.log("recovery:", results.recovery);
