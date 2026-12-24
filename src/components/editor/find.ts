import { Extension, type Editor } from "@tiptap/core";
import type { Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

type Match = { from: number; to: number };
export type FindState = { query: string; matchCase: boolean; matches: Match[]; index: number };

const empty: FindState = { query: "", matchCase: false, matches: [], index: 0 };
const key = new PluginKey<FindState>("find");

export const findState = (editor: Editor) => key.getState(editor.state) ?? empty;

function search(doc: PMNode, query: string, matchCase: boolean): Match[] {
  if (!query) return [];
  const matches: Match[] = [];
  const fold = (s: string) => (matchCase ? s : s.toLowerCase());
  const needle = fold(query);
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    // things that aren't text take one position each, so stand a character in for them
    const text = fold(node.textBetween(0, node.content.size, undefined, "\uFFFC"));
    // lowercasing can change a string's length, and then positions would be off
    if (text.length !== node.content.size) return false;
    for (let at = text.indexOf(needle); at !== -1; at = text.indexOf(needle, at + needle.length)) {
      matches.push({ from: pos + 1 + at, to: pos + 1 + at + needle.length });
    }
    return false;
  });
  return matches;
}

export const FindReplace = Extension.create({
  name: "findReplace",
  addProseMirrorPlugins: () => [
    new Plugin<FindState>({
      key,
      state: {
        init: () => empty,
        apply: (tr, state) => {
          const meta = tr.getMeta(key) as Partial<FindState> | undefined;
          if (!meta && (!tr.docChanged || !state.query)) return state;
          const next = { ...state, ...meta };
          if (tr.docChanged || meta?.query !== undefined || meta?.matchCase !== undefined) {
            next.matches = search(tr.doc, next.query, next.matchCase);
          }
          next.index = Math.min(next.index, Math.max(0, next.matches.length - 1));
          return next;
        },
      },
      props: {
        decorations: (state) => {
          const { matches, index } = key.getState(state)!;
          return DecorationSet.create(
            state.doc,
            matches.map(({ from, to }, i) => Decoration.inline(from, to, { class: i === index ? "match match-current" : "match" })),
          );
        },
      },
    }),
  ],
});

function reveal(editor: Editor, index: number) {
  const { matches } = findState(editor);
  const match = matches[index];
  if (!match) return;
  const { tr } = editor.state;
  editor.view.dispatch(
    tr.setMeta(key, { index }).setSelection(TextSelection.create(tr.doc, match.from, match.to)).scrollIntoView(),
  );
}

export function setFind(editor: Editor, change: { query?: string; matchCase?: boolean }) {
  // from the cursor on, rather than the top each time
  const { from } = editor.state.selection;
  editor.view.dispatch(editor.state.tr.setMeta(key, { ...change, index: 0 }));
  const { matches } = findState(editor);
  const next = matches.findIndex((m) => m.from >= from);
  if (matches.length) reveal(editor, Math.max(0, next));
}

export function clearFind(editor: Editor) {
  editor.view.dispatch(editor.state.tr.setMeta(key, { ...empty }));
}

export function stepFind(editor: Editor, by: 1 | -1) {
  const { matches, index } = findState(editor);
  if (matches.length) reveal(editor, (index + by + matches.length) % matches.length);
}

export function replaceMatch(editor: Editor, replacement: string) {
  const { matches, index } = findState(editor);
  const match = matches[index];
  if (!match) return;
  editor.view.dispatch(editor.state.tr.insertText(replacement, match.from, match.to));
  // the one after it slides into this index, unless the replacement matches too
  const after = findState(editor).matches.findIndex((m) => m.from >= match.from + replacement.length);
  reveal(editor, Math.max(0, after));
}

export function replaceAll(editor: Editor, replacement: string) {
  const { matches } = findState(editor);
  const { tr } = editor.state;
  for (const { from, to } of [...matches].reverse()) tr.insertText(replacement, from, to);
  editor.view.dispatch(tr);
  return matches.length;
}
