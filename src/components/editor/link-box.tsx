"use client";

import { getMarkRange, type Editor } from "@tiptap/react";
import { useState } from "react";
import type { LinkTarget } from "@/lib/admin/config";
import { Icon } from "./icons";
import s from "./editor.module.css";

export type LinkKind = "link" | "slab";
export type LinkBoxState = { kind: LinkKind; from: number; to: number; href: string; path: string; sameTab: boolean; exists: boolean; top: number; left: number };

export function findTargets(targets: LinkTarget[], query: string) {
  const words = query.toLowerCase().trim();
  if (!words) return targets;
  return targets.filter((t) => `${t.title} ${t.path}`.toLowerCase().includes(words));
}

// what the box starts with: the link under the cursor, or the selected words
export function linkBoxAt(editor: Editor, kind: LinkKind, canvas: HTMLElement): LinkBoxState {
  const { selection, schema } = editor.state;
  let { from, to } = selection;
  let found: LinkKind | null = null;
  for (const type of ["link", "slab"] as const) {
    const range = getMarkRange(selection.$from, schema.marks[type]);
    if (range) {
      ({ from, to } = range);
      found = type;
    }
  }
  const box = canvas.getBoundingClientRect();
  const start = editor.view.coordsAtPos(from);
  const end = editor.view.coordsAtPos(to, -1);
  const link = editor.getAttributes("link");
  const slab = editor.getAttributes("slab");
  return {
    kind,
    from,
    to,
    href: found === "link" ? (link.href ?? "") : "",
    path: found === "slab" ? (slab.path ?? "") : "",
    sameTab: found === "slab" && !!slab.sameTab,
    exists: !!found,
    top: end.bottom - box.top + 8,
    left: Math.max(0, Math.min(start.left - box.left, box.width - 320)),
  };
}

const tidy = (url: string) => {
  const href = url.trim();
  if (!href || /^(https?:|mailto:|tel:|[/#?])/i.test(href)) return href;
  return /^\S+@\S+\.\S+$/.test(href) ? `mailto:${href}` : `https://${href}`;
};

export function LinkBox({ editor, state, targets, onClose }: { editor: Editor; state: LinkBoxState; targets: LinkTarget[]; onClose: () => void }) {
  const { from, to } = state;
  const selected = editor.state.doc.textBetween(from, to, " ");
  const [kind, setKind] = useState(state.kind);
  const [href, setHref] = useState(state.href);
  const [words, setWords] = useState("");
  const [query, setQuery] = useState("");
  const [sameTab, setSameTab] = useState(state.sameTab);
  const results = findTargets(targets, query);

  const apply = (type: LinkKind, attrs: Record<string, unknown>, fallback: string) => {
    const marks = [{ type, attrs }];
    const chain = editor.chain().focus();
    if (selected) {
      chain
        .setTextSelection({ from, to })
        .unsetMark(type === "link" ? "slab" : "link")
        .setMark(type, attrs)
        .setTextSelection(to)
        .run();
    } else chain.insertContentAt(from, { type: "text", text: words.trim() || fallback, marks }).run();
    onClose();
  };
  const remove = () => {
    editor.chain().focus().setTextSelection({ from, to }).unsetMark("link").unsetMark("slab").setTextSelection(to).run();
    onClose();
  };
  const applyLink = () => {
    const url = tidy(href);
    if (url) apply("link", { href: url }, url.replace(/^(https?:\/\/|mailto:)/, ""));
  };

  return (
    <div
      className={`${s.floating} ${s.linkBox} sq`}
      style={{ top: state.top, left: state.left }}
      role="dialog"
      aria-label={kind === "link" ? "Link" : "Slab"}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.stopPropagation();
          editor.commands.focus();
          onClose();
        }
        if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
          e.preventDefault();
          if (kind === "link") applyLink();
          else if (results[0]) apply("slab", { path: results[0].path, sameTab }, results[0].title);
        }
      }}
    >
      <div className={s.segments} role="group" aria-label="Kind">
        <button type="button" aria-pressed={kind === "slab"} onClick={() => setKind("slab")}>
          Slab
        </button>
        <button type="button" aria-pressed={kind === "link"} onClick={() => setKind("link")}>
          Link
        </button>
      </div>
      {!selected && (
        <input
          aria-label="Words to show"
          placeholder={kind === "slab" ? "Words to show, or the page’s title" : "Words to show"}
          className={`${s.field} sq`}
          value={words}
          onChange={(e) => setWords(e.target.value)}
        />
      )}
      {kind === "link" ? (
        <input
          key="href"
          autoFocus
          aria-label="Link"
          placeholder="https://"
          className={`${s.field} sq`}
          value={href}
          spellCheck={false}
          autoCapitalize="none"
          onChange={(e) => setHref(e.target.value)}
        />
      ) : (
        <>
          <input
            key="find"
            autoFocus
            aria-label="Find a page"
            placeholder="Find a page"
            className={`${s.field} sq`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className={s.targets}>
            {results.map((t) => (
              <button
                key={t.path}
                type="button"
                className={`${s.menuItem} sq`}
                data-active={t.path === state.path || undefined}
                onClick={() => apply("slab", { path: t.path, sameTab }, t.title)}
              >
                <Icon name="page" size={18} />
                <span>{t.title}</span>
                <small>{t.published ? t.section : "Draft"}</small>
              </button>
            ))}
            {!results.length && <p className={s.quiet}>No page called that.</p>}
          </div>
          <label className={s.check}>
            <input
              type="checkbox"
              checked={sameTab}
              onChange={(e) => {
                setSameTab(e.target.checked);
                if (state.path) editor.chain().setTextSelection({ from, to }).updateAttributes("slab", { sameTab: e.target.checked }).run();
              }}
            />
            Opens in the same tab
          </label>
        </>
      )}
      {(kind === "link" || state.exists) && (
        <div className={s.linkActions}>
          {state.exists && (
            <button type="button" className={s.textButton} onClick={remove}>
              Remove
            </button>
          )}
          {state.exists && kind === "link" && /^https?:/.test(href) && (
            <a className={s.textButton} href={href} target="_blank" rel="noopener">
              Open
            </a>
          )}
          {kind === "link" && (
            <button type="button" className={s.smallPrimary} disabled={!href.trim()} onClick={applyLink}>
              {state.exists ? "Update" : "Add"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
