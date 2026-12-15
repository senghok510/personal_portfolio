// Types for results.json, written by scripts/rssm-lab/evaluate.mjs.
//
// Nothing in the post quotes a number about the pendulum that is not in this
// file. Re-running the script moves the figures and the prose together.

import raw from "./results.json";

export type RssmConfig = {
  episodes: number;
  warmup: number;
  filterSteps: number;
  blindAfter: number;
  blindLen: number;
  particles: number;
  hDim: number;
  zDim: number;
  dt: number;
  sensorSigma: number;
  damping: number;
  gravity: number;
  torqueScale: number;
};

/** Errors are distances from the true bob position, in bob radii. */
export type Filtering = {
  rssmRmse: number;
  rssmMedian: number;
  /** An extended Kalman filter handed the true dynamics and the true R. */
  ekfRmse: number;
  ekfMedian: number;
  /** Believing the raw reading. */
  sensorRmse: number;
  sensorMedian: number;
  klMean: number;
  klMedian: number;
  /** Mean 10th-to-90th-percentile width of the belief cloud, horizontally. */
  spreadMean: number;
};

export type BlackoutRow = {
  stepsBlind: number;
  rssmErr: number;
  rssmErrP90: number;
  ekfErr: number;
  rssmSpread: number;
  ekfTrace: number;
};

export type Recovery = {
  /** Surprise on the first reading after the blackout, in nats. */
  klFirstReading: number;
  klFilteringMean: number;
};

const data = raw as {
  config: RssmConfig;
  filtering: Filtering;
  blackout: BlackoutRow[];
  recovery: Recovery;
};

export const rssmConfig = data.config;
export const filtering = data.filtering;
export const blackout = data.blackout;
export const recovery = data.recovery;

/** Blackout row at a given number of steps without a reading. */
export function blindAt(k: number): BlackoutRow {
  return blackout[Math.min(k, blackout.length - 1)];
}

/** Seconds of real time a number of steps corresponds to. */
export const seconds = (steps: number) => steps * rssmConfig.dt;
