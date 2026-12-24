"use client";

import { useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useSyncExternalStore } from "react";
import { parseComputedColor } from "@/lib/color";
import { frameOf, MorphAnimation, type Frame } from "@/lib/morph";
import { WIDE } from "@/lib/pages";
import { stage } from "@/lib/side-stage";
import { morph as morphSettings, Spring } from "@/lib/spring";
import { HapticTap } from "./haptic-tap";
import s from "./modal.module.css";
import { Scrollbar } from "./scrollbar";

// true for the j shaped flight
const PIVOT = false;
const MAX_BLUR = 16;
// side pane's space above the footer, matches the gap under it
const FOOTER_GAP = 16;
// how far the side pane can rise before its close button meets the nav's blur
const CLOSE_SLACK = 4;
// pull distance in px to dismiss
const DISMISS_DISTANCE = 140;
const DISMISS_SPEED = 700;
// max corner rounding while pulling
const PULL_RADIUS = 24;
// how much outgoing content scales up
const BLUR_OUT_SCALE = 1.65;

// the split modal's box radius, as --r in modal.module.css
const SPLIT_RADIUS = 30;

const smoothstep = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// going back home, browsers put the page where it was when the side pane opened.
// the page scrolled freely since, so hold it where it is. the restore lands just
// after popstate, and its scroll event fires before paint.
// chrome unmounts the pane before popstate (next uses the navigation api there),
// so this stays armed for a moment after it closes
const SIDE_GRACE = 250;
let sideUntil = 0;

if (typeof window !== "undefined") {
  addEventListener(
    "popstate",
    () => {
      // the pages project cards open from
      if (performance.now() > sideUntil || (location.pathname !== "/" && location.pathname !== "/projects")) return;
      const y = scrollY;
      const hold = () => {
        if (Math.abs(scrollY - y) > 0.5) scrollTo(0, y);
      };
      addEventListener("scroll", hold);
      requestAnimationFrame(() => requestAnimationFrame(() => removeEventListener("scroll", hold)));
    },
    true,
  );
}

// a side pane on its way back to its card. the route has already changed, so it's a copy
// that outlives the pane. opening the card again picks its springs back up
let flight: { card: HTMLElement; morph: MorphAnimation; end: () => void } | null = null;

const subscribeWide = (change: () => void) => {
  const query = matchMedia(WIDE);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};

// focus the modal moves after a mouse open: no ring until the keyboard takes over.
// escape is a key press, so the browser would otherwise ring the card it returns to.
// tab, enter or space are someone using the keyboard, so the ring comes back
function restoreFocus(el: HTMLElement | null | undefined, quiet: boolean) {
  if (!el) return;
  if (quiet) {
    el.dataset.quietFocus = "";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Tab" || e.key === "Enter" || e.key === " ") off();
    };
    // switching window or tab blurs it too but keeps it focused, stay quiet for that
    const onBlur = () => {
      if (document.activeElement !== el) off();
    };
    const off = () => {
      delete el.dataset.quietFocus;
      el.removeEventListener("blur", onBlur);
      document.removeEventListener("keydown", onKey, true);
    };
    el.addEventListener("blur", onBlur);
    document.addEventListener("keydown", onKey, true);
  }
  el.focus({ preventScroll: true });
}

// project pane that morphs out of its card. native dialog for focus trapping.
// opens and closes with visibility since next keeps hidden routes mounted.
// on wide screens it's a side pane instead, beside the column and not modal
export function Modal({ children, labelledBy }: { children: React.ReactNode; labelledBy: string }) {
  const wide = useSyncExternalStore(subscribeWide, () => matchMedia(WIDE).matches, () => false);
  // set when the window crosses WIDE, so the other layout appears settled
  const resume = useRef(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const ghostRef = useRef<HTMLDivElement>(null);
  const topPlateRef = useRef<HTMLDivElement>(null);
  const bottomPlateRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const closeFn = useRef<(() => void) | null>(null);
  const router = useRouter();

  // layout effect so a modal hiding and the next one showing hand over in one commit
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    const panel = panelRef.current;
    const scroll = scrollRef.current;
    const ghost = ghostRef.current;
    const topPlate = topPlateRef.current;
    const bottomPlate = bottomPlateRef.current;
    const rail = railRef.current;
    const closeButton = closeRef.current;
    if (!dialog || !panel || !scroll || !ghost || !topPlate || !bottomPlate || !rail || !closeButton) return;

    const side = wide;
    // centred modal: header and body are two boxes, the panel only fills in while morphing.
    // read from the css so the two always agree, again on close in case the window changed
    const splitNow = () => getComputedStyle(panel).getPropertyValue("--split").trim() === "1";
    const resumed = resume.current;
    resume.current = false;

    // restore focus manually, the built in one scrolls the page
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // opened with the mouse: keep rings off until the keyboard tabs. a card still quiet
    // from the last close counts as the mouse too, clicking it again doesn't refocus it
    const quiet = !opener?.matches(":focus-visible") || opener.hasAttribute("data-quiet-focus");
    dialog.toggleAttribute("data-quiet", quiet);
    const onTab = (e: KeyboardEvent) => {
      if (e.key === "Tab") delete dialog.dataset.quiet;
    };
    document.addEventListener("keydown", onTab, true);
    opener?.blur();
    // show() keeps the page usable beside the pane
    if (side) dialog.dataset.side = "";
    else delete dialog.dataset.side;
    if (!dialog.open) {
      if (side) dialog.show();
      else dialog.showModal();
    }
    let split = splitNow();
    // next reuses a recent project's hidden dom, and safari brings back its
    // old scroll position with it. a crossed breakpoint keeps its place
    // the split modal's body scrolls on its own
    const scrollers = () => [scroll, ...scroll.querySelectorAll<HTMLElement>("[data-scroller]")];
    if (!resumed) for (const el of scrollers()) el.scrollTop = 0;

    const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let closing = false;
    // closed and landed, or left for another page
    let finished = false;
    // a side pane's copy is flying home, see takeOff
    let flying = false;
    let frame = 0;
    let card: HTMLElement | null = null;

    // scrubbed by hand so it stays in sync
    // custom property if ::backdrop can't be animated
    let veil: Animation | null = null;
    if (!side) {
      try {
        veil = dialog.animate({ opacity: [0, 1] }, { pseudoElement: "::backdrop", duration: 1000, fill: "both" });
        veil.pause();
      } catch {}
    }
    // the root tints the scrollbar gutter along with it. its colour is set directly:
    // a variable on the root restyles the whole document, inherited or not, where
    // its own background only restyles the root. the mix is the one in globals.css
    const root = document.documentElement;
    // the gutter's tint only has a couple of dozen 8 bit steps, so it's
    // only touched when the colour it paints changes
    let gutter = "";
    const clearGutter = () => {
      root.style.removeProperty("background-color");
      gutter = "";
    };
    const setVeil = (v: number) => {
      if (side) return;
      if (veil) veil.currentTime = v * 1000;
      else dialog.style.setProperty("--veil", String(v));
      // globals.css only tints the root while the dialog's open, so neither does this
      if (!dialog.open) return;
      const p = v * 0.45;
      const tint = `${Math.round(255 - 45 * p)} ${Math.round(255 - 40 * p)}`;
      if (tint === gutter) return;
      gutter = tint;
      // clamped as the stylesheet's calc() would be, a spring can overshoot
      const mix = Math.min(100, Math.max(0, v * 45));
      root.style.backgroundColor = `color-mix(in srgb, rgb(210 210 215) ${mix}%, var(--bg))`;
    };
    const dropVeil = () => {
      veil?.cancel();
      dialog.style.removeProperty("--veil");
      clearGutter();
    };
    setVeil(reduceMotion || resumed ? 1 : 0);

    const finish = () => {
      finished = true;
      cancelAnimationFrame(frame);
      dialog.close();
      // the page stays until the route changes, untinted as soon as the dialog's shut
      clearGutter();
      if (card) card.style.visibility = "";
      router.back();
    };

    const radiusOf = (el: Element) => parseFloat(getComputedStyle(el).getPropertyValue("--r")) || 0;

    const findCard = () => {
      for (const el of document.querySelectorAll<HTMLAnchorElement>("a[data-morph-source]")) {
        if (el.pathname === location.pathname && el.getClientRects().length > 0) return el;
      }
      return null;
    };

    // split: where the gap between the header and body boxes sits, from the panel's top
    let cut = { at: Infinity, gap: 0 };
    const measureCut = () => {
      const head = scroll.querySelector("header[data-box]");
      const body = scroll.querySelector("[data-scroll-box]");
      if (!split || !head || !body) return { at: Infinity, gap: 0 };
      const top = scroll.getBoundingClientRect().top;
      const end = head.getBoundingClientRect().bottom - top;
      const start = body.getBoundingClientRect().top - top;
      return { at: (end + start) / 2, gap: start - end };
    };

    const restFrame = (): Frame => {
      const panelStyle = panel.style.cssText;
      const scrollStyle = scroll.style.cssText;
      // at rest there's nothing to clear. the side pane measures on every scroll near
      // the footer, and even an empty cssText write restyles before the read
      const styled = panelStyle !== "" || scrollStyle !== "";
      if (styled) panel.style.cssText = scroll.style.cssText = "";
      const frame = frameOf(panel.getBoundingClientRect(), radiusOf(panel));
      cut = measureCut();
      if (styled) {
        panel.style.cssText = panelStyle;
        scroll.style.cssText = scrollStyle;
      }
      return frame;
    };

    // side pane: rides up under the nav as the footer arrives, keeping its height.
    // moved by inset since a transform on the dialog would capture the fixed panel mid morph
    const footer = side ? document.querySelector("[data-site-footer]") : null;
    let raised = 0;
    const setRaise = (px: number) => {
      raised = px;
      dialog.style.inset = px ? `${-px}px 0 ${px}px` : "";
      // the close button stays in reach
      closeButton.style.translate = px > CLOSE_SLACK ? `0 ${px - CLOSE_SLACK}px` : "";
    };
    // true if it moved
    const raise = () => {
      if (!footer) return false;
      const top = footer.getBoundingClientRect().top;
      let next = 0;
      if (top < innerHeight) {
        const pane = restFrame();
        next = Math.max(0, pane.cy + pane.h / 2 + raised + FOOTER_GAP - top);
      }
      if (Math.abs(next - raised) < 0.1) return false;
      setRaise(next);
      return true;
    };
    // the footer moves with scrolling, the window, and the page's height
    const watchFooter = (move: () => void) => {
      if (!footer) return () => {};
      const sizes = new ResizeObserver(move);
      sizes.observe(document.body);
      sizes.observe(scroll.firstElementChild ?? scroll);
      addEventListener("scroll", move, { passive: true });
      addEventListener("resize", move);
      return () => {
        sizes.disconnect();
        removeEventListener("scroll", move);
        removeEventListener("resize", move);
        setRaise(0);
      };
    };

    // any of the card's section showing below the nav. from the card, since home stays
    // mounted but hidden under /projects and an id would find its section
    const projectsInView = () => {
      const section = card?.closest("section");
      const grid = card?.parentElement;
      if (!section || !grid) return true;
      const { top, bottom: end } = section.getBoundingClientRect();
      // a year with one project has nothing in its grid while that's out
      const bottom = Math.max(end, grid.getBoundingClientRect().top + (lifted?.h ?? 0));
      const nav = document.querySelector("[data-site-nav]")?.getBoundingClientRect().bottom ?? 0;
      return bottom > nav && top < innerHeight;
    };

    // side pane: column and pane centred together, so the column moves half the pane and gap
    const shiftFor = (pane: Frame) => {
      const gap = parseFloat(getComputedStyle(dialog).getPropertyValue("--gap")) || 0;
      const page = parseFloat(getComputedStyle(root).getPropertyValue("--page")) || 0;
      return Math.min(0, pane.cx - pane.w / 2 - gap - (root.clientWidth + page) / 2);
    };

    // side pane: esc, and other cards swap the project in place
    const listenSide = () => {
      if (!side) return () => {};
      const onKey = (e: KeyboardEvent) => {
        if (e.key !== "Escape" || e.defaultPrevented || document.querySelector("dialog:modal")) return;
        e.preventDefault();
        closeFn.current?.();
      };
      const onClick = (e: MouseEvent) => {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const link = e.target instanceof Element ? e.target.closest<HTMLAnchorElement>("a[data-morph-source]") : null;
        if (!link || link.pathname === location.pathname) return;
        // replace so closing goes home, not back to the last project
        e.preventDefault();
        router.replace(link.pathname, { scroll: false });
      };
      document.addEventListener("keydown", onKey);
      document.addEventListener("click", onClick, true);
      sideUntil = Infinity;
      return () => {
        document.removeEventListener("keydown", onKey);
        document.removeEventListener("click", onClick, true);
        sideUntil = performance.now() + SIDE_GRACE;
      };
    };

    if (reduceMotion) {
      card = findCard();
      if (side) {
        if (card) stage.lift(card, true);
        stage.claim(shiftFor(frameOf(panel.getBoundingClientRect(), 0)), true);
      }
      const unlisten = listenSide();
      raise();
      const unwatch = watchFooter(raise);
      // split: the body scrolls on its own, so it takes focus for the keyboard
      if (split) scroll.querySelector<HTMLElement>("[data-scroller]")?.focus({ preventScroll: true });
      closeFn.current = () => {
        if (closing) return;
        closing = true;
        if (side) {
          if (card) stage.drop(card, { instant: true });
          stage.release({ instant: true, now: true });
        }
        finish();
      };
      return () => {
        closeFn.current = null;
        document.removeEventListener("keydown", onTab, true);
        unlisten();
        unwatch();
        if (matchMedia(WIDE).matches !== side) resume.current = true;
        if (side && !finished) {
          if (card) stage.drop(card, { instant: true });
          stage.release({ instant: true });
        }
        dialog.close();
        delete dialog.dataset.side;
        dropVeil();
        restoreFocus(opener, quiet);
      };
    }

    // where a side pane's card was before it left the grid
    let lifted: Frame | null = null;

    // card frame, or a smaller pane if it's gone
    const sourceFrame = (rest: Frame): Frame => {
      if (lifted) return lifted;
      if (card && flying) {
        const f = frameOf(card.getBoundingClientRect(), radiusOf(card));
        return { ...f, cx: f.cx + scrollX, cy: f.cy + scrollY };
      }
      return card ? frameOf(card.getBoundingClientRect(), radiusOf(card)) : { ...rest, w: rest.w * 0.9, h: rest.h * 0.9 };
    };

    const rgb = (el: Element, fallback: number[]) =>
      parseComputedColor(getComputedStyle(el).backgroundColor) ?? fallback;
    let fromColor = [245, 245, 247];
    let ghostWidth = 1;
    let ghostPlus: HTMLElement | null = null;
    let toColor = [255, 255, 255];

    // what gets drawn, swapped for a copy when a side pane flies home
    let view = { panel, scroll, ghost, rail, closeButton };

    const fillGhost = () => {
      view.ghost.replaceChildren();
      ghostPlus = null;
      if (!card) return;
      const copy = document.createElement("div");
      copy.className = card.className;
      if (matchMedia("(hover: hover)").matches && card.matches(":hover")) copy.dataset.hover = "";
      copy.append(...card.cloneNode(true).childNodes);
      copy.style.cssText = `width:${card.offsetWidth}px;height:${card.offsetHeight}px;background:transparent`;
      view.ghost.append(copy);
      ghostWidth = card.offsetWidth;
      ghostPlus = copy.querySelector<HTMLElement>("[data-plus]");
      fromColor = rgb(card, [245, 245, 247]);
    };

    // below 1 if a pull already faded the page
    let veilScale = 1;

    card = findCard();
    // opened again before it got home
    const caught = side && card && flight?.card === card ? flight : null;
    caught?.end();
    const morph = caught?.morph ?? new MorphAnimation();
    // from the page back to the window
    if (caught) morph.carry(-scrollY);
    morph.pivot = PIVOT;
    raise();
    let rest = restFrame();
    let restSize = { w: rest.w, h: rest.h };
    let source = rest;
    const aim = () => {
      source = sourceFrame(rest);
      morph.setEnds(source, rest);
    };
    // a split panel is transparent at rest, so take the boxes' colour
    toColor = rgb((split && scroll.querySelector("[data-box]")) || panel, toColor);

    // where the rail sits, measured only when it can have changed so drawing
    // doesn't force a layout every frame. the scroll box keeps restSize while
    // morphing, so that's a scroll, a resize, new content, or a new run
    let railStale = true;
    let railScrolled = 0;
    const staleRail = () => {
      railStale = true;
    };

    // skip invisible blur, it's still expensive
    const blur = (amount: number) => (amount * MAX_BLUR < 0.3 ? "none" : `blur(${amount * MAX_BLUR}px)`);

    const draw = () => {
      const { panel, scroll, ghost, rail, closeButton } = view;
      const f = morph.shape;
      const p = Math.min(1, Math.max(0, morph.progress));
      const mix = fromColor.map((c, i) => Math.round(c + (toColor[i] - c) * p)).join(" ");
      panel.style.cssText =
        `position:${flying ? "absolute" : "fixed"};left:0;top:0;margin:0;max-height:none;` +
        `width:${f.w}px;height:${f.h}px;transform:translate3d(${f.cx - f.w / 2}px,${f.cy - f.h / 2}px,0);` +
        // split: the plates are the fill, and a shadow couldn't follow the gap
        (split ? `--r:${f.r}px;--lift:0;background-color:transparent` : `--r:${f.r}px;--lift:${p};background-color:rgb(${mix})`) +
        (card ? "" : `;opacity:${Math.min(1, p * 1.5)}`);
      scroll.style.cssText =
        `flex:none;width:${restSize.w}px;height:${restSize.h}px;` +
        `opacity:${morph.targetOpacity};filter:${blur(morph.targetBlur)}`;
      if (split) {
        // one shape that parts in two as the content comes into focus: the gap and the
        // inner corners grow together, landing on the boxes' own
        const apart = smoothstep(0, 1, 1 - morph.targetBlur);
        const half = (cut.gap * apart) / 2;
        // exact, so they land on the boxes' edges. overlapped by a pixel while joined, no seam
        const top = Math.min(f.h, cut.at - half + Math.max(0, 1 - 2 * half));
        const bottom = cut.at + half;
        const corner = `--ri:${SPLIT_RADIUS * apart}px;background-color:rgb(${mix})`;
        topPlate.style.cssText = `height:${top}px;${corner}`;
        bottomPlate.style.cssText = `top:${bottom}px;height:${Math.max(0, f.h - bottom)}px;${corner}`;
      }
      ghost.style.cssText =
        `opacity:${morph.sourceOpacity};filter:${blur(morph.sourceBlur)};` +
        `transform:scale(${Math.min(BLUR_OUT_SCALE, Math.max(1, f.w / ghostWidth))})`;
      // keep its height and ride the right edge
      if (railStale) {
        railStale = false;
        const overflow = scroll.scrollHeight - scroll.clientHeight;
        railScrolled = overflow > 0 ? Math.min(1, Math.max(0, scroll.scrollTop / overflow)) : 0;
      }
      const scrolled = railScrolled;
      rail.style.cssText =
        `position:absolute;z-index:1;top:0;right:0;width:16px;height:${restSize.h}px;` +
        `transform:translateY(${(f.h - restSize.h) * scrolled}px);` +
        `opacity:${morph.targetOpacity};filter:${blur(morph.targetBlur)}`;
      // card's plus goes first so it doesn't smudge
      if (ghostPlus) ghostPlus.style.opacity = String(morph.sourceOpacity ** 3);
      closeButton.style.opacity = String(morph.targetOpacity);
      setVeil(p * veilScale);
    };

    // split: the body scrolls on its own, so it takes focus for the keyboard
    const focusBody = () => {
      if (split) scroll.querySelector<HTMLElement>("[data-scroller]")?.focus({ preventScroll: true });
    };

    const settle = () => {
      staleRail();
      panel.style.cssText = "";
      scroll.style.cssText = "";
      ghost.style.cssText = "";
      ghost.replaceChildren();
      topPlate.style.cssText = "";
      bottomPlate.style.cssText = "";
      rail.style.cssText = "";
      closeButton.style.opacity = "";
      setVeil(1);
      delete dialog.dataset.morphing;
    };

    // hand over once it looks done, not when the springs settle
    const at = (a: Frame) => {
      const f = morph.shape;
      const near = (x: number, y: number) => Math.abs(x - y) < 0.5;
      return (
        near(f.cx, a.cx) && near(f.cy, a.cy) && near(f.w, a.w) && near(f.h, a.h) &&
        morph.kickAmount * Math.max(a.w, a.h) < 0.5
      );
    };
    const landed = () => at(source) && (card ? morph.sourceOpacity > 0.99 : morph.progress < 0.02);
    const opened = () => at(rest) && morph.targetOpacity > 0.999 && morph.sourceOpacity === 0;

    let last = 0;
    // a cleanup before any frame is strict mode remounting, nothing to animate away
    let ticked = false;
    const tick = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
      last = now;
      ticked = true;
      // the slot slides with the column, follow it in
      if (flying) {
        // left for another page on the way, there's nothing to land on
        if (card && card.getClientRects().length === 0) {
          recede();
          return land();
        }
        aim();
      }
      morph.update(dt);
      draw();
      if (closing && landed()) return flying ? land() : finish();
      if (!closing && (opened() || !morph.animating)) {
        settle();
        focusBody();
        return;
      }
      frame = requestAnimationFrame(tick);
    };

    const run = () => {
      staleRail();
      cancelAnimationFrame(frame);
      last = 0;
      frame = requestAnimationFrame(tick);
    };

    // retarget if the size changes mid flight
    const resize = new ResizeObserver(() => {
      staleRail();
      if (!("morphing" in dialog.dataset) || closing) return;
      rest = restFrame();
      restSize = { w: rest.w, h: rest.h };
      aim();
    });
    resize.observe(scroll.firstElementChild ?? scroll);
    // content streaming in mid flight, caught before the next draw
    // split: the boxes share a fixed height mid flight, so new content may not resize anything
    const mutations = new MutationObserver(() => {
      staleRail();
      if (!split || !("morphing" in dialog.dataset) || closing) return;
      rest = restFrame();
      restSize = { w: rest.w, h: rest.h };
      aim();
    });
    mutations.observe(scroll, { childList: true, subtree: true, characterData: true });
    scroll.addEventListener("scroll", staleRail, { passive: true });

    // the side pane's place depends on the window
    const onWindowResize = () => {
      if (closing) return;
      if ("morphing" in dialog.dataset) {
        rest = restFrame();
        restSize = { w: rest.w, h: rest.h };
        staleRail();
        aim();
      }
      stage.claim(shiftFor(restFrame()), true);
    };
    if (side) addEventListener("resize", onWindowResize);
    const unlisten = listenSide();
    // retarget if it moves mid flight
    const unwatch = watchFooter(() => {
      const was = raised;
      if (closing || !raise() || !("morphing" in dialog.dataset)) return;
      // take it along, springing after the scroll leaves it bobbing
      morph.carry(was - raised);
      rest = restFrame();
      staleRail();
      aim();
    });

    fillGhost();
    if (card) {
      card.style.visibility = "hidden";
      if (side) {
        lifted = frameOf(card.getBoundingClientRect(), radiusOf(card));
        stage.lift(card, resumed);
      }
    }
    if (side) stage.claim(shiftFor(rest), resumed);
    aim();
    dialog.dataset.morphing = "";
    morph.expand();
    if (resumed) morph.snap(true);
    draw();
    run();

    // side pane: a copy flies back to the card, so the route can change right away and
    // the page is usable. it's placed on the page, not the window, so scrolling takes it
    // along with the card it's heading for
    let layer: HTMLElement | null = null;
    const takeOff = () => {
      layer = document.createElement("div");
      layer.className = dialog.className;
      layer.setAttribute("open", "");
      layer.setAttribute("aria-hidden", "true");
      layer.dataset.side = layer.dataset.morphing = layer.dataset.flight = "";
      layer.inert = true;
      // under a pane that opens meanwhile
      layer.style.cssText = "position:absolute;inset:0 auto auto 0;z-index:8";
      const copy = panel.cloneNode(true) as typeof panel;
      for (const el of copy.querySelectorAll("[id]")) el.removeAttribute("id");
      layer.append(copy);
      document.body.append(layer);
      // the same place in the copy
      const twin = <T extends HTMLElement>(el: T) => copy.children[[...panel.children].indexOf(el)] as T;
      view = { panel: copy, scroll: twin(scroll), ghost: twin(ghost), rail: twin(rail), closeButton: twin(closeButton) };
      flying = true;
      morph.carry(scrollY);
      rest = { ...rest, cx: rest.cx + scrollX, cy: rest.cy + scrollY };
    };

    const land = () => {
      cancelAnimationFrame(frame);
      layer?.remove();
      if (flight?.morph === morph) flight = null;
      if (!card) return;
      card.style.visibility = "";
      // unless they've moved on
      const active = document.activeElement;
      if ((!active || active === document.body) && card.getClientRects().length > 0) restoreFocus(card, quiet);
    };

    // fling = release point and speed of a pull
    const close = (fling?: { dy: number; v: number }) => {
      if (closing) return;
      closing = true;
      split = splitNow();
      cancelAnimationFrame(pullFrame);
      // flying to a card that's far off screen looks wrong, sink away where it is
      if (side && !projectsInView()) {
        recede();
        if (card) stage.drop(card, { emerge: true });
        stage.release({ now: true });
        return finish();
      }
      if (!("morphing" in dialog.dataset)) {
        // remeasure since content may have scrolled or grown
        const r = radiusOf(panel); // a pull may have rounded these
        rest = { ...restFrame(), r };
        restSize = { w: rest.w, h: rest.h };
        staleRail();
        dialog.dataset.morphing = "";
      }
      if (side) {
        // back into the grid, still hidden, and the column comes home
        lifted = null;
        if (card) stage.drop(card);
        stage.release({ now: true });
        takeOff();
      } else card = findCard() ?? card; // card may have moved
      if (card) card.style.visibility = "hidden";
      fillGhost();
      aim();
      if (fling) morph.nudge(0, fling.dy, 0, fling.v);
      morph.collapse();
      draw();
      // after the draw, which sizes the copy
      if (flying) view.scroll.scrollTop = scroll.scrollTop;
      run();
      if (!flying) return;
      if (card) flight = { card, morph, end: land };
      finished = true;
      dialog.close();
      router.back();
    };
    closeFn.current = () => close();

    type Pull = { x: number; y: number; from: number; dy: number; v: number; t: number; engaged: boolean };
    let pull: Pull | null = null;
    let pullFrame = 0;
    const settleBack = new Spring();

    const setPull = (dy: number) => {
      panel.style.transform = dy > 0.25 ? `translate3d(0,${dy}px,0)` : "";
      // square corners round as it comes away
      panel.style.removeProperty("--r");
      const rounded = Math.min(PULL_RADIUS, dy);
      if (rounded > radiusOf(panel)) panel.style.setProperty("--r", `${rounded}px`);
      veilScale = 1 - 0.5 * Math.min(1, dy / Math.max(1, panel.offsetHeight));
      setVeil(veilScale);
    };

    const onTouchStart = (e: TouchEvent) => {
      if (closing || "morphing" in dialog.dataset || e.touches.length !== 1) return;
      cancelAnimationFrame(pullFrame);
      const t = e.touches[0];
      const from = settleBack.x > 0.25 ? settleBack.x : 0;
      pull = { x: t.clientX, y: t.clientY, from, dy: from, v: 0, t: e.timeStamp, engaged: from > 0 };
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!pull || closing) return;
      const t = e.touches[0];
      const dx = t.clientX - pull.x;
      const dy = t.clientY - pull.y;
      if (!pull.engaged) {
        // only downward drags from the top, the rest scrolls
        if (scrollers().some((el) => el.scrollTop > 0) || dy <= 0 || Math.abs(dx) > Math.abs(dy)) {
          if (Math.hypot(dx, dy) > 8) pull = null;
          return;
        }
        if (dy < 6) return;
        pull.engaged = true;
        pull.y += 6; // ignore the touch slop
      }
      e.preventDefault();
      const offset = Math.max(0, pull.from + t.clientY - pull.y);
      const dt = Math.max(1, e.timeStamp - pull.t);
      pull.v = 0.6 * ((offset - pull.dy) / dt) * 1000 + 0.4 * pull.v;
      pull.dy = offset;
      pull.t = e.timeStamp;
      setPull(offset);
    };

    const onTouchEnd = (e: TouchEvent) => {
      const p = pull;
      pull = null;
      if (!p?.engaged) return;
      // no velocity if the finger stopped first
      if (e.timeStamp - p.t > 80) p.v = 0;
      if (p.dy > DISMISS_DISTANCE || (p.v > DISMISS_SPEED && p.dy > 16)) return close({ dy: p.dy, v: p.v });
      settleBack.x = p.dy;
      settleBack.v = p.v;
      settleBack.target = 0;
      let last = 0;
      const step = (now: number) => {
        const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
        last = now;
        settleBack.step(dt, morphSettings.pullBack);
        if (settleBack.settled(0.1)) {
          settleBack.snap(0);
          return setPull(0);
        }
        setPull(Math.max(0, settleBack.x));
        pullFrame = requestAnimationFrame(step);
      };
      pullFrame = requestAnimationFrame(step);
    };

    // pulling a side pane down makes no sense
    if (!side) {
      scroll.addEventListener("touchstart", onTouchStart, { passive: true });
      scroll.addEventListener("touchmove", onTouchMove, { passive: false });
      scroll.addEventListener("touchend", onTouchEnd);
      scroll.addEventListener("touchcancel", onTouchEnd);
    }

    // copy of the pane as it looks now, sunk away under whatever comes next
    const recede = () => {
      const { panel, scroll } = view;
      const rect = panel.getBoundingClientRect();
      if (!rect.width) return;
      const layer = document.createElement("div");
      layer.className = dialog.className;
      layer.setAttribute("open", "");
      layer.setAttribute("aria-hidden", "true");
      layer.dataset.side = "";
      layer.inert = true;
      // only as big as the pane, it gets blurred
      layer.style.cssText = `inset:auto;left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px`;
      const copy = panel.cloneNode(true) as HTMLElement;
      copy.style.cssText +=
        `;position:absolute;left:0;top:0;right:auto;margin:0;transform:none;` +
        `width:${rect.width}px;height:${rect.height}px;max-height:none`;
      for (const el of copy.querySelectorAll("[id]")) el.removeAttribute("id");
      layer.append(copy);
      document.body.append(layer);
      const copyScroll = copy.querySelector<HTMLElement>(`.${s.scroll}`);
      if (copyScroll) copyScroll.scrollTop = scroll.scrollTop;
      stage.recede(layer);
    };

    return () => {
      closeFn.current = null;
      document.removeEventListener("keydown", onTab, true);
      if (!flying) cancelAnimationFrame(frame);
      cancelAnimationFrame(pullFrame);
      scroll.removeEventListener("touchstart", onTouchStart);
      scroll.removeEventListener("touchmove", onTouchMove);
      scroll.removeEventListener("touchend", onTouchEnd);
      scroll.removeEventListener("touchcancel", onTouchEnd);
      removeEventListener("resize", onWindowResize);
      unlisten();
      resize.disconnect();
      mutations.disconnect();
      scroll.removeEventListener("scroll", staleRail);
      const modeChange = matchMedia(WIDE).matches !== side;
      if (modeChange) resume.current = true;
      if (side && !finished) {
        if (modeChange) {
          if (card) stage.drop(card, { instant: true });
          stage.release({ instant: true, now: true });
        } else if (!ticked) {
          if (card) stage.drop(card);
          stage.release();
        } else {
          // left some other way: another project, back, a nav link
          recede();
          if (card) stage.drop(card, { emerge: true });
          stage.release();
        }
      }
      // after recede, which copies the pane where it is
      unwatch();
      settle();
      dialog.close();
      delete dialog.dataset.side;
      dropVeil();
      // the copy sees to the card and the focus when it lands
      if (flying && card) return;
      if (card) card.style.visibility = "";
      // after a switch the opener is the previous project's card
      restoreFocus(side ? (card ?? opener) : opener, quiet);
    };
  }, [router, wide]);

  // plain close as a fallback so the page isn't stuck
  const close = () => {
    if (closeFn.current) return closeFn.current();
    dialogRef.current?.close();
    router.back();
  };

  return (
    <dialog
      ref={dialogRef}
      className={s.dialog}
      aria-labelledby={labelledBy}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div ref={panelRef} className={`${s.panel} sq`}>
        <div ref={topPlateRef} className={s.plate} />
        <div ref={bottomPlateRef} className={s.plate} />
        <div ref={ghostRef} className={s.ghost} aria-hidden inert />
        <div ref={scrollRef} className={s.scroll}>
          <div>{children}</div>
        </div>
        {/* sized and faded by the morph */}
        <div ref={railRef}>
          <Scrollbar target={scrollRef} flash={1800} />
        </div>
        <button ref={closeRef} type="button" className={s.close} onClick={close} aria-label="Close">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" aria-hidden>
            <path d="M7.5 7.5l9 9M16.5 7.5l-9 9" />
          </svg>
          <HapticTap />
        </button>
      </div>
    </dialog>
  );
}
