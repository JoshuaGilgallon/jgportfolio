"use client";

import { useRef } from "react";
import { ArrowUpRight } from "./icons";
import s from "./page-link.module.css";

// a word in markdown that links to a page on the site. on hover it grows in place into a
// small card with the page's title, the word blurring out as the title blurs in, like the
// project cards opening. it opens in a new tab
export function PageLink({ href, title, children }: { href: string; title: string; children: React.ReactNode }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const details = useRef<HTMLSpanElement>(null);

  // the card's size and which way it grows, read as it opens
  const measure = () => {
    const link = ref.current;
    const card = details.current;
    if (!link || !card) return;
    const chip = link.getBoundingClientRect();
    const w = Math.max(card.offsetWidth, chip.width);
    const h = Math.max(card.offsetHeight, chip.height);
    // grow leftwards when there's no room to the right of the text column
    const bounds = (link.closest("[data-prose]") ?? document.documentElement).getBoundingClientRect();
    const flip = chip.left + w > bounds.right && chip.right - w >= bounds.left;
    link.style.setProperty("--cw", `${chip.width}px`);
    link.style.setProperty("--ch", `${chip.height}px`);
    link.style.setProperty("--w", `${w}px`);
    link.style.setProperty("--h", `${h}px`);
    link.toggleAttribute("data-flip", flip);
  };

  return (
    <a
      ref={ref}
      href={href}
      target="_blank"
      rel="noopener"
      className={`${s.link} sq`}
      onPointerEnter={measure}
      onFocus={measure}
    >
      {children}
      <span className="visually-hidden">: {title}, opens in a new tab</span>
      <span className={`${s.card} sq`} aria-hidden>
        <span className={s.word}>{children}</span>
        <span ref={details} className={s.details}>
          <span className={s.title}>{title}</span>
          <span className={s.hint}>
            Open in new tab <ArrowUpRight />
          </span>
        </span>
      </span>
    </a>
  );
}
