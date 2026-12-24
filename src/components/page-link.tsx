"use client";

import Link from "next/link";
import { useLayoutEffect, useRef } from "react";
import { MorphAnimation, type Frame } from "@/lib/morph";
import { ArrowUpRight, ChevronRight } from "./icons";
import s from "./page-link.module.css";

// the chip's fill, then what the card lands on: a frosted grey like the project cards,
// so it stands apart from a white page without an outline or a shadow
const FROM = [245, 245, 247, 1];
const TO = [232, 232, 237, 0.8];
// sized for a card this small, the project modal's 16px turns it to mush
const MAX_BLUR = 5;
const GLASS_BLUR = 20;
// the word scales up as it leaves, as the card's contents do
const BLUR_OUT_SCALE = 1.65;
const CHIP_RADIUS = 6;
const CARD_RADIUS = 12;
// keeps the card off the screen's sides
const EDGE = 8;

const clamp = (x: number) => Math.min(1, Math.max(0, x));
// skip invisible blur, it's still expensive
const blur = (amount: number) => (amount * MAX_BLUR < 0.3 ? "none" : `blur(${amount * MAX_BLUR}px)`);

// a word in markdown that links to a page on the site. on hover it opens into a small card
// with the page's title, centred on the word: the same springs as a project card opening
// (lib/morph.ts), the word blurring out as the title blurs in. it opens a new tab, or with
// newTab off it navigates here like any link, sliding on phones (page-transitions.tsx)
export function PageLink({
  href,
  title,
  newTab = true,
  children,
}: {
  href: string;
  title: string;
  newTab?: boolean;
  children: React.ReactNode;
}) {
  const link = useRef<HTMLAnchorElement>(null);
  const card = useRef<HTMLSpanElement>(null);
  const word = useRef<HTMLSpanElement>(null);
  const details = useRef<HTMLSpanElement>(null);
  // dw, dh: the title's size, measured on open. it can't change while the card moves,
  // and reading it each frame forced a layout straight after the style writes
  const anim = useRef<{
    morph: MorphAnimation;
    source: Frame;
    target: Frame;
    dw: number;
    dh: number;
    frame: number;
    last: number;
  } | null>(null);

  const draw = () => {
    const a = anim.current;
    if (!a || !card.current || !word.current || !details.current) return;
    const { morph, source, target, dw, dh } = a;
    const f = morph.shape;
    const p = clamp(morph.progress);
    const x = f.cx - f.w / 2;
    const y = f.cy - f.h / 2;
    const [r, g, b, alpha] = FROM.map((c, i) => c + (TO[i] - c) * p);
    const glass = p < 0.02 ? "none" : `blur(${GLASS_BLUR * p}px) saturate(${1 + 0.8 * p})`;
    card.current.style.cssText =
      `visibility:visible;width:${f.w}px;height:${f.h}px;transform:translate(${x}px,${y}px);` +
      `--r:${f.r}px;background-color:rgb(${Math.round(r)} ${Math.round(g)} ${Math.round(b)} / ${alpha});` +
      `backdrop-filter:${glass};-webkit-backdrop-filter:${glass}`;
    // both stay where they belong on the page while the card moves around them
    const scale = Math.min(BLUR_OUT_SCALE, Math.max(1, f.w / source.w));
    word.current.style.cssText =
      `transform:translate(${source.cx - source.w / 2 - x}px,${source.cy - source.h / 2 - y}px) scale(${scale});` +
      `opacity:${morph.sourceOpacity};filter:${blur(morph.sourceBlur)}`;
    details.current.style.cssText =
      `transform:translate(${target.cx - dw / 2 - x}px,${target.cy - dh / 2 - y}px);` +
      `opacity:${morph.targetOpacity};filter:${blur(morph.targetBlur)}`;
  };

  // back to the plain chip
  const rest = () => {
    for (const el of [card.current, word.current, details.current]) if (el) el.style.cssText = "";
    delete link.current?.dataset.active;
  };

  // next keeps the page mounted but hidden after a click, so close the card on the way out
  // or it's still open, and stuck, on the way back
  useLayoutEffect(
    () => () => {
      cancelAnimationFrame(anim.current?.frame ?? 0);
      anim.current = null;
      delete link.current?.dataset.open;
      rest();
    },
    [],
  );

  const tick = (now: number) => {
    const a = anim.current;
    if (!a) return;
    const dt = a.last ? Math.min((now - a.last) / 1000, 1 / 30) : 1 / 60;
    a.last = now;
    a.morph.update(dt);
    if (a.morph.animating) {
      draw();
      a.frame = requestAnimationFrame(tick);
      return;
    }
    a.frame = 0;
    if (a.morph.expanded) draw();
    else rest();
  };

  const run = () => {
    const a = anim.current!;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      cancelAnimationFrame(a.frame);
      a.frame = 0;
      a.morph.snap(a.morph.expanded);
      if (a.morph.expanded) draw();
      else rest();
      return;
    }
    if (!a.frame) {
      a.last = 0;
      a.frame = requestAnimationFrame(tick);
    }
  };

  const open = () => {
    const el = link.current;
    const d = details.current;
    if (!el || !d) return;
    // in the link's own coordinates, so a scroll mid-way doesn't matter
    const chip = el.getBoundingClientRect();
    const dw = d.offsetWidth;
    const dh = d.offsetHeight;
    const w = Math.max(dw, chip.width);
    const h = Math.max(dh, chip.height);
    // centred on the word, unless that would run it off the side of the screen
    const view = document.documentElement.clientWidth;
    const left = Math.max(EDGE, Math.min(chip.left + (chip.width - w) / 2, view - EDGE - w));
    const source = { cx: chip.width / 2, cy: chip.height / 2, w: chip.width, h: chip.height, r: CHIP_RADIUS };
    const target = { cx: left - chip.left + w / 2, cy: chip.height / 2, w, h, r: CARD_RADIUS };
    const a = (anim.current ??= { morph: new MorphAnimation(), source, target, dw, dh, frame: 0, last: 0 });
    a.source = source;
    a.target = target;
    a.dw = dw;
    a.dh = dh;
    a.morph.setEnds(source, target);
    el.dataset.active = "";
    el.dataset.open = "";
    a.morph.expand();
    run();
  };

  const close = () => {
    const a = anim.current;
    if (!a || !a.morph.expanded) return;
    delete link.current?.dataset.open;
    a.morph.collapse();
    run();
  };

  return (
    <Link
      ref={link}
      href={href}
      {...(newTab && { target: "_blank", rel: "noopener" })}
      className={`${s.link} sq`}
      onPointerEnter={(e) => e.pointerType !== "touch" && open()}
      onPointerLeave={(e) => e.pointerType !== "touch" && !e.currentTarget.matches(":focus-visible") && close()}
      onFocus={(e) => e.currentTarget.matches(":focus-visible") && open()}
      onBlur={(e) => !e.currentTarget.matches(":hover") && close()}
    >
      {children}
      <span className="visually-hidden">
        : {title}
        {newTab && ", opens in a new tab"}
      </span>
      <span ref={card} className={`${s.card} sq`} aria-hidden>
        <span ref={word} className={s.word}>
          {children}
        </span>
        <span ref={details} className={s.details}>
          <span className={s.title}>{title}</span>
          <span className={s.hint}>
            {newTab ? (
              <>
                Open in new tab <ArrowUpRight />
              </>
            ) : (
              <>
                Open <ChevronRight />
              </>
            )}
          </span>
        </span>
      </span>
    </Link>
  );
}
