import { normalPdf } from "@/lib/kalman-lab/kalman";

/**
 * An SVG path for a normal curve over [x0, x1].
 *
 * `peak` fixes the drawn height of a unit-height curve, and every curve in a
 * figure is drawn against the same `heightScale` so that a narrow belief looks
 * tall and a wide one looks flat — which is the whole point: all three curves
 * enclose the same area, so the narrow one has to be the tall one.
 */
export function bellPath(
  mu: number,
  sigma: number,
  opts: {
    x0: number;
    x1: number;
    toX: (v: number) => number;
    baseline: number;
    heightScale: number;
    samples?: number;
    close?: boolean;
  },
): string {
  const { x0, x1, toX, baseline, heightScale, samples = 160, close = false } = opts;
  const pts: string[] = [];
  for (let i = 0; i <= samples; i += 1) {
    const v = x0 + ((x1 - x0) * i) / samples;
    const y = baseline - normalPdf(v, mu, sigma) * heightScale;
    pts.push(`${i === 0 ? "M" : "L"}${toX(v).toFixed(2)} ${y.toFixed(2)}`);
  }
  if (close) pts.push(`L${toX(x1).toFixed(2)} ${baseline} L${toX(x0).toFixed(2)} ${baseline} Z`);
  return pts.join(" ");
}
