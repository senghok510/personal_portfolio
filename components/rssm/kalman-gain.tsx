"use client";

import { useId, useMemo, useState } from "react";
import { Figure, Panel } from "@/components/figures/figure-kit";
import { bellArea, bellPath } from "./bell";
import { Mi } from "./math-face";
import { scalarExample, scalarStep } from "@/lib/kalman-lab/kalman";

const W = 680;
const Hh = 208;
const PAD_L = 30;
const PAD_R = 18;
const BASE = 178;
const X0 = 12;
const X1 = 46;
const HEIGHT = 580;

const toX = (v: number) => PAD_L + ((v - X0) / (X1 - X0)) * (W - PAD_L - PAD_R);
const bell = { x0: X0, x1: X1, toX, baseline: BASE, heightScale: HEIGHT };

const PRED = "#2563eb";
const MEAS = "#78716c";
const POST = "#d97706";

function Slider({
  label, hint, value, min, max, step, onChange, format,
}: {
  label: React.ReactNode;
  hint: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  format: (v: number) => string;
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

export function KalmanGain() {
  const [sigmaR, setSigmaR] = useState<number>(scalarExample.sigmaR);
  const [sigmaQ, setSigmaQ] = useState<number>(scalarExample.sigmaQ);
  const s = useMemo(() => scalarStep(sigmaR, sigmaQ), [sigmaR, sigmaQ]);

  const xPrior = toX(s.prior.mu);
  const xMeas = toX(s.measurement.mu);
  const xPost = toX(s.posterior.mu);

  const verdict =
    s.gain < 0.25
      ? "Barely listening. The reading nudges the belief and little more — this is a filter that trusts its own physics."
      : s.gain > 0.75
        ? "Barely remembering. The belief jumps almost onto the reading, which makes the filter about as noisy as the sensor."
        : "A working compromise. The belief lands between the two, closer to whichever was sharper.";

  return (
    <Figure
      label="Figure 2"
      title="The Kalman gain is a trust dial, and it sets itself"
      note="drag the two noises"
      caption={
        <>
          The gain <Mi>K</Mi> = <Mi>P</Mi><sup className="text-[0.7em]">−</sup>/(<Mi>P</Mi><sup className="text-[0.7em]">−</sup> + <Mi>R</Mi>) is not a hyperparameter.
          It falls out of the two spreads: make the sensor noisier and the belief stays with the
          prediction; make the model shakier and the belief lunges at the reading. Nothing else
          in the filter needs tuning once you have said how wrong each one usually is — which is
          exactly the thing an RSSM has to learn instead of being told.
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
        <div>
          <svg viewBox={`0 0 ${W} ${Hh}`} className="w-full" role="img"
               aria-label={`Prediction, reading and posterior with gain ${s.gain.toFixed(2)}`}>
            <line x1={PAD_L} y1={BASE} x2={W - PAD_R} y2={BASE} stroke="#d6d3d1" />
            {[15, 20, 25, 30, 35, 40, 45].map((t) => (
              <g key={t}>
                <line x1={toX(t)} y1={BASE} x2={toX(t)} y2={BASE + 4} stroke="#d6d3d1" />
                <text x={toX(t)} y={BASE + 17} textAnchor="middle" className="fill-stone-400"
                      style={{ fontSize: 11 }}>{t}</text>
              </g>
            ))}

            {/* filled and stroked separately — a closed path strokes its own
                bottom edge, which paints a false line along the axis */}
            <path d={bellArea(s.prior.mu, s.prior.sigma, bell)} fill="rgba(37,99,235,0.10)" />
            <path d={bellArea(s.measurement.mu, s.measurement.sigma, bell)}
                  fill="rgba(120,113,108,0.08)" />
            <path d={bellArea(s.posterior.mu, s.posterior.sigma, bell)} fill="rgba(217,119,6,0.16)" />
            <path d={bellPath(s.prior.mu, s.prior.sigma, bell)} fill="none" stroke={PRED}
                  strokeWidth={2} />
            <path d={bellPath(s.measurement.mu, s.measurement.sigma, bell)} fill="none"
                  stroke={MEAS} strokeWidth={2} strokeDasharray="6 3" />
            <path d={bellPath(s.posterior.mu, s.posterior.sigma, bell)} fill="none" stroke={POST}
                  strokeWidth={2.4} />

            {/* the three means, marked on the axis */}
            <line x1={xPrior} y1={BASE} x2={xPrior} y2={BASE - 6} stroke={PRED} strokeWidth={2} />
            <line x1={xMeas} y1={BASE} x2={xMeas} y2={BASE - 6} stroke={MEAS} strokeWidth={2} />
            <line x1={xPost} y1={BASE} x2={xPost} y2={BASE - 6} stroke={POST} strokeWidth={2} />
          </svg>

          {/* The dial lives on its own full-width track: the prediction and the
              reading are only a few metres apart, so a bar drawn between their
              positions on the axis is far too short to label. */}
          <div className="mt-2">
            <div className="flex items-baseline justify-between text-[11px] font-medium">
              <span style={{ color: PRED }}>K = 0 · keep the prediction</span>
              <span style={{ color: MEAS }}>K = 1 · take the reading</span>
            </div>
            <div className="relative mt-1 h-2 rounded-full bg-stone-200">
              <div className="absolute inset-y-0 left-0 rounded-full"
                   style={{ width: `${s.gain * 100}%`, background: POST }} />
              <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-sm"
                    style={{ left: `${s.gain * 100}%`, background: POST }} />
            </div>
            <p className="mt-2 text-center font-mono text-xs font-medium" style={{ color: POST }}>
              K = {s.gain.toFixed(2)}
            </p>
          </div>
        </div>

        <div className="space-y-3">
          <Slider label={<span className="normal-case">σ<sub>R</sub> — sensor noise</span>}
                  hint="How wrong a single reading usually is."
                  value={sigmaR} min={0.5} max={9} step={0.1} onChange={setSigmaR}
                  format={(v) => `${v.toFixed(1)} m`} />
          <Slider label={<span className="normal-case">σ<sub>Q</sub> — model error</span>}
                  hint="How wrong one step of dead reckoning usually is."
                  value={sigmaQ} min={0.1} max={9} step={0.1} onChange={setSigmaQ}
                  format={(v) => `${v.toFixed(1)} m`} />
          <Panel title="Posterior" aside={`σ ${s.posterior.sigma.toFixed(2)} m`}>
            <p className="font-mono text-sm text-stone-900">{s.posterior.mu.toFixed(2)} m</p>
            <p className="mt-1 text-[11px] leading-snug text-stone-500">
              {(s.gain * 100).toFixed(0)}% of the way from the prediction ({s.prior.mu.toFixed(1)} m)
              to the reading ({s.measurement.mu} m).
            </p>
          </Panel>
        </div>
      </div>

      <div aria-live="polite"
           className="mt-4 rounded-lg border-l-4 border-stone-300 bg-stone-50 px-4 py-3 text-sm leading-relaxed text-stone-700">
        {verdict}
      </div>
    </Figure>
  );
}
