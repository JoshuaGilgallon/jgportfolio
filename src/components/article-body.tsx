"use client";

import s from "./contents.module.css";

// space above a heading jumped to in a pane, which has no nav to clear
const PANE_GAP = 28;

// a body and its contents list, and the jumps between them. the browser's own jump would
// take the first match in the document, which can be a page next keeps mounted but hidden,
// and in a pane it would add a history entry that closing the pane goes back to
export function ArticleBody({ children }: { children: React.ReactNode }) {
  function onClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
    if (!link) return;
    const target = e.currentTarget.querySelector<HTMLElement>(`#${CSS.escape(decodeURIComponent(link.hash.slice(1)))}`);
    if (!target) return;
    e.preventDefault();
    if (!link.closest("dialog") && link.hash !== location.hash) history.pushState(null, "", link.hash);
    jumpTo(target);
  }

  return (
    <div className={s.article} onClick={onClick}>
      {children}
    </div>
  );
}

function jumpTo(target: HTMLElement) {
  for (let el = target.closest("details"); el; el = el.parentElement?.closest("details") ?? null) el.open = true;

  const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
  const pane = target.closest("dialog") && scrollerOf(target);
  if (pane) {
    const top = target.getBoundingClientRect().top - pane.getBoundingClientRect().top + pane.scrollTop - PANE_GAP;
    pane.scrollTo({ top, behavior });
  } else target.scrollIntoView({ behavior });

  // the keyboard carries on from here
  if (!target.hasAttribute("tabindex")) target.tabIndex = -1;
  target.focus({ preventScroll: true });
}

// scrollIntoView would move the page behind the pane too
function scrollerOf(target: HTMLElement) {
  for (let el = target.parentElement; el; el = el.parentElement) {
    if (el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY)) return el;
  }
  return null;
}
