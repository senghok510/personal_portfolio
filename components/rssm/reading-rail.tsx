"use client";

import { useEffect, useState } from "react";

export type RailSection = {
  id: string;
  /** Short label for the rail — the full heading is often too long. */
  short: string;
  minutes: number;
};

/**
 * Two small pieces of furniture for a long post: a progress bar pinned to the
 * top of the window, and — on wide screens only — a rail of section names that
 * marks where you are and how many minutes are left.
 *
 * Both are decoration over the real table of contents in the article, so both
 * are hidden from screen readers; the in-flow contents list is the one that
 * carries the links.
 */
export function ReadingRail({ sections }: { sections: readonly RailSection[] }) {
  const [progress, setProgress] = useState(0);
  const [active, setActive] = useState(sections[0]?.id ?? "");

  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      setProgress(max > 0 ? Math.min(1, Math.max(0, doc.scrollTop / max)) : 0);

      // The active section is the last one whose heading has passed a line a
      // third of the way down the window.
      const line = window.innerHeight * 0.33;
      let current = sections[0]?.id ?? "";
      for (const s of sections) {
        const el = document.getElementById(s.id);
        if (el && el.getBoundingClientRect().top <= line) current = s.id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [sections]);

  const activeIndex = Math.max(0, sections.findIndex((s) => s.id === active));
  const left = sections.slice(activeIndex).reduce((a, s) => a + s.minutes, 0);

  return (
    <>
      <div aria-hidden className="fixed inset-x-0 top-0 z-50 h-[3px] bg-transparent">
        <div
          className="h-full origin-left bg-accent"
          style={{ transform: `scaleX(${progress})`, transition: "transform .12s linear" }}
        />
      </div>

      <nav
        aria-hidden
        className="pointer-events-none fixed top-1/2 left-5 z-40 hidden w-52 -translate-y-1/2 xl:block"
      >
        <ol className="pointer-events-auto space-y-1 border-l border-stone-200 pl-3">
          {sections.map((s) => {
            const on = s.id === active;
            return (
              <li key={s.id} className="relative">
                {on ? (
                  <span className="absolute top-1/2 -left-[13px] h-4 w-[2px] -translate-y-1/2 rounded bg-accent" />
                ) : null}
                <a
                  href={`#${s.id}`}
                  className={`flex items-baseline gap-2 py-0.5 text-[11.5px] leading-snug transition-colors ${
                    on ? "font-medium text-stone-900" : "text-stone-400 hover:text-stone-600"
                  }`}
                >
                  <span className="truncate">{s.short}</span>
                  <span className="ml-auto shrink-0 font-mono text-[10px] text-stone-300">
                    {s.minutes}m
                  </span>
                </a>
              </li>
            );
          })}
        </ol>
        <p className="pointer-events-none mt-2 pl-3 font-mono text-[10px] text-stone-400">
          ~{left} min to the end
        </p>
      </nav>
    </>
  );
}
