# rssm-lab

The evaluation behind the [Kalman filter and RSSM post](../../app/blog/rssm-kalman-filter/page.tsx).

## Where the weights came from

`lib/rssm-lab/weights.json` holds a trained recurrent state-space model: a
32-unit GRU, a 4-dimensional stochastic state, 48-unit hidden layers in the
prior, posterior and decoder heads — 9,570 parameters in all. It was fitted
offline on simulated pendulum runs (50 steps of 0.1 s, random starting angle
and spin, random motor torque, Gaussian sensor noise σ = 0.15, a quarter of
readings dropped plus long gaps of 8–30 steps) for 4,000 Adam steps on a CPU,
against the ELBO with 0.6 free nats per step. Training is not reproduced here;
the weights are the artefact, and everything in this directory measures them.

## Run the evaluation

```bash
node scripts/rssm-lab/evaluate.mjs
```

No dependencies — it reads `lib/rssm-lab/weights.json`, re-implements the
forward pass, and takes about a minute. It writes
`lib/rssm-lab/results.json`, which Figure 6 and every number in section 8 of
the post read from, so re-running with different settings moves the figures and
the prose together.

## What it measures

Over 400 fresh episodes it scores three estimators on the same trajectories, by
distance from the true bob position:

| estimator | what it knows |
| --- | --- |
| raw sensor | nothing; believe the reading |
| RSSM | only what it learned from data |
| extended Kalman filter | the true equations of motion, the true torque, the true observation function and the true sensor variance |

The EKF is a yardstick rather than a competitor: it is handed everything the
RSSM had to infer, so it is close to the best any filter could do on this
problem. It carries a small process noise (1e-5 on angle, 1e-3 on angular
velocity) to stay numerically healthy, which flatters it slightly on the
blackout curve.

Two protocols: sensor always on (reported as `filtering`), and sensor cut at
step 25 for 30 steps (reported as `blackout`, one row per step without a
reading, plus the surprise on the first reading back in `recovery`).

## Files

- `evaluate.mjs` — the whole evaluation: model forward pass, pendulum
  integrator, EKF, and the aggregation.
- `../../lib/rssm-lab/model.ts` — the same forward pass in TypeScript, used by
  Figure 5 to run inference live in the browser. If you change one, change both.
- `../../lib/rssm-lab/data.ts` — typed access to `results.json`.
