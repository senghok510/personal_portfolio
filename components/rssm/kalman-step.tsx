"use client";

import { useRef } from "react";
import { motion } from "motion/react";
import { Counter, Figure, NowLine, Transport } from "@/components/figures/figure-kit";
import { usePlayer } from "@/components/figures/use-player";
import { bellArea, bellPath, bellPeak } from "./bell";
import { scalarExample, scalarStep } from "@/lib/kalman-lab/kalman";

const W = 680;
const Hh = 300;
const PAD_L = 34;
const PAD_R = 18;
const BASE = 236;
const X0 = 12;
const X1 = 46;

const step = scalarStep();
const toX = (v: number) => PAD_L + ((v - X0) / (X1 - X0)) * (W - PAD_L - PAD_R);
/** One scale for every curve, so narrower really does mean taller. */
const HEIGHT = 560;

const BELL = { x0: X0, x1: X1, toX, baseline: BASE, heightScale: HEIGHT } as const;

/**
 * Where each curve's peak lands, so labels can be placed from the drawing
 * rather than from guesses. Changing a σ in the worked example moves the
 * labels with the curves instead of leaving them sitting on top of them.
 */
const peakY = (sigma: number) => BASE - bellPeak(sigma, HEIGHT);
const PEAK = {
  prior0: peakY(step.prior0.sigma),
  prior: peakY(step.prior.sigma),
  meas: peakY(step.measurement.sigma),
  post: peakY(step.posterior.sigma),
};
/** Labels sit this far above their own peak, on a short leader line. */
const LEAD = 16;

/**
 * The four label rows. Each is above every curve at the x it occupies, which
 * is why they are written down here rather than next to each <text>: the three
 * right-hand curves peak within 60 px of each other, so the prediction's label
 * is thrown left and the reading's right, and only the posterior — the tallest
 * — gets to put its label straight above itself.
 */
const POST_LABEL_Y = 18;
const SHIFT_Y = 52;
const PRIOR_LABEL_Y = 120;
const MEAS_LABEL_Y = 140;

const INK = "#1c1917";
const PRED = "#2563eb";
const MEAS = "#78716c";
const POST = "#d97706";

type Stage = {
  key: string;
  label: string;
  title: string;
  body: React.ReactNode;
};

const STAGES: Stage[] = [
  {
    key: "was",
    label: "Step 0 — the belief you start with",
    title: "Where the train was",
    body: (
      <>
        Last step ended with a belief, not a number: the train is near{" "}
        <b>{scalarExample.x0} m</b>, give or take <b>{scalarExample.sigma0} m</b>. The whole
        filter is built on never collapsing that into a single answer.
      </>
    ),
  },
  {
    key: "predict",
    label: "Step 1 — predict",
    title: "Push it forward on the model alone",
    body: (
      <>
        The train was doing {scalarExample.velocity} m/s, so after{" "}
        {scalarExample.dt} s the belief slides {scalarExample.velocity * scalarExample.dt} m to the
        right, to <b>{step.prior.mu} m</b>. And it gets <em>wider</em>: the model is not perfect, so{" "}
        {scalarExample.sigmaQ} m of model error is added in quadrature and the spread grows from{" "}
        {scalarExample.sigma0} m to <b>{step.prior.sigma.toFixed(2)} m</b>. Predicting always costs
        you certainty. This widened belief is the <b>prior</b>.
      </>
    ),
  },
  {
    key: "measure",
    label: "Step 2 — a reading arrives",
    title: "The sensor has its own opinion",
    body: (
      <>
        The trackside radar says <b>{scalarExample.z} m</b>. It is off by{" "}
        {scalarExample.sigmaR} m on a typical day, so it is a belief too — a wider one than the
        prediction. The gap between them, <b>{step.innovation.toFixed(1)} m</b>, is the{" "}
        <em>innovation</em>: the only genuinely new information in the reading.
      </>
    ),
  },
  {
    key: "correct",
    label: "Step 3 — correct",
    title: "Multiply the two and you get the posterior",
    body: (
      <>
        Two Gaussian opinions multiply into a third. Its mean,{" "}
        <b>{step.posterior.mu.toFixed(1)} m</b>, lands{" "}
        {(step.gain * 100).toFixed(0)}% of the way from the prediction to the reading — not
        halfway, because the prediction was the sharper of the two. And its spread,{" "}
        <b>{step.posterior.sigma.toFixed(2)} m</b>, is smaller than <em>either</em> input. That
        is the <b>posterior</b>, and it is step 0 of the next loop.
      </>
    ),
  },
];

export function KalmanStep() {
  const rootRef = useRef<HTMLElement>(null);
  const player = usePlayer({
    count: STAGES.length,
    stepMs: 2400,
    dwellOn: [3],
    autoPlayWhenVisible: rootRef,
  });
  const i = player.index;
  const stage = STAGES[i];

  const showOld = i === 0;
  const showPrior = i >= 1;
  const showMeas = i >= 2;
  const showPost = i >= 3;

  const ticks = [15, 20, 25, 30, 35, 40, 45];

  return (
    <Figure
      rootRef={rootRef}
      label="Figure 1"
      title="One turn of the loop: predict, then correct"
      note="curves are beliefs, not readings"
      caption={
        <>
          The same quantity — where the train is — believed four different ways in the space of
          one second. Predicting moves the belief and widens it; correcting pulls it toward the
          reading and narrows it. The posterior is narrower than the prediction{" "}
          <em>and</em> narrower than the reading, which is the whole reason to bother: two weak
          opinions combine into one stronger one. All four curves enclose the same area, so
          narrower is drawn taller.
        </>
      }
    >
      <svg viewBox={`0 0 ${W} ${Hh}`} className="w-full" role="img"
           aria-label="Normal curves for the previous belief, the prediction, the sensor reading and the posterior">
        {/* axis */}
        <line x1={PAD_L} y1={BASE} x2={W - PAD_R} y2={BASE} stroke="#d6d3d1" strokeWidth={1} />
        {ticks.map((t) => (
          <g key={t}>
            <line x1={toX(t)} y1={BASE} x2={toX(t)} y2={BASE + 5} stroke="#d6d3d1" />
            <text x={toX(t)} y={BASE + 18} textAnchor="middle" className="fill-stone-400"
                  style={{ fontSize: 11 }}>
              {t}
            </text>
          </g>
        ))}
        <text x={W - PAD_R} y={BASE + 48} textAnchor="end" className="fill-stone-400"
              style={{ fontSize: 11 }}>
          position along the track (m)
        </text>

        {/* step 0 — the belief carried in */}
        <motion.g animate={{ opacity: showOld ? 1 : 0.22 }} transition={{ duration: 0.4 }}>
          <path d={bellArea(step.prior0.mu, step.prior0.sigma, BELL)} fill="#e7e5e4" />
          <path d={bellPath(step.prior0.mu, step.prior0.sigma, BELL)} fill="none" stroke={INK}
                strokeWidth={1.4} strokeDasharray="4 3" />
          <line x1={toX(step.prior0.mu)} y1={PEAK.prior0 - 4} x2={toX(step.prior0.mu)}
                y2={PEAK.prior0 - LEAD + 3} stroke="#a8a29e" strokeWidth={1} />
          <text x={toX(step.prior0.mu)} y={PEAK.prior0 - LEAD - 17} textAnchor="middle"
                className="fill-stone-500" style={{ fontSize: 12, fontWeight: 500 }}>
            last step&rsquo;s belief
          </text>
          <text x={toX(step.prior0.mu)} y={PEAK.prior0 - LEAD - 4} textAnchor="middle"
                className="fill-stone-400" style={{ fontSize: 11 }}>
            μ {step.prior0.mu.toFixed(1)} · σ {step.prior0.sigma.toFixed(2)}
          </text>
        </motion.g>

        {/* the shift */}
        {showPrior ? (
          <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
            <line x1={toX(step.prior0.mu)} y1={SHIFT_Y} x2={toX(step.prior.mu) - 6}
                  y2={SHIFT_Y} stroke={PRED} strokeWidth={1.4} />
            <path d={`M${toX(step.prior.mu)} ${SHIFT_Y} l-7 -4 v8 z`} fill={PRED} />
            <text x={(toX(step.prior0.mu) + toX(step.prior.mu)) / 2} y={SHIFT_Y - 7}
                  textAnchor="middle" fill={PRED} style={{ fontSize: 11.5, fontWeight: 500 }}>
              + v·Δt = +{scalarExample.velocity * scalarExample.dt} m
            </text>
          </motion.g>
        ) : null}

        {/* step 1 — prior */}
        {showPrior ? (
          <motion.g
            initial={{ opacity: 0, scaleY: 0.6 }}
            animate={{ opacity: 1, scaleY: 1 }}
            style={{ transformOrigin: `0px ${BASE}px` }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          >
            <path d={bellArea(step.prior.mu, step.prior.sigma, BELL)} fill="rgba(37,99,235,0.10)" />
            <path d={bellPath(step.prior.mu, step.prior.sigma, BELL)} fill="none" stroke={PRED}
                  strokeWidth={2} />
          </motion.g>
        ) : null}
        {showPrior ? (
          <g>
            {/* The prior's label goes out to the left: the prediction, the
                reading and the posterior are only a few metres apart, so three
                centred labels would sit on top of each other. */}
            <line x1={toX(step.prior.mu) - 2} y1={PEAK.prior - 5}
                  x2={toX(step.prior.mu) - 26} y2={PRIOR_LABEL_Y + 4} stroke={PRED}
                  strokeWidth={1} />
            <text x={toX(step.prior.mu) - 30} y={PRIOR_LABEL_Y + 8} textAnchor="end" fill={PRED}
                  style={{ fontSize: 12.5, fontWeight: 600 }}>
              prior — the prediction
            </text>
            <text x={toX(step.prior.mu) - 30} y={PRIOR_LABEL_Y + 23} textAnchor="end" fill={PRED}
                  style={{ fontSize: 11 }}>
              μ {step.prior.mu.toFixed(1)} · σ {step.prior.sigma.toFixed(2)}
            </text>
          </g>
        ) : null}

        {/* step 2 — measurement */}
        {showMeas ? (
          <motion.g initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45 }}>
            <path d={bellArea(step.measurement.mu, step.measurement.sigma, BELL)}
                  fill="rgba(120,113,108,0.10)" />
            <path d={bellPath(step.measurement.mu, step.measurement.sigma, BELL)} fill="none"
                  stroke={MEAS} strokeWidth={2} strokeDasharray="6 3" />
            {/* and the reading's goes out to the right, for the same reason */}
            <line x1={toX(step.measurement.mu) + 2} y1={PEAK.meas - 5}
                  x2={toX(step.measurement.mu) + 26} y2={MEAS_LABEL_Y + 4} stroke={MEAS}
                  strokeWidth={1} />
            <text x={toX(step.measurement.mu) + 30} y={MEAS_LABEL_Y + 8} textAnchor="start"
                  fill={MEAS} style={{ fontSize: 12.5, fontWeight: 600 }}>
              the sensor reading
            </text>
            <text x={toX(step.measurement.mu) + 30} y={MEAS_LABEL_Y + 23} textAnchor="start"
                  fill={MEAS} style={{ fontSize: 11 }}>
              μ {step.measurement.mu.toFixed(1)} · σ {step.measurement.sigma.toFixed(2)}
            </text>
          </motion.g>
        ) : null}

        {/* the innovation, drawn last and below the axis so no curve covers it */}
        {showMeas ? (
          <motion.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }}>
            <line x1={toX(step.prior.mu)} y1={BASE + 30} x2={toX(step.measurement.mu)}
                  y2={BASE + 30} stroke={MEAS} strokeWidth={1.2} />
            <line x1={toX(step.prior.mu)} y1={BASE + 26} x2={toX(step.prior.mu)} y2={BASE + 34}
                  stroke={MEAS} strokeWidth={1.2} />
            <line x1={toX(step.measurement.mu)} y1={BASE + 26} x2={toX(step.measurement.mu)}
                  y2={BASE + 34} stroke={MEAS} strokeWidth={1.2} />
            <text x={(toX(step.prior.mu) + toX(step.measurement.mu)) / 2} y={BASE + 48}
                  textAnchor="middle" fill={MEAS} style={{ fontSize: 11, fontWeight: 500 }}>
              innovation {step.innovation.toFixed(1)} m
            </text>
          </motion.g>
        ) : null}

        {/* step 3 — posterior */}
        {showPost ? (
          <motion.g initial={{ opacity: 0, scaleY: 0.5 }} animate={{ opacity: 1, scaleY: 1 }}
                    style={{ transformOrigin: `0px ${BASE}px` }}
                    transition={{ duration: 0.55, ease: "easeOut" }}>
            <path d={bellArea(step.posterior.mu, step.posterior.sigma, BELL)}
                  fill="rgba(217,119,6,0.16)" />
            <path d={bellPath(step.posterior.mu, step.posterior.sigma, BELL)} fill="none"
                  stroke={POST} strokeWidth={2.4} />
            {/* the posterior is the tall one, so its label goes straight up */}
            <line x1={toX(step.posterior.mu)} y1={PEAK.post - 4} x2={toX(step.posterior.mu)}
                  y2={POST_LABEL_Y + 5} stroke={POST} strokeWidth={1} strokeDasharray="3 3" />
            <text x={toX(step.posterior.mu)} y={POST_LABEL_Y} textAnchor="middle" fill={POST}
                  style={{ fontSize: 12.5, fontWeight: 600 }}>
              posterior — μ {step.posterior.mu.toFixed(1)} · σ {step.posterior.sigma.toFixed(2)}
            </text>
          </motion.g>
        ) : null}
      </svg>

      <Transport player={player} count={STAGES.length} stepLabel={stage.title}
                 marks={STAGES.map((s, k) => ({ at: k, label: s.key }))}>
        <span className="ml-auto flex flex-wrap gap-1.5">
          <Counter label={<span className="normal-case">μ</span>} value={`${(showPost ? step.posterior.mu : showPrior ? step.prior.mu : step.prior0.mu).toFixed(1)} m`} />
          <Counter label={<span className="normal-case">σ</span>} value={`${(showPost ? step.posterior.sigma : showPrior ? step.prior.sigma : step.prior0.sigma).toFixed(2)} m`} />
          <Counter label="K" value={showPost ? step.gain.toFixed(2) : "—"}
                   tone={showPost ? "accent" : "plain"} />
        </span>
      </Transport>

      <NowLine step={stage.label} tone={i === 3 ? "accent" : "plain"}>
        <b>{stage.title}.</b> {stage.body}
      </NowLine>
    </Figure>
  );
}
