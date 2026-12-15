"use client";

import { useState } from "react";
import { Figure } from "@/components/figures/figure-kit";

const ACC = "#d97706";
const MUTE = "#a8a29e";
const INK = "#1c1917";

type Mode = "filter" | "imagine";

function Node({
  x, y, w = 96, h = 54, title, sub, hot, dim,
}: {
  x: number; y: number; w?: number; h?: number;
  title: React.ReactNode; sub?: string; hot?: boolean; dim?: boolean;
}) {
  return (
    <g opacity={dim ? 0.28 : 1} style={{ transition: "opacity .3s" }}>
      <rect x={x} y={y} width={w} height={h} rx={9} fill="#fff"
            stroke={hot ? ACC : "#d6d3d1"} strokeWidth={hot ? 2.4 : 1.4}
            style={{ transition: "stroke .3s, stroke-width .3s" }} />
      <text x={x + w / 2} y={y + (sub ? h / 2 - 2 : h / 2 + 5)} textAnchor="middle" fill={INK}
            style={{ fontSize: 15, fontWeight: 500 }}>
        {title}
      </text>
      {sub ? (
        <text x={x + w / 2} y={y + h - 12} textAnchor="middle" fill="#78716c"
              style={{ fontSize: 11.5 }}>
          {sub}
        </text>
      ) : null}
    </g>
  );
}

function Edge({ d, hot, dim }: { d: string; hot?: boolean; dim?: boolean }) {
  return (
    <path d={d} fill="none" stroke={hot ? ACC : MUTE} strokeWidth={hot ? 2.6 : 1.6}
          markerEnd={hot ? "url(#arrow-hot)" : "url(#arrow)"}
          opacity={dim ? 0.25 : 1} style={{ transition: "stroke .3s, opacity .3s" }} />
  );
}

export function RssmGraph() {
  const [mode, setMode] = useState<Mode>("filter");
  const filtering = mode === "filter";

  return (
    <Figure
      label="Figure 4"
      title="One step of the model, with and without a reading"
      note="click the two modes"
      caption={
        <>
          The memory <span className="font-mono">h</span> is the deterministic spine: it is
          computed the same way whether or not a reading arrives, which is why the model can
          carry information across a long blackout at all. What changes is where the stochastic
          state <span className="font-mono">z</span> comes from. Filtering, it comes from the
          posterior, which has seen <span className="font-mono">o</span>. Imagining, it comes
          from the prior, which has not. Training forces those two to agree, which is the only
          reason imagining works.
        </>
      }
    >
      <div className="mb-4 inline-flex overflow-hidden rounded-lg border border-stone-300">
        {(["filter", "imagine"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            aria-pressed={mode === m}
            className={`px-4 py-2 text-sm font-medium transition-colors focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset focus-visible:outline-none ${
              mode === m
                ? "bg-stone-900 text-white"
                : "bg-white text-stone-600 hover:bg-stone-50"
            } ${m === "imagine" ? "border-l border-stone-300" : ""}`}
          >
            {m === "filter" ? "Sensor on · filter" : "Sensor off · imagine"}
          </button>
        ))}
      </div>

      <svg viewBox="0 0 640 340" className="w-full" role="img"
           aria-label={`Computation graph of one RSSM step, ${filtering ? "filtering with a sensor reading" : "imagining without one"}`}>
        <defs>
          <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7"
                  orient="auto">
            <path d="M0 0L10 5L0 10z" fill={MUTE} />
          </marker>
          <marker id="arrow-hot" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7"
                  markerHeight="7" orient="auto">
            <path d="M0 0L10 5L0 10z" fill={ACC} />
          </marker>
        </defs>

        {/* inputs into the GRU */}
        <Edge d="M95 60H243" />
        <Edge d="M95 150C170 150 190 80 243 72" />
        <Edge d="M95 240C190 240 200 90 246 80" />

        {/* GRU out to the two heads */}
        <Edge d="M345 60H423" hot />
        <Edge d="M300 90C300 170 360 200 423 200" dim={!filtering} hot={filtering} />
        <Edge d="M300 300H360C400 300 410 232 423 224" dim={!filtering} hot={filtering} />

        {/* heads into z */}
        <Edge d="M523 60C563 60 558 120 546 128" dim={filtering} hot={!filtering} />
        <Edge d="M523 200C563 200 558 166 546 158" dim={!filtering} hot={filtering} />

        <Node x={15} y={38} w={80} h={44} title={<>h<tspan fontSize="11" dy="4">t−1</tspan></>} />
        <Node x={15} y={128} w={80} h={44} title={<>z<tspan fontSize="11" dy="4">t−1</tspan></>} />
        <Node x={15} y={218} w={80} h={44} title={<>a<tspan fontSize="11" dy="4">t−1</tspan></>} />

        <Node x={248} y={34} title={<>h<tspan fontSize="11" dy="4">t</tspan></>} sub="GRU memory" hot />
        <Node x={426} y={34} w={98} title="prior" sub="p(z | h)" hot={!filtering} />
        <Node x={426} y={174} w={98} title="posterior" sub="q(z | h, o)"
              hot={filtering} dim={!filtering} />
        <Node x={248} y={278} w={96} h={44} title={<>o<tspan fontSize="11" dy="4">t</tspan> sensor</>}
              dim={!filtering} />
        <Node x={528} y={118} w={82} h={50} title={<>z<tspan fontSize="11" dy="4">t</tspan></>} hot />

        <text x={320} y={330} textAnchor="middle" fill={filtering ? "#78716c" : ACC}
              style={{ fontSize: 12, fontWeight: 500 }}>
          {filtering
            ? "z is drawn from the posterior — the sensor gets a vote"
            : "no reading: z is drawn from the prior, and the error compounds"}
        </text>
      </svg>
    </Figure>
  );
}
