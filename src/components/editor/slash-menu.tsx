"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { findBlocks } from "./blocks";
import { useStudio } from "./context";
import { Icon, type IconName } from "./icons";
import { findTargets } from "./link-box";
import s from "./editor.module.css";

type Trigger = { kind: "/" | "[["; from: number; to: number; query: string };
type Option = { id: string; label: string; hint: string; icon: IconName; run: () => void };

// a / or [[ being typed just before the cursor
function trigger(editor: Editor): Trigger | null {
  const { selection } = editor.state;
  const { $from, empty } = selection;
  if (!empty || !$from.parent.isTextblock || $from.parent.type.spec.code || editor.isActive("code")) return null;
  const before = $from.parent.textBetween(0, $from.parentOffset, undefined, "\uFFFC");
  const match = before.match(/(?:^|\s)(\/)([\p{L}\d ]{0,20})$/u) ?? before.match(/(\[\[)([^[\]]{0,40})$/);
  if (!match) return null;
  const [, kind, query] = match;
  return { kind: kind as Trigger["kind"], from: $from.pos - query.length - kind.length, to: $from.pos, query };
}

// scrolls the menu alone, scrollIntoView would take the page with it
function keepInView(el: HTMLElement | null) {
  const list = el?.parentElement;
  if (!el || !list) return;
  const { offsetTop: top, offsetHeight: height } = el;
  if (top < list.scrollTop) list.scrollTop = top - 6;
  else if (top + height > list.scrollTop + list.clientHeight) list.scrollTop = top + height + 6 - list.clientHeight;
}

// type / for blocks or [[ for pages, without leaving the keyboard
export function SlashMenu({ editor, canvas }: { editor: Editor; canvas: React.RefObject<HTMLDivElement | null> }) {
  const tools = useStudio();
  const found = useEditorState({ editor, selector: ({ editor: e }) => (e.isFocused ? trigger(e) : null) });
  // escape puts it away until the next one
  const [dismissed, setDismissed] = useState<number | null>(null);
  const [picked, setPicked] = useState({ query: "", index: 0 });

  const options = useMemo((): Option[] => {
    if (!found) return [];
    const { from, to, query, kind } = found;
    if (kind === "[[") {
      return findTargets(tools.targets, query)
        .slice(0, 8)
        .map((t) => ({
          id: t.path,
          label: t.title,
          hint: t.published ? t.section : `${t.section}, draft`,
          icon: "page",
          run: () =>
            editor
              .chain()
              .focus()
              .deleteRange({ from, to })
              .insertContent({ type: "text", text: t.title, marks: [{ type: "slab", attrs: { path: t.path } }] })
              .run(),
        }));
    }
    return findBlocks(query).map((item) => ({
      ...item,
      run: () => {
        editor.chain().focus().deleteRange({ from, to }).run();
        item.run(editor, tools);
      },
    }));
  }, [found, tools, editor]);

  const open = !!found && dismissed !== found.from && options.length > 0;
  const index = open && picked.query === found.query ? Math.min(picked.index, options.length - 1) : 0;

  const keys = useRef<(event: KeyboardEvent) => void>(() => {});
  useEffect(() => {
    keys.current = (event) => {
      if (!open) return;
      const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
      if (step) setPicked({ query: found.query, index: (index + step + options.length) % options.length });
      else if (event.key === "Enter" || event.key === "Tab") options[index].run();
      else if (event.key === "Escape") setDismissed(found.from);
      else return;
      event.preventDefault();
      event.stopPropagation();
    };
  });
  useEffect(() => {
    const el = canvas.current;
    // on the way down, ahead of the editor's own keys
    const listener = (event: KeyboardEvent) => keys.current(event);
    el?.addEventListener("keydown", listener, true);
    return () => el?.removeEventListener("keydown", listener, true);
  }, [canvas]);

  if (!open) return null;
  return (
    <MenuBox key={found.from} editor={editor} at={found.from} canvas={canvas}>
      {options.map((option, i) => (
        <button
          key={option.id}
          type="button"
          role="option"
          aria-selected={i === index}
          className={`${s.menuItem} sq`}
          data-active={i === index || undefined}
          ref={i === index ? keepInView : undefined}
          onMouseDown={(e) => e.preventDefault()}
          onMouseMove={() => i !== index && setPicked({ query: found.query, index: i })}
          onClick={option.run}
        >
          <Icon name={option.icon} size={18} />
          <span>{option.label}</span>
          <small>{option.hint}</small>
        </button>
      ))}
    </MenuBox>
  );
}

// below the line being typed on, or above it near the bottom of the window
function MenuBox({ editor, at, canvas, children }: { editor: Editor; at: number; canvas: React.RefObject<HTMLDivElement | null>; children: React.ReactNode }) {
  const place = (el: HTMLDivElement | null) => {
    if (!el || !canvas.current) return;
    const line = editor.view.coordsAtPos(at);
    const box = canvas.current.getBoundingClientRect();
    const above = line.bottom + 8 + el.offsetHeight > innerHeight - 8;
    const left = Math.min(line.left - box.left, box.width - el.offsetWidth);
    el.style.left = `${Math.max(0, left)}px`;
    el.style.top = above ? "" : `${line.bottom + 8 - box.top}px`;
    el.style.bottom = above ? `${box.bottom - line.top + 8}px` : "";
  };
  return (
    <div ref={place} role="listbox" aria-label="Add" className={`${s.floating} ${s.slash} sq`}>
      {children}
    </div>
  );
}
