import { normalPdf } from "@/lib/kalman-lab/kalman";

export type BellOpts = {
  x0: number;
  x1: number;
  toX: (v: number) => number;
  baseline: number;
  heightScale: number;
  samples?: number;
  /**
   * How far out to draw, in standard deviations. A normal curve has infinite
   * support but nothing to show past about four σ, and drawing the whole
   * domain lays a stroke along the axis in the curve's own colour — with three
   * curves on one pair of axes, the last one drawn repaints the axis.
   */
  spanSigmas?: number;
};

/** The piece of the domain a curve is actually drawn over. */
function support(mu: number, sigma: number, opts: BellOpts): [number, number] {
  const k = opts.spanSigmas ?? 3.5;
  return [Math.max(opts.x0, mu - k * sigma), Math.min(opts.x1, mu + k * sigma)];
}

/**
 * The outline of a normal curve, as an open path: stroke this one.
 *
 * Every curve in a figure is drawn against the same `heightScale`, so a narrow
 * belief really is the tall one — all of them enclose the same area, which is
 * the fact the figure exists to show.
 */
export function bellPath(mu: number, sigma: number, opts: BellOpts): string {
  const { toX, baseline, heightScale, samples = 220 } = opts;
  const [lo, hi] = support(mu, sigma, opts);
  const pts: string[] = [];
  for (let i = 0; i <= samples; i += 1) {
    const v = lo + ((hi - lo) * i) / samples;
    const y = baseline - normalPdf(v, mu, sigma) * heightScale;
    pts.push(`${i === 0 ? "M" : "L"}${toX(v).toFixed(2)} ${y.toFixed(2)}`);
  }
  return pts.join(" ");
}

/** The same curve closed down to the baseline: fill this one, do not stroke it. */
export function bellArea(mu: number, sigma: number, opts: BellOpts): string {
  const { toX, baseline } = opts;
  const [lo, hi] = support(mu, sigma, opts);
  return `${bellPath(mu, sigma, opts)} L${toX(hi).toFixed(2)} ${baseline} L${toX(lo).toFixed(2)} ${baseline} Z`;
}

/** Height in pixels of a curve's peak above the baseline. */
export function bellPeak(sigma: number, heightScale: number): number {
  return normalPdf(0, 0, sigma) * heightScale;
}
