"use client";

import { useId, useMemo, useState } from "react";
import { Counter, Figure } from "@/components/figures/figure-kit";
import { runTrack, trackConfig, trackRmse } from "@/lib/kalman-lab/kalman";
import { Mi } from "./math-face";

const W = 680;
const POS_H = 250;
const VEL_H = 180;
const PAD_L = 42;
const PAD_R = 14;
const PAD_T = 10;

const PRED = "#2563eb";
const MEAS = "#78716c";
const TRUE = "#1c1917";

function Slider({
  label, hint, value, min, max, step, onChange, format,
}: {
  label: React.ReactNode; hint: string; value: number; min: number; max: number; step: number;
  onChange: (v: number) => void; format: (v: number) => string;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="flex items-baseline justify-between gap-2 text-[11px]">
        <span className="font-medium tracking-[0.06em] text-stone-500 uppercase">{label}</span>
        <span className="font-mono text-xs text-stone-900">{format(value)}</span>
      </label>
      <input id={id} type="range" min={min} max={max} step={step} value={value}
             onChange={(e) => onChange(Number(e.target.value))}
             className="mt-1 h-6 w-full cursor-pointer accent-[var(--accent)]" />
      <p className="text-[10px] leading-snug text-stone-400">{hint}</p>
    </div>
  );
}

export function KalmanTrack() {
  const [sigmaR, setSigmaR] = useState<number>(trackConfig.sigmaR);
  const [q, setQ] = useState<number>(trackConfig.q);
  const [blindLen, setBlindLen] = useState<number>(trackConfig.blindLen);

  const points = useMemo(
    () => runTrack({ sigmaR, q, blindLen, blindFrom: trackConfig.blindFrom }),
    [sigmaR, q, blindLen],
  );
  const rmse = useMemo(() => trackRmse(points), [points]);

  const n = points.length;
  const innerW = W - PAD_L - PAD_R;
  const tx = (i: number) => PAD_L + (i / (n - 1)) * innerW;

  // Each panel is scaled to the signal — truth, readings and the estimate — and
  // the ±2σ band is clipped to the panel. Letting the band set the scale would
  // flatten the whole run every time a long blackout made it balloon.
  const pad = (lo: number, hi: number) => {
    const m = (hi - lo) * 0.08 || 1;
    return [lo - m, hi + m] as const;
  };
  const [posLo, posHi] = pad(
    Math.min(...points.map((p) => Math.min(p.truePos, p.pos, p.z ?? Infinity))),
    Math.max(...points.map((p) => Math.max(p.truePos, p.pos, p.z ?? -Infinity))),
  );
  const py = (v: number) => PAD_T + (1 - (v - posLo) / (posHi - posLo)) * (POS_H - PAD_T - 22);

  const [velLo, velHi] = pad(
    Math.min(...points.map((p) => Math.min(p.trueVel, p.vel))),
    Math.max(...points.map((p) => Math.max(p.trueVel, p.vel))),
  );
  const vy = (v: number) => PAD_T + (1 - (v - velLo) / (velHi - velLo)) * (VEL_H - PAD_T - 22);

  const band = (lo: (p: (typeof points)[number]) => number, hi: (p: (typeof points)[number]) => number,
                y: (v: number) => number) => {
    const up = points.map((p, i) => `${i === 0 ? "M" : "L"}${tx(i).toFixed(1)} ${y(hi(p)).toFixed(1)}`);
    const down = [...points].reverse().map((p, k) => `L${tx(n - 1 - k).toFixed(1)} ${y(lo(p)).toFixed(1)}`);
    return `${up.join(" ")} ${down.join(" ")} Z`;
  };
  const line = (v: (p: (typeof points)[number]) => number, y: (x: number) => number) =>
    points.map((p, i) => `${i === 0 ? "M" : "L"}${tx(i).toFixed(1)} ${y(v(p)).toFixed(1)}`).join(" ");

  const blindStart = trackConfig.blindFrom;
  const blindEnd = Math.min(n - 1, blindStart + blindLen);
  const atReturn = points[blindEnd] ?? points[n - 1];
  const growth = (points[blindEnd - 1]?.posSd ?? 0) / (points[blindStart - 1]?.posSd || 1);

  return (
    <Figure
      label="Figure 3"
      title="Tracking a train that only tells you where it is, never how fast"
      note={`${trackConfig.steps} steps · Δt = ${trackConfig.dt} s`}
      caption={
        <>
          Top: true position (black), radar readings (grey dots), the filter&rsquo;s estimate
          (blue) and its ±2σ band. Bottom: the same filter&rsquo;s belief about{" "}
          <em>speed</em>, which is never measured once — it is inferred entirely from how the
          position readings move. The shaded stretch is a sensor blackout: no readings, so the
          filter runs predict steps alone and the band fans out, from ±{(2 * (points[blindStart - 1]?.posSd ?? 0)).toFixed(1)} m
          to ±{(2 * (points[blindEnd - 1]?.posSd ?? 0)).toFixed(1)} m, a {growth.toFixed(1)}× widening.
          On the first reading back the gain jumps to {atReturn.gain.toFixed(2)} — the filter
          knows its own prediction is now the weaker opinion and all but discards it.
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_190px]">
        <div className="space-y-1">
          <svg viewBox={`0 0 ${W} ${POS_H}`} className="w-full" role="img"
               aria-label="Position: truth, readings, filter estimate and uncertainty band">
            <defs>
              <clipPath id="clip-pos">
                <rect x={0} y={0} width={W} height={POS_H - 20} />
              </clipPath>
            </defs>
            <rect x={tx(blindStart)} y={0} width={tx(blindEnd) - tx(blindStart)} height={POS_H - 20}
                  fill="#fef3c7" opacity={0.35} />
            <text x={(tx(blindStart) + tx(blindEnd)) / 2} y={14} textAnchor="middle"
                  className="fill-amber-700" style={{ fontSize: 10.5, fontWeight: 600 }}>
              sensor dark
            </text>
            <path d={band((p) => p.pos - 2 * p.posSd, (p) => p.pos + 2 * p.posSd, py)}
                  fill={PRED} opacity={0.2} clipPath="url(#clip-pos)" />
            <path d={line((p) => p.pos, py)} fill="none" stroke={PRED} strokeWidth={2} />
            <path d={line((p) => p.truePos, py)} fill="none" stroke={TRUE} strokeWidth={1.8} />
            {points.map((p, i) =>
              p.z === null ? null : (
                <circle key={i} cx={tx(i)} cy={py(p.z)} r={1.9} fill={MEAS} />
              ),
            )}
            <text x={2} y={py(posHi) + 4} className="fill-stone-400" style={{ fontSize: 10 }}>
              {Math.round(posHi)} m
            </text>
            <text x={2} y={py(posLo)} className="fill-stone-400" style={{ fontSize: 10 }}>
              {Math.round(posLo)} m
            </text>
            <text x={PAD_L} y={POS_H - 4} className="fill-stone-500"
                  style={{ fontSize: 11, fontWeight: 600 }}>position</text>
          </svg>

          <svg viewBox={`0 0 ${W} ${VEL_H}`} className="w-full" role="img"
               aria-label="Velocity: truth and the filter's inferred belief, never measured">
            <defs>
              <clipPath id="clip-vel">
                <rect x={0} y={0} width={W} height={VEL_H - 20} />
              </clipPath>
            </defs>
            <rect x={tx(blindStart)} y={0} width={tx(blindEnd) - tx(blindStart)} height={VEL_H - 20}
                  fill="#fef3c7" opacity={0.35} />
            <path d={band((p) => p.vel - 2 * p.velSd, (p) => p.vel + 2 * p.velSd, vy)}
                  fill={PRED} opacity={0.2} clipPath="url(#clip-vel)" />
            <path d={line((p) => p.vel, vy)} fill="none" stroke={PRED} strokeWidth={2} />
            <path d={line((p) => p.trueVel, vy)} fill="none" stroke={TRUE} strokeWidth={1.8} />
            <text x={2} y={vy(velHi) + 4} className="fill-stone-400" style={{ fontSize: 10 }}>
              {velHi.toFixed(0)}
            </text>
            <text x={2} y={vy(velLo)} className="fill-stone-400" style={{ fontSize: 10 }}>
              {velLo.toFixed(0)}
            </text>
            <text x={PAD_L} y={VEL_H - 4} className="fill-stone-500"
                  style={{ fontSize: 11, fontWeight: 600 }}>
              speed (m/s) — never measured, only inferred
            </text>
          </svg>
        </div>

        <div className="space-y-3">
          <Slider label={<span className="normal-case">Sensor noise σ<sub>R</sub></span>} hint="Spread of a single radar reading."
                  value={sigmaR} min={1} max={18} step={0.5} onChange={setSigmaR}
                  format={(v) => `${v.toFixed(1)} m`} />
          <Slider label={<span className="normal-case">Process noise <Mi>q</Mi></span>} hint="How much unmodelled acceleration the filter allows for."
                  value={q} min={0.2} max={10} step={0.2} onChange={setQ}
                  format={(v) => v.toFixed(1)} />
          <Slider label={<span className="normal-case">Blackout</span>} hint="Steps with no reading at all."
                  value={blindLen} min={0} max={30} step={1} onChange={setBlindLen}
                  format={(v) => `${v} steps`} />
          <div className="flex flex-wrap gap-1.5">
            <Counter label="filter RMSE" value={`${rmse.filter.toFixed(1)} m`} tone="accent" />
            <Counter label="raw sensor" value={`${rmse.sensor.toFixed(1)} m`} />
          </div>
        </div>
      </div>

      {/* Full width, under both columns: in the control column it left the
          charts stranded in the top third of the figure. */}
      <p className="mt-3 border-t border-stone-100 pt-3 text-[12px] leading-relaxed text-stone-500">
        Turn the process noise down far enough and the filter stops believing the readings, then
        lags behind every change of speed. Turn it up and the estimate becomes almost as jittery
        as the radar. Somewhere in between it beats the raw sensor by roughly a third.
      </p>
    </Figure>
  );
}
