"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import { useState } from "react";
import { findState, replaceAll, replaceMatch, setFind, stepFind } from "./find";
import { ToolButton } from "./toolbar";
import s from "./editor.module.css";

export function FindBar({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const { query, matchCase, count, index } = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const { query, matchCase, matches, index } = findState(e);
      return { query, matchCase, count: matches.length, index };
    },
  });
  const [replacement, setReplacement] = useState("");
  const close = () => {
    onClose();
    editor.commands.focus();
  };

  return (
    <div
      className={`${s.findBar} sq`}
      role="search"
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          // the page's own escape would leave focus mode next
          e.stopPropagation();
          e.preventDefault();
          close();
        }
        if (e.key !== "Enter" || !(e.target instanceof HTMLInputElement)) return;
        e.preventDefault();
        stepFind(editor, e.shiftKey ? -1 : 1);
      }}
    >
      <input
        autoFocus
        aria-label="Find"
        placeholder="Find"
        className={`${s.field} sq`}
        value={query}
        onChange={(e) => setFind(editor, { query: e.target.value })}
      />
      <span className={s.count} role="status">
        {query && (count ? `${index + 1} of ${count}` : "None")}
      </span>
      <ToolButton icon="up" label="Previous" disabled={!count} onClick={() => stepFind(editor, -1)} />
      <ToolButton icon="down" label="Next" disabled={!count} onClick={() => stepFind(editor, 1)} />
      <button type="button" className={s.textButton} aria-pressed={matchCase} title="Match case" onClick={() => setFind(editor, { matchCase: !matchCase })}>
        Aa
      </button>
      <input
        aria-label="Replace with"
        placeholder="Replace with"
        className={`${s.field} sq`}
        value={replacement}
        onChange={(e) => setReplacement(e.target.value)}
      />
      <button type="button" className={s.textButton} disabled={!count} onClick={() => replaceMatch(editor, replacement)}>
        Replace
      </button>
      <button type="button" className={s.textButton} disabled={!count} onClick={() => replaceAll(editor, replacement)}>
        All
      </button>
      <ToolButton icon="close" label="Close" onClick={close} />
    </div>
  );
}
