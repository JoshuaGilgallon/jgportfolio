import type { Editor, JSONContent } from "@tiptap/core";
import { NodeSelection, TextSelection } from "@tiptap/pm/state";
import type { StudioTools } from "./context";
import type { IconName } from "./icons";

// everything the sidebar and the slash menu can add

export type BlockItem = {
  id: string;
  label: string;
  hint: string;
  icon: IconName;
  group: "Components" | "Text";
  // other words that find it in the slash menu
  words?: string;
  // what's dragged in from the sidebar, items without one belong inside a line
  node?: JSONContent;
  run: (editor: Editor, tools: StudioTools) => void;
};

const paragraph: JSONContent = { type: "paragraph" };
const row = (type: string): JSONContent => ({
  type: "tableRow",
  content: Array.from({ length: 3 }, () => ({ type, content: [paragraph] })),
});

// a component that goes in as its own block
const component = (item: Omit<BlockItem, "run" | "group"> & { node: JSONContent }): BlockItem => ({
  ...item,
  group: "Components",
  run: (editor) => insertBlock(editor, item.node),
});

export const blockItems: BlockItem[] = [
  component({ id: "image", label: "Image", hint: "Upload, reuse or link one", icon: "image", words: "picture photo figure", node: { type: "image" } }),
  component({ id: "gallery", label: "Gallery", hint: "Images side by side", icon: "gallery", words: "images grid photos", node: { type: "gallery" } }),
  {
    id: "slab",
    label: "Slab",
    hint: "A word that opens into a page",
    icon: "slab",
    group: "Components",
    words: "page link chip project internal",
    run: (_editor, tools) => tools.openLink("slab"),
  },
  component({ id: "callout", label: "Callout", hint: "A note, tip or warning", icon: "callout", words: "note tip warning info aside", node: { type: "callout", content: [paragraph] } }),
  component({ id: "toggle", label: "Toggle", hint: "Opens to show more", icon: "toggle", words: "details collapse accordion summary", node: { type: "toggle", content: [paragraph] } }),
  component({ id: "code", label: "Code", hint: "With syntax colours", icon: "codeblock", words: "snippet pre block", node: { type: "codeBlock" } }),
  component({ id: "table", label: "Table", hint: "Rows and columns", icon: "table", words: "grid columns", node: { type: "table", content: [row("tableHeader"), row("tableCell"), row("tableCell")] } }),
  component({ id: "button", label: "Button", hint: "A link that stands out", icon: "button", words: "link cta visit", node: { type: "linkButton" } }),
  component({ id: "divider", label: "Divider", hint: "A line between parts", icon: "divider", words: "hr rule separator line", node: { type: "horizontalRule" } }),
  {
    id: "footnote",
    label: "Footnote",
    hint: "An aside at the end",
    icon: "footnote",
    group: "Components",
    words: "reference citation note",
    run: insertFootnote,
  },
  {
    id: "heading",
    label: "Heading",
    hint: "Starts a section",
    icon: "heading",
    group: "Text",
    words: "h2 title section",
    node: { type: "heading", attrs: { level: 2 } },
    run: (editor) => editor.chain().focus().setNode("heading", { level: 2 }).run(),
  },
  {
    id: "subheading",
    label: "Subheading",
    hint: "Within a section",
    icon: "subheading",
    group: "Text",
    words: "h3 title",
    node: { type: "heading", attrs: { level: 3 } },
    run: (editor) => editor.chain().focus().setNode("heading", { level: 3 }).run(),
  },
  {
    id: "bullets",
    label: "Bullets",
    hint: "A plain list",
    icon: "bullets",
    group: "Text",
    words: "unordered list ul",
    node: { type: "bulletList", content: [{ type: "listItem", content: [paragraph] }] },
    run: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    id: "numbers",
    label: "Numbers",
    hint: "A list in order",
    icon: "numbers",
    group: "Text",
    words: "ordered list ol steps",
    node: { type: "orderedList", content: [{ type: "listItem", content: [paragraph] }] },
    run: (editor) => editor.chain().focus().toggleOrderedList().run(),
  },
  {
    id: "checks",
    label: "Checklist",
    hint: "Boxes to tick",
    icon: "checks",
    group: "Text",
    words: "task todo list checkbox",
    node: { type: "taskList", content: [{ type: "taskItem", content: [paragraph] }] },
    run: (editor) => editor.chain().focus().toggleTaskList().run(),
  },
  {
    id: "quote",
    label: "Quote",
    hint: "Someone else’s words",
    icon: "quote",
    group: "Text",
    words: "blockquote cite",
    node: { type: "blockquote", content: [paragraph] },
    run: (editor) => editor.chain().focus().toggleBlockquote().run(),
  },
];

export function findBlocks(query: string) {
  const words = query.toLowerCase().trim();
  if (!words) return blockItems;
  const score = ({ label, words: also = "" }: BlockItem) => {
    const name = label.toLowerCase();
    if (name.startsWith(words)) return 0;
    if (also.split(" ").some((w) => w.startsWith(words))) return 1;
    return name.includes(words) ? 2 : 3;
  };
  return blockItems
    .map((item) => ({ item, score: score(item) }))
    .filter((r) => r.score < 3)
    .sort((a, b) => a.score - b.score)
    .map((r) => r.item);
}

// after the block the cursor's in, or in place of it when it's an empty line
export function insertBlock(editor: Editor, json: JSONContent) {
  const { state } = editor;
  const node = state.schema.nodeFromJSON(json);
  const { $from, $to } = state.selection;
  const { tr } = state;
  let at = -1;
  for (let depth = $to.depth; depth > 0 && at < 0; depth--) {
    const parent = $to.node(depth - 1);
    const index = $to.index(depth - 1);
    const blank = depth === $from.depth && $from.parent.type.name === "paragraph" && !$from.parent.content.size;
    if (blank && parent.canReplaceWith(index, index + 1, node.type)) {
      at = $from.before(depth);
      tr.replaceWith(at, $from.after(depth), node);
    } else if (parent.canReplaceWith(index + 1, index + 1, node.type)) {
      at = $to.after(depth);
      tr.insert(at, node);
    }
  }
  if (at < 0) {
    // a whole block is selected
    at = $to.pos;
    tr.insert(at, node);
  }
  const inside = TextSelection.findFrom(tr.doc.resolve(at + 1), 1, true);
  if (!node.isAtom && inside && inside.from < at + node.nodeSize) tr.setSelection(inside);
  else if (NodeSelection.isSelectable(node)) tr.setSelection(NodeSelection.create(tr.doc, at));
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
}

// numbers it, adds its text at the end and goes there to write it
function insertFootnote(editor: Editor) {
  const { state } = editor;
  const { footnoteReference, footnoteDefinition, paragraph: line } = state.schema.nodes;
  const used = new Set<string>();
  state.doc.descendants((node) => {
    if (node.type === footnoteReference || node.type === footnoteDefinition) used.add(node.attrs.label);
  });
  let label = 1;
  while (used.has(String(label))) label++;
  const attrs = { label: String(label) };
  const { tr } = state;
  const { $to } = state.selection;
  if (!$to.parent.inlineContent || $to.parent.type.spec.code) return;
  tr.insert($to.pos, footnoteReference.create(attrs));
  // ahead of the empty line the editor keeps last
  const last = tr.doc.lastChild!;
  const end = tr.doc.content.size - (last.type === line && !last.content.size && tr.doc.childCount > 1 ? last.nodeSize : 0);
  tr.insert(end, footnoteDefinition.create(attrs, line.create()));
  tr.setSelection(TextSelection.create(tr.doc, end + 2));
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
}
