"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import { Counter, Figure } from "@/components/figures/figure-kit";
import {
  HISTORY_LENGTH,
  N_PARTICLES,
  initialWorld,
  makeRng,
  stepWorld,
  type WorldState,
} from "@/lib/rssm-lab/model";

/** Model steps per second of wall-clock time. */
const STEP_MS = 100;

const INK = "#1c1917";
const OBS = "#a8a29e";
const BELIEF = "#d97706";
const BELIEF_SOFT = "rgba(217,119,6,0.18)";
const LINE = "#e7e5e4";

function drawPendulum(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  s: WorldState,
  f: number,
) {
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h * 0.44;
  const R = Math.min(w, h) * 0.36;

  // the circle the bob is confined to
  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  ctx.setLineDash([3, 5]);
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // the belief cloud, interpolated between the last two steps
  ctx.fillStyle = BELIEF;
  ctx.globalAlpha = 0.5;
  s.particles.forEach((p, i) => {
    const a = s.prevBelief ? s.prevBelief[i] : p.o;
    const px = a[0] + (p.o[0] - a[0]) * f;
    const py = a[1] + (p.o[1] - a[1]) * f;
    ctx.beginPath();
    ctx.arc(cx + px * R, cy - py * R, 6, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;

  // the reading
  if (s.obs) {
    const ox = cx + s.obs[0] * R;
    const oy = cy - s.obs[1] * R;
    ctx.fillStyle = OBS;
    ctx.beginPath();
    ctx.arc(ox, oy, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = OBS;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(ox, oy, 11, 0, Math.PI * 2);
    ctx.stroke();
  }

  // the truth
  const th = s.prevTheta + (s.curTheta - s.prevTheta) * f;
  const bx = cx + Math.sin(th) * R;
  const by = cy + Math.cos(th) * R;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx, by, 13, 0, Math.PI * 2);
  ctx.fill();

  // the motor
  if (Math.abs(s.action) > 0.05) {
    ctx.strokeStyle = BELIEF;
    ctx.lineWidth = 3;
    ctx.beginPath();
    const pos = s.action > 0;
    ctx.arc(cx, cy, 26, pos ? -0.4 : Math.PI + 0.4, pos ? 0.4 + s.action * 2 : Math.PI + 0.4 + s.action * 2, !pos);
    ctx.stroke();
  }

  ctx.fillStyle = "#78716c";
  ctx.font = "12px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText(s.sensorOn ? "sensor on — filtering" : "sensor off — imagining", 10, h - 10);
}

function drawStrip(ctx: CanvasRenderingContext2D, w: number, h: number, s: WorldState) {
  ctx.clearRect(0, 0, w, h);
  const plotH = h - 46;
  const dx = w / (HISTORY_LENGTH - 1);
  const y = (v: number) => plotH / 2 - v * plotH * 0.45 + 4;
  const off = HISTORY_LENGTH - s.history.length;

  // blackout shading
  ctx.fillStyle = "#fef3c7";
  s.history.forEach((p, i) => {
    if (p.dark) ctx.fillRect((off + i - 0.5) * dx, 0, dx + 1, h);
  });

  ctx.strokeStyle = LINE;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, y(0));
  ctx.lineTo(w, y(0));
  ctx.stroke();

  // belief band
  ctx.fillStyle = BELIEF_SOFT;
  ctx.beginPath();
  s.history.forEach((p, i) => ctx.lineTo((off + i) * dx, y(p.hi)));
  for (let i = s.history.length - 1; i >= 0; i -= 1) ctx.lineTo((off + i) * dx, y(s.history[i].lo));
  ctx.fill();

  // belief mean
  ctx.strokeStyle = BELIEF;
  ctx.lineWidth = 2;
  ctx.beginPath();
  s.history.forEach((p, i) => ctx.lineTo((off + i) * dx, y(p.m)));
  ctx.stroke();

  // truth
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  s.history.forEach((p, i) => ctx.lineTo((off + i) * dx, y(p.x)));
  ctx.stroke();

  // readings
  ctx.fillStyle = OBS;
  s.history.forEach((p, i) => {
    if (p.o !== null) {
      ctx.beginPath();
      ctx.arc((off + i) * dx, y(p.o), 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // surprise bars
  ctx.fillStyle = "#a8a29e";
  s.history.forEach((p, i) => {
    const b = Math.min(p.kl / 8, 1) * 30;
    ctx.fillRect((off + i) * dx - dx * 0.35, h - 4 - b, Math.max(dx * 0.7, 1), b);
  });

  ctx.fillStyle = "#a8a29e";
  ctx.font = "11px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText("right", 4, y(0.92) + 4);
  ctx.fillText("left", 4, y(-0.92) + 4);
  ctx.fillText("surprise, KL in nats", 4, h - 36);
}

function fit(canvas: HTMLCanvasElement): [CanvasRenderingContext2D, number, number] | null {
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const want = [Math.round(rect.width * dpr), Math.round(rect.height * dpr)];
  if (canvas.width !== want[0] || canvas.height !== want[1]) {
    canvas.width = want[0];
    canvas.height = want[1];
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return [ctx, rect.width, rect.height];
}

export function PendulumLab() {
  const reduced = useReducedMotion() ?? false;
  const pendRef = useRef<HTMLCanvasElement>(null);
  const stripRef = useRef<HTMLCanvasElement>(null);
  // Built once, in a state initialiser rather than during render, so the first
  // paint already has a warmed-up memory to draw.
  const [boot] = useState(() => {
    const rng = makeRng(20260218);
    const w = initialWorld(rng);
    stepWorld(w, { torque: null, kick: 0 }, rng);
    return { rng, w };
  });
  const rngRef = useRef(boot.rng);
  const worldRef = useRef<WorldState>(boot.w);
  const kickRef = useRef(0);

  const [sensorOn, setSensorOn] = useState(true);
  const [playing, setPlaying] = useState(!reduced);
  const [randomTorque, setRandomTorque] = useState(true);
  const [torque, setTorque] = useState(0);
  const [readout, setReadout] = useState({ kl: 0, err: 0, blind: 0, action: 0, step: 0 });

  // Live mirrors, so the animation loop never re-subscribes.
  const ctl = useRef({ sensorOn, playing, randomTorque, torque });
  useEffect(() => {
    ctl.current = { sensorOn, playing, randomTorque, torque };
  });

  const advance = useCallback(() => {
    const w = worldRef.current;
    if (!w) return;
    w.sensorOn = ctl.current.sensorOn;
    const kick = kickRef.current;
    kickRef.current = 0;
    stepWorld(
      w,
      { torque: ctl.current.randomTorque ? null : ctl.current.torque, kick },
      rngRef.current,
    );
    setReadout({ kl: w.kl, err: w.error, blind: w.blind, action: w.action, step: w.step });
  }, []);

  // One loop drives both canvases: physics on a fixed 10 Hz clock, drawing on
  // every frame with the phase between steps used to interpolate.
  useEffect(() => {
    let raf = 0;
    let acc = 0;
    let last = performance.now();
    const frame = (now: number) => {
      const dt = now - last;
      last = now;
      if (ctl.current.playing) {
        acc += dt;
        // A backgrounded tab piles up time; never replay more than a step or two.
        if (acc > 2000) acc = STEP_MS;
        while (acc >= STEP_MS) {
          acc -= STEP_MS;
          advance();
        }
      }
      const w = worldRef.current;
      if (w) {
        const f = ctl.current.playing ? Math.min(acc / STEP_MS, 1) : 1;
        if (pendRef.current) {
          const got = fit(pendRef.current);
          if (got) drawPendulum(got[0], got[1], got[2], w, f);
        }
        if (stripRef.current) {
          const got = fit(stripRef.current);
          if (got) drawStrip(got[0], got[1], got[2], w);
        }
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [advance]);

  const reset = () => {
    const w = initialWorld(rngRef.current);
    w.sensorOn = ctl.current.sensorOn;
    worldRef.current = w;
    stepWorld(w, { torque: null, kick: 0 }, rngRef.current);
    setReadout({ kl: w.kl, err: w.error, blind: w.blind, action: w.action, step: w.step });
  };

  const torqueId = useId();
  const randId = useId();

  return (
    <Figure
      label="Figure 5"
      title="The experiment: an RSSM tracking a pendulum through a bad sensor"
      note={`${N_PARTICLES} belief samples · 10 steps/s`}
      caption={
        <>
          The black rod is the truth. The grey ring is this step&rsquo;s reading, scattered
          around the bob by σ = 0.15 bob radii. The amber dots are the model&rsquo;s belief:{" "}
          {N_PARTICLES} samples of its latent state, each decoded back to a bob position. Turn
          the sensor off and every sample rolls forward on the prior alone — the cloud fans out
          along the direction of swing, which is exactly where the model is least sure. Turn it
          back on and it collapses in one step, with a spike of surprise on the bar chart. Give
          the pendulum a kick while the sensor is off and the model carries on serenely
          imagining a swing that is no longer happening.
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="rounded-lg border border-stone-200 bg-stone-50/60 p-2">
          <canvas
            ref={pendRef}
            className="block w-full"
            style={{ aspectRatio: "1 / 0.82" }}
            aria-label="Pendulum with the true bob, the noisy sensor reading and the model's belief cloud"
          />
          <div className="flex flex-wrap gap-x-4 gap-y-1 px-1 pb-1 text-[11px] text-stone-500">
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: INK }} />
              true pendulum
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: OBS }} />
              sensor reading
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: BELIEF }} />
              belief samples
            </span>
          </div>
        </div>

        <div className="space-y-3">
          <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-stone-300">
            <button
              type="button"
              onClick={() => setSensorOn(true)}
              aria-pressed={sensorOn}
              className={`px-3 py-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset focus-visible:outline-none ${
                sensorOn ? "bg-stone-900 text-white" : "bg-white text-stone-600 hover:bg-stone-50"
              }`}
            >
              Sensor on · filter
            </button>
            <button
              type="button"
              onClick={() => setSensorOn(false)}
              aria-pressed={!sensorOn}
              className={`border-l border-stone-300 px-3 py-3 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset focus-visible:outline-none ${
                !sensorOn ? "bg-amber-600 text-white" : "bg-white text-stone-600 hover:bg-stone-50"
              }`}
            >
              Sensor off · imagine
            </button>
          </div>

          <p aria-live="polite" className="min-h-[4.5rem] text-sm leading-relaxed text-stone-600">
            {sensorOn ? (
              <>
                <b className="text-stone-900">Filtering.</b> Each step the memory predicts (the
                prior), then the posterior network corrects it with the reading — a Kalman update
                with the gain learned rather than computed. The cloud stays tight.
              </>
            ) : (
              <>
                <b className="text-amber-700">Imagining.</b> No reading, so every sample rolls
                forward on the prior alone: a Kalman filter running predict steps and nothing
                else. Watch the cloud spread as the samples drift apart, then snap back the
                moment you switch the sensor on.
              </>
            )}
          </p>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setPlaying((p) => !p)}
                    className="inline-flex h-9 min-w-[5rem] items-center justify-center rounded-md border border-accent bg-accent px-4 text-sm font-medium text-white transition-colors hover:bg-accent/90 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:outline-none">
              {playing ? "Pause" : "Play"}
            </button>
            <button type="button" onClick={() => { setPlaying(false); advance(); }}
                    className="inline-flex h-9 items-center justify-center rounded-md border border-stone-300 bg-white px-3 text-sm font-medium text-stone-600 transition-colors hover:border-stone-400 hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:outline-none">
              Step
            </button>
            <button type="button"
                    onClick={() => {
                      const w = worldRef.current;
                      kickRef.current = w && w.omega >= 0 ? 1 : -1;
                    }}
                    className="inline-flex h-9 items-center justify-center rounded-md border border-stone-300 bg-white px-3 text-sm font-medium text-stone-600 transition-colors hover:border-stone-400 hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:outline-none">
              Kick it
            </button>
            <button type="button" onClick={reset}
                    className="inline-flex h-9 items-center justify-center rounded-md border border-stone-300 bg-white px-3 text-sm font-medium text-stone-600 transition-colors hover:border-stone-400 hover:text-stone-900 focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 focus-visible:outline-none">
              Reset
            </button>
          </div>

          <div>
            <label htmlFor={torqueId} className="flex items-baseline justify-between gap-2 text-[11px]">
              <span className="font-medium tracking-[0.06em] text-stone-500 uppercase">
                Motor torque
              </span>
              <span className="font-mono text-xs text-stone-900">
                {randomTorque ? `random (${readout.action.toFixed(2)})` : torque.toFixed(2)}
              </span>
            </label>
            <input id={torqueId} type="range" min={-1} max={1} step={0.05} value={torque}
                   disabled={randomTorque}
                   onChange={(e) => setTorque(Number(e.target.value))}
                   className="mt-1 h-6 w-full cursor-pointer accent-[var(--accent)] disabled:opacity-40" />
            <label htmlFor={randId} className="mt-1 flex items-center gap-2 text-[11px] text-stone-500">
              <input id={randId} type="checkbox" checked={randomTorque}
                     onChange={(e) => setRandomTorque(e.target.checked)}
                     className="accent-[var(--accent)]" />
              Random torque, as in training
            </label>
          </div>

          <div className="flex flex-wrap gap-1.5">
            <Counter label="surprise" value={`${readout.kl.toFixed(1)} nats`}
                     tone={readout.kl > 3 ? "accent" : "plain"} />
            <Counter label="belief error" value={readout.err.toFixed(2)} />
            <Counter label="steps blind" value={readout.blind}
                     tone={readout.blind > 0 ? "accent" : "plain"} />
          </div>
        </div>
      </div>

      <div className="mt-4 rounded-lg border border-stone-200 bg-stone-50/60 p-2">
        <canvas ref={stripRef} className="block w-full" style={{ height: 220 }}
                aria-label="Horizontal bob position over the last fifteen seconds: truth, readings and the belief band" />
        <p className="px-1 pb-1 text-[11px] leading-snug text-stone-500">
          Horizontal bob position over the last {(HISTORY_LENGTH * STEP_MS) / 1000} seconds: truth
          (black), readings (grey dots), belief (amber band, 10th to 90th percentile across
          samples). Shaded stretches had no sensor. Bars underneath are the surprise at each
          step.
        </p>
      </div>
    </Figure>
  );
}
