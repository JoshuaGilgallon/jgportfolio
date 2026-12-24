"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import { useEffect, useState } from "react";
import { getRevision, listRevisions } from "@/lib/admin/actions";
import type { RevisionInfo, RevisionText, WrittenType } from "@/lib/admin/config";
import { Preview } from "../admin/preview";
import { Dialog } from "./dialog";
import s from "./editor.module.css";

const WORDS_PER_MINUTE = 230;

export function Outline({ editor }: { editor: Editor }) {
  const { headings, words, characters, current } = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const headings: { pos: number; level: number; text: string }[] = [];
      let words = 0;
      let characters = 0;
      e.state.doc.descendants((node, pos) => {
        if (node.type.name === "heading") headings.push({ pos, level: node.attrs.level, text: node.textContent });
        if (!node.isTextblock) return true;
        // code isn't read word by word, the site's reading time leaves it out too
        if (node.type.name === "codeBlock") return false;
        const text = node.textBetween(0, node.content.size, " ", " ");
        words += text.split(/\s+/).filter(Boolean).length;
        characters += text.length;
        return false;
      });
      const { from } = e.state.selection;
      const current = headings.findLast((h) => h.pos < from)?.pos ?? -1;
      return { headings, words, characters, current };
    },
  });
  const top = Math.min(...headings.map((h) => h.level));

  return (
    <div className={s.outline}>
      <dl className={s.stats}>
        <div>
          <dd>{words.toLocaleString("en-GB")}</dd>
          <dt>{words === 1 ? "word" : "words"}</dt>
        </div>
        <div>
          <dd>{Math.max(1, Math.round(words / WORDS_PER_MINUTE))}</dd>
          <dt>min read</dt>
        </div>
        <div>
          <dd>{characters.toLocaleString("en-GB")}</dd>
          <dt>characters</dt>
        </div>
      </dl>
      {headings.length ? (
        <nav aria-label="Outline">
          {headings.map(({ pos, level, text }) => (
            <button
              key={pos}
              type="button"
              className={`${s.outlineItem} sq`}
              style={{ paddingLeft: 12 + (level - top) * 14 }}
              aria-current={pos === current || undefined}
              onClick={() => {
                editor.commands.focus(pos + 1, { scrollIntoView: false });
                const dom = editor.view.nodeDOM(pos);
                if (dom instanceof HTMLElement) dom.scrollIntoView({ block: "start", behavior: "smooth" });
              }}
            >
              {text || "Untitled"}
            </button>
          ))}
        </nav>
      ) : (
        <p className={s.quiet}>Headings show up here as you write them.</p>
      )}
    </div>
  );
}

const when = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

// what was there before each save. savedAt makes it look again after one
export function History({ type, id, savedAt, onRestore }: { type: WrittenType; id: number; savedAt?: number; onRestore: (text: RevisionText) => void }) {
  const [items, setItems] = useState<RevisionInfo[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [open, setOpen] = useState<(RevisionText & { savedAt: number }) | null>(null);

  useEffect(() => {
    let current = true;
    listRevisions(type, id).then(
      (found) => current && setItems(found),
      () => current && setFailed(true),
    );
    return () => {
      current = false;
    };
  }, [type, id, savedAt]);

  const show = async (item: RevisionInfo) => {
    const text = await getRevision(item.id).catch(() => null);
    if (text) setOpen({ ...text, savedAt: item.savedAt });
    else setFailed(true);
  };

  return (
    <div className={s.history}>
      {failed ? (
        <p className={s.quiet}>Couldn’t load the history.</p>
      ) : !items ? (
        <p className={s.quiet}>Loading…</p>
      ) : !items.length ? (
        <p className={s.quiet}>Each time you save a change, the version before it is kept here.</p>
      ) : (
        items.map((item) => (
          <button key={item.id} type="button" className={`${s.revision} sq`} onClick={() => show(item)}>
            <span>{when.format(item.savedAt)}</span>
            <small>
              {item.words.toLocaleString("en-GB")} {item.words === 1 ? "word" : "words"}
            </small>
          </button>
        ))
      )}
      {open && (
        <Dialog
          title={when.format(open.savedAt)}
          onClose={() => setOpen(null)}
          actions={
            <button
              type="button"
              className={s.smallPrimary}
              onClick={() => {
                onRestore(open);
                setOpen(null);
              }}
            >
              Restore
            </button>
          }
        >
          <h1 className={s.title}>{open.title}</h1>
          {open.summary && <p className={s.summary}>{open.summary}</p>}
          <div className={s.previewBody}>
            <Preview markdown={open.body} />
          </div>
        </Dialog>
      )}
    </div>
  );
}
