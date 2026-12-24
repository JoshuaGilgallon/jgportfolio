"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import type { Bar } from "@/lib/views";
import s from "./stats.module.css";

const dayLabel = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
const dayTitle = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const monthLabel = new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" });

const plural = (n: number, word: string) => `${n.toLocaleString("en-GB")} ${word}${n === 1 ? "" : "s"}`;

// the top gridline: a round number that halves cleanly
function ceiling(max: number) {
  if (max <= 2) return 2;
  const unit = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 3, 4, 5, 6, 8, 10].find((n) => n * unit >= max)! * unit;
  return step % 2 ? step + 1 : step;
}

const MAX_LABELS = 4;

// centred on its bar, leaning inwards near the edges. at is a percentage along the plot
const EDGE = 15;
const lean = (at: number) => {
  const past = at < EDGE ? at - EDGE : Math.max(0, at - (100 - EDGE));
  return `${-50 - (past / EDGE) * 50}% 0`;
};

export function ViewsChart({ bars, monthly }: { bars: Bar[]; monthly: boolean }) {
  const router = useRouter();
  const plot = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<number | null>(null);

  // coming back from the site shows what was just counted
  useEffect(() => {
    const onVisible = () => {
      if (!document.hidden) router.refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [router]);

  const top = ceiling(Math.max(...bars.map((bar) => bar.views)));
  const label = (bar: Bar) => (monthly ? monthLabel : dayLabel).format(new Date(bar.from));
  const title = (bar: Bar) => (monthly ? monthLabel : dayTitle).format(new Date(bar.from));
  // counted back from today, so the last bar always has one
  const every = Math.ceil(bars.length / (bars.length <= 7 ? 7 : MAX_LABELS));
  const middle = (i: number) => ((i + 0.5) / bars.length) * 100;

  const pickAt = (x: number) => {
    const box = plot.current?.getBoundingClientRect();
    if (!box) return;
    setPicked(Math.min(bars.length - 1, Math.max(0, Math.floor(((x - box.left) / box.width) * bars.length))));
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    const from = picked ?? bars.length - 1;
    const next = { ArrowLeft: from - 1, ArrowRight: from + 1, Home: 0, End: bars.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setPicked(Math.min(bars.length - 1, Math.max(0, next)));
  };

  const shown = picked === null ? undefined : bars[picked];

  return (
    <figure className={`${s.chart} sq`}>
      <figcaption className={s.chartTitle}>Views {monthly ? "each month" : "each day"}</figcaption>
      <div className={s.frame}>
        <div className={s.scale} aria-hidden>
          {[top, top / 2, 0].map((n) => (
            <span key={n}>{n.toLocaleString("en-GB")}</span>
          ))}
        </div>
        <div
          ref={plot}
          className={s.plot}
          style={{ "--gap": bars.length > 31 ? "1px" : "2px" } as React.CSSProperties}
          tabIndex={0}
          role="group"
          aria-label="Views chart. Use the arrow keys to read each bar."
          onPointerMove={(e) => pickAt(e.clientX)}
          onPointerDown={(e) => pickAt(e.clientX)}
          onPointerLeave={() => setPicked(null)}
          onFocus={(e) => {
            if (e.currentTarget.matches(":focus-visible")) setPicked(bars.length - 1);
          }}
          onBlur={() => setPicked(null)}
          onKeyDown={onKeyDown}
        >
          {bars.map((bar, i) => (
            <span key={bar.from} className={s.slot} data-picked={i === picked || undefined}>
              <span className={s.bar} style={{ height: `${(bar.views / top) * 100}%` }} />
            </span>
          ))}
          {shown && picked !== null && (
            <div
              className={`${s.tip} sq`}
              style={{ left: `${middle(picked)}%`, translate: lean(middle(picked)) }}
            >
              <strong>{plural(shown.views, "view")}</strong>
              <span>{plural(shown.visits, "visit")}</span>
              <span>{title(shown)}</span>
            </div>
          )}
        </div>
        <div className={s.dates} aria-hidden>
          {bars.map((bar, i) => {
            if ((bars.length - 1 - i) % every !== 0) return null;
            const at = middle(i);
            return (
              <span key={bar.from} style={{ left: `${at}%`, translate: bars.length > 12 ? lean(at) : "-50% 0" }}>
                {label(bar)}
              </span>
            );
          })}
        </div>
      </div>
      <p className="visually-hidden" aria-live="polite">
        {shown && `${title(shown)}: ${plural(shown.views, "view")}, ${plural(shown.visits, "visit")}`}
      </p>
      <div className="visually-hidden">
        <table>
          <caption>Views and visits</caption>
          <thead>
            <tr>
              <th scope="col">{monthly ? "Month" : "Day"}</th>
              <th scope="col">Views</th>
              <th scope="col">Visits</th>
            </tr>
          </thead>
          <tbody>
            {bars.map((bar) => (
              <tr key={bar.from}>
                <th scope="row">{title(bar)}</th>
                <td>{bar.views}</td>
                <td>{bar.visits}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}
