"use client";

import { useEffect, useRef, useState } from "react";
import type { ArticleHeading } from "@/lib/markdown/headings";
import s from "./contents.module.css";

// how far below the top a heading counts as reached, past where a jump lands it
const REACHED = 120;

// the list beside the body, marking the section being read
export function ContentsRail({ headings }: { headings: ArticleHeading[] }) {
  const rail = useRef<HTMLElement>(null);
  const [current, setCurrent] = useState<string | null>(null);
  // the one clicked stays marked until they scroll, since the last few sections
  // can be too short to reach the top
  const picked = useRef(false);

  useEffect(() => {
    const nav = rail.current;
    const article = nav?.closest("article");
    if (!nav || !article) return;
    const targets = headings
      .map((h) => article.querySelector<HTMLElement>(`#${CSS.escape(h.id)}`))
      .filter((el) => el !== null);

    let frame = 0;
    const update = () => {
      frame = 0;
      // not shown on narrow windows or in the project pane
      if (picked.current || nav.getClientRects().length === 0) return;
      // the line slides to the bottom of the window over the last screenful,
      // so the last sections get their turn
      const left = document.documentElement.scrollHeight - innerHeight - scrollY;
      const line = REACHED + (innerHeight - REACHED) * Math.max(0, 1 - left / innerHeight);
      let reached: string | null = null;
      for (const el of targets) {
        if (el.getBoundingClientRect().top > line) break;
        reached = el.id;
      }
      setCurrent(reached);
    };
    const queue = () => {
      frame ||= requestAnimationFrame(update);
    };
    const release = () => {
      picked.current = false;
    };

    queue();
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    const byHand = ["wheel", "touchmove", "pointerdown", "keydown", "popstate"];
    for (const type of byHand) addEventListener(type, release, { capture: true, passive: true });
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", queue);
      removeEventListener("resize", queue);
      for (const type of byHand) removeEventListener(type, release, { capture: true });
    };
  }, [headings]);

  // a long list scrolls on its own, keep the marked one in view
  useEffect(() => {
    const nav = rail.current;
    const link = nav?.querySelector<HTMLElement>("[aria-current]");
    if (!nav || !link || nav.scrollHeight <= nav.clientHeight) return;
    const box = nav.getBoundingClientRect();
    const { top, bottom } = link.getBoundingClientRect();
    if (top < box.top) nav.scrollTop += top - box.top;
    else if (bottom > box.bottom) nav.scrollTop += bottom - box.bottom;
  }, [current]);

  return (
    <div className={s.rail}>
      <nav ref={rail} aria-label="Contents">
        <p>Contents</p>
        <ul>
          {headings.map((h) => (
            <li key={h.id} data-level={h.level}>
              <a
                href={`#${h.id}`}
                aria-current={current === h.id ? "location" : undefined}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
                  picked.current = true;
                  setCurrent(h.id);
                }}
              >
                {h.text}
              </a>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
