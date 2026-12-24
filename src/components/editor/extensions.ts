import { Extension, Mark, Node, mergeAttributes, type Editor } from "@tiptap/core";
import { Code } from "@tiptap/extension-code";
import { CodeBlock } from "@tiptap/extension-code-block";
import { Heading } from "@tiptap/extension-heading";
import { Link } from "@tiptap/extension-link";
import { BulletList, ListItem, OrderedList, TaskItem, TaskList } from "@tiptap/extension-list";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { Selection } from "@tiptap/extensions";
import { Fragment, Slice, type Node as PMNode } from "@tiptap/pm/model";
import { Plugin, PluginKey, TextSelection, type NodeSelection } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import { ReactNodeViewRenderer } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { FindReplace } from "./find";
import { Highlighter } from "./highlight";
import { docToMarkdown, markdownToDoc } from "./markdown";
import { insertUploads } from "./upload";
import { ButtonView, CalloutView, CodeBlockView, FootnoteView, GalleryView, ImageView, RawView, ToggleView } from "./views";

const spread = { spread: { default: false, rendered: false } };

/* marks */

// a word that links to a page on the site, components/page-link.tsx draws it there
export const Slab = Mark.create({
  name: "slab",
  priority: 1001,
  inclusive: false,
  excludes: "link slab",
  addAttributes() {
    return {
      path: {
        default: "/",
        parseHTML: (el) => el.getAttribute("data-slab"),
        renderHTML: ({ path }) => ({ "data-slab": path }),
      },
      sameTab: {
        default: false,
        parseHTML: (el) => el.hasAttribute("data-same-tab"),
        renderHTML: ({ sameTab }) => (sameTab ? { "data-same-tab": "" } : {}),
      },
    };
  },
  parseHTML: () => [{ tag: "span[data-slab]" }],
  renderHTML: ({ HTMLAttributes }) => ["span", mergeAttributes(HTMLAttributes, { class: "sq" }), 0],
});

/* inline nodes */

const InlineImage = Node.create({
  name: "inlineImage",
  group: "inline",
  inline: true,
  atom: true,
  addAttributes: () => ({ src: { default: "" }, alt: { default: "" }, title: { default: null } }),
  renderHTML: ({ HTMLAttributes }) => ["img", mergeAttributes(HTMLAttributes, { class: "sq" })],
});

const FootnoteReference = Node.create({
  name: "footnoteReference",
  group: "inline",
  inline: true,
  atom: true,
  addAttributes: () => ({
    label: {
      default: "1",
      parseHTML: (el) => el.getAttribute("data-footnote"),
      renderHTML: ({ label }) => ({ "data-footnote": label }),
    },
  }),
  parseHTML: () => [{ tag: "sup[data-footnote]" }],
  renderHTML: ({ node, HTMLAttributes }) => ["sup", HTMLAttributes, node.attrs.label],
});

/* blocks, drawn by views.tsx */

// one html attribute carries all of a node's own, so copy and paste inside the editor keeps them
function attributes(defaults: Record<string, unknown>) {
  const read = (el: HTMLElement): Record<string, unknown> => {
    try {
      return JSON.parse(el.getAttribute("data-attrs") ?? "{}");
    } catch {
      return {};
    }
  };
  return Object.fromEntries(
    Object.entries(defaults).map(([name, value]) => [
      name,
      { default: value, rendered: false, parseHTML: (el: HTMLElement) => read(el)[name] ?? value },
    ]),
  );
}

const block = (name: string) => ({ "data-block": name });

const Image = Node.create({
  name: "image",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => ({
    ...attributes({ src: "", alt: "", caption: "", size: "full" }),
    // set while the file is on its way up, see upload.ts
    uploadId: { default: null, rendered: false },
  }),
  parseHTML: () => [
    { tag: "div[data-block=image]" },
    {
      tag: "img[src]",
      getAttrs: (el) => {
        const src = el.getAttribute("src") ?? "";
        return /^(https:|\/media\/)/.test(src) ? { src, alt: el.getAttribute("alt") ?? "" } : false;
      },
    },
  ],
  renderHTML: ({ node }) => {
    const { src, alt, caption, size } = node.attrs;
    return ["div", { ...block("image"), "data-attrs": JSON.stringify({ src, alt, caption, size }) }];
  },
  addNodeView: () => ReactNodeViewRenderer(ImageView),
});

const Gallery = Node.create({
  name: "gallery",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => attributes({ images: [] }),
  parseHTML: () => [{ tag: "div[data-block=gallery]" }],
  renderHTML: ({ node }) => ["div", { ...block("gallery"), "data-attrs": JSON.stringify(node.attrs) }],
  addNodeView: () => ReactNodeViewRenderer(GalleryView),
});

const LinkButton = Node.create({
  name: "linkButton",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => attributes({ label: "", href: "" }),
  parseHTML: () => [{ tag: "div[data-block=button]" }],
  renderHTML: ({ node }) => ["div", { ...block("button"), "data-attrs": JSON.stringify(node.attrs) }],
  addNodeView: () => ReactNodeViewRenderer(ButtonView),
});

const RawBlock = Node.create({
  name: "rawBlock",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes: () => attributes({ source: "" }),
  parseHTML: () => [{ tag: "div[data-block=raw]" }],
  renderHTML: ({ node }) => ["div", { ...block("raw"), "data-attrs": JSON.stringify(node.attrs) }],
  addNodeView: () => ReactNodeViewRenderer(RawView),
});

const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "block+",
  defining: true,
  addAttributes: () => attributes({ kind: "note" }),
  parseHTML: () => [{ tag: "div[data-block=callout]" }],
  renderHTML: ({ node }) => ["div", { ...block("callout"), "data-attrs": JSON.stringify(node.attrs) }, 0],
  addNodeView: () => ReactNodeViewRenderer(CalloutView),
});

const Toggle = Node.create({
  name: "toggle",
  group: "block",
  content: "block+",
  defining: true,
  isolating: true,
  addAttributes: () => attributes({ summary: "" }),
  parseHTML: () => [{ tag: "div[data-block=toggle]" }],
  renderHTML: ({ node }) => ["div", { ...block("toggle"), "data-attrs": JSON.stringify(node.attrs) }, 0],
  addNodeView: () => ReactNodeViewRenderer(ToggleView),
});

const FootnoteDefinition = Node.create({
  name: "footnoteDefinition",
  group: "block",
  content: "block+",
  defining: true,
  isolating: true,
  addAttributes: () => attributes({ label: "1" }),
  parseHTML: () => [{ tag: "div[data-block=footnote]" }],
  renderHTML: ({ node }) => ["div", { ...block("footnote"), "data-attrs": JSON.stringify(node.attrs) }, 0],
  addNodeView: () => ReactNodeViewRenderer(FootnoteView),
});

const align = {
  align: {
    default: null,
    parseHTML: (el: HTMLElement) => el.style.textAlign || null,
    renderHTML: ({ align }: { align?: string | null }) => (align ? { style: `text-align: ${align}` } : {}),
  },
};
const cell = { content: "paragraph+", addAttributes: () => ({ colspan: { default: 1 }, rowspan: { default: 1 }, colwidth: { default: null }, ...align }) };

// a markdown table's first row is its header, whatever moved there
const HeaderRow = Extension.create({
  name: "headerRow",
  addProseMirrorPlugins: () => [
    new Plugin({
      appendTransaction: (transactions, _old, state) => {
        if (!transactions.some((tr) => tr.docChanged)) return null;
        const { tableHeader, tableCell } = state.schema.nodes;
        const { tr } = state;
        state.doc.descendants((node, pos) => {
          if (node.type.name !== "table") return !node.isTextblock;
          node.forEach((row, rowOffset, r) =>
            row.forEach((c, cellOffset) => {
              const type = r === 0 ? tableHeader : tableCell;
              if (c.type !== type) tr.setNodeMarkup(pos + 1 + rowOffset + 1 + cellOffset, type, c.attrs);
            }),
          );
          return false;
        });
        return tr.docChanged ? tr : null;
      },
    }),
  ],
});

/* behaviour */

// marks the block being written, focus mode dims the others
const CurrentBlock = Extension.create({
  name: "currentBlock",
  addProseMirrorPlugins: () => [
    new Plugin({
      props: {
        decorations: ({ doc, selection }) => {
          const { $from, $to } = selection;
          const from = $from.depth ? $from.before(1) : $from.pos;
          const to = $to.depth ? $to.after(1) : $to.pos;
          const marks: Decoration[] = [];
          doc.forEach((node, pos) => {
            if (pos + node.nodeSize > from && pos < to) marks.push(Decoration.node(pos, pos + node.nodeSize, { class: "is-current" }));
          });
          return DecorationSet.create(doc, marks);
        },
      },
    }),
  ],
});

// the grey words on an empty line. works from the document being drawn, the editor still holds
// the one before it while a change goes in
const Hint = Extension.create({
  name: "hint",
  addProseMirrorPlugins: () => [
    new Plugin({
      props: {
        decorations: ({ doc, selection: { $anchor } }) => {
          const { parent: line, depth } = $anchor;
          if (!line.isTextblock || line.content.size) return null;
          let text = "";
          if (line.type.name === "heading") text = "Heading";
          else if (line.type.name === "paragraph" && depth === 1)
            text = doc.childCount === 1 ? "Start writing, or press / for blocks" : "Press / for blocks";
          if (!text) return null;
          const at = $anchor.before();
          return DecorationSet.create(doc, [
            Decoration.node(at, at + line.nodeSize, { class: "is-empty", "data-placeholder": text }),
          ]);
        },
      },
    }),
  ],
});

const looksLikeMarkdown = (text: string) =>
  /^(#{1,6} |[-*+] |\d+[.)] |> |```|:::|\|.+\|)/m.test(text) || /\*\*\S.*?\*\*|`[^`\n]+`|\[[^\]\n]+\]\([^)\s]+\)/.test(text);

const imageFiles = (data: DataTransfer | null) => [...(data?.files ?? [])].filter((f) => f.type.startsWith("image/"));

// copies out as markdown, pastes markdown and image files in
const Clipboard = Extension.create({
  name: "markdownClipboard",
  addProseMirrorPlugins() {
    const { editor } = this;
    let plain = false;
    return [
      new Plugin({
        key: new PluginKey("markdownClipboard"),
        props: {
          handleKeyDown: (_view, event) => {
            plain = event.shiftKey;
            return false;
          },
          clipboardTextSerializer: (slice: Slice) => {
            const { schema } = editor;
            // part of one line is only its words
            if (slice.content.childCount === 1 && slice.openStart > 0) return slice.content.textBetween(0, slice.content.size, "\n", "\n");
            const doc = schema.topNodeType.createAndFill(null, slice.content);
            return doc ? docToMarkdown(doc) : slice.content.textBetween(0, slice.content.size, "\n\n", "\n");
          },
          handlePaste: (view, event) => {
            const files = imageFiles(event.clipboardData);
            const html = event.clipboardData?.getData("text/html");
            if (files.length && !html) {
              insertUploads(editor, files);
              return true;
            }
            const text = event.clipboardData?.getData("text/plain") ?? "";
            const { $from } = view.state.selection;
            if (html || plain || !text || $from.parent.type.spec.code || !looksLikeMarkdown(text)) return false;
            const { content } = markdownToDoc(text, view.state.schema);
            // one line pastes into the line it's on
            const inline = content.childCount === 1 && content.firstChild?.type.name === "paragraph";
            editor.commands.insertContent((inline ? content.firstChild!.content : content).toJSON());
            return true;
          },
          handleDrop: (view, event) => {
            const files = imageFiles(event.dataTransfer);
            if (!files.length) return false;
            event.preventDefault();
            insertUploads(editor, files, view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos);
            return true;
          },
        },
      }),
    ];
  },
});

const Shortcuts = Extension.create({
  name: "blockShortcuts",
  // ahead of the line break's own mod enter
  priority: 1000,
  addKeyboardShortcuts() {
    return {
      "Alt-ArrowUp": ({ editor }) => moveBlock(editor, -1),
      "Alt-ArrowDown": ({ editor }) => moveBlock(editor, 1),
      "Mod-Shift-d": ({ editor }) => duplicateBlock(editor),
      // out of a callout, a table or a code block, onto a new line below
      "Mod-Enter": ({ editor }) => exitBlock(editor),
    };
  },
});

/* block commands, for the top level block holding the selection or the one at pos */

function blockAt(editor: Editor, pos?: number) {
  const { doc, selection } = editor.state;
  const index = doc.resolve(pos ?? selection.from).index(0);
  if (index >= doc.childCount) return null;
  let start = 0;
  for (let i = 0; i < index; i++) start += doc.child(i).nodeSize;
  return { node: doc.child(index), start, index };
}

export function moveBlock(editor: Editor, by: -1 | 1, pos?: number) {
  const at = blockAt(editor, pos);
  const { doc, selection, tr } = editor.state;
  if (!at || !doc.maybeChild(at.index + by)) return true;
  const { node, start, index } = at;
  const target = by < 0 ? start - doc.child(index - 1).nodeSize : start + doc.child(index + 1).nodeSize;
  tr.delete(start, start + node.nodeSize).insert(target, node);
  const inside = selection.from >= start && selection.to <= start + node.nodeSize && selection instanceof TextSelection;
  if (inside) tr.setSelection(TextSelection.create(tr.doc, selection.anchor - start + target, selection.head - start + target));
  editor.view.dispatch(tr.scrollIntoView());
  return true;
}

export function duplicateBlock(editor: Editor, pos?: number) {
  const at = blockAt(editor, pos);
  if (!at) return true;
  const end = at.start + at.node.nodeSize;
  editor.view.dispatch(editor.state.tr.insert(end, at.node).scrollIntoView());
  return true;
}

export function deleteBlock(editor: Editor, pos?: number) {
  const at = blockAt(editor, pos);
  if (at) editor.view.dispatch(editor.state.tr.delete(at.start, at.start + at.node.nodeSize));
  return true;
}

function exitBlock(editor: Editor) {
  const at = blockAt(editor);
  if (!at) return false;
  const end = at.start + at.node.nodeSize;
  return editor.chain().insertContentAt(end, { type: "paragraph" }).setTextSelection(end + 1).scrollIntoView().run();
}

// a drag that starts outside the text. prosemirror takes it from there: the line showing
// where it lands, and the drop. moved is the block's own selection when it's leaving its place
export function startDrag(editor: Editor, node: PMNode, event: React.DragEvent, moved?: NodeSelection) {
  // prosemirror clears node, or else the whole selection, out of the text as it drops. a new
  // block isn't in there yet, so it has nothing to clear. the types leave node off
  const source = moved ?? { replace: () => {} };
  editor.view.dragging = { slice: new Slice(Fragment.from(node), 0, 0), move: !!moved, node: source } as typeof editor.view.dragging;
  event.dataTransfer.effectAllowed = moved ? "move" : "copy";
  event.dataTransfer.setData("text/plain", node.textContent || " ");
}

export function endDrag(editor: Editor) {
  editor.view.dragging = null;
}

export const extensions = [
  StarterKit.configure({
    heading: false,
    code: false,
    codeBlock: false,
    link: false,
    // markdown has no underline
    underline: false,
    bulletList: false,
    orderedList: false,
    listItem: false,
    dropcursor: { color: false, class: "drop-cursor", width: 3 },
  }),
  // the page's title is its only h1, though older text may hold one
  Heading.configure({ levels: [1, 2, 3, 4, 5, 6] }).extend({
    addInputRules() {
      return (this.parent?.() ?? []).filter((_, i) => i > 0 && i < 4);
    },
  }),
  Code.extend({ excludes: "" }),
  Link.configure({
    openOnClick: false,
    defaultProtocol: "https",
    markdownLinks: true,
    HTMLAttributes: { target: null, rel: null },
    // the site drops anything else, see urlTransform
    isAllowedUri: (url, { defaultValidate }) => /^[/#?]/.test(url) || defaultValidate(url),
  }).extend({ excludes: "slab link", inclusive: false }),
  Slab,
  BulletList.extend({ addAttributes: () => spread }),
  OrderedList.extend({
    addAttributes() {
      return { ...this.parent?.(), ...spread };
    },
  }),
  ListItem,
  TaskList.extend({ addAttributes: () => spread }),
  TaskItem.configure({ nested: true }),
  CodeBlock.extend({
    addAttributes() {
      return { ...this.parent?.(), meta: { default: null, rendered: false } };
    },
    addNodeView: () => ReactNodeViewRenderer(CodeBlockView),
  }).configure({ enableTabIndentation: true, tabSize: 4 }),
  Table.configure({ resizable: false }),
  TableRow,
  TableHeader.extend(cell),
  TableCell.extend(cell),
  HeaderRow,
  Image,
  InlineImage,
  Gallery,
  Callout,
  Toggle,
  LinkButton,
  RawBlock,
  FootnoteReference,
  FootnoteDefinition,
  Hint,
  Selection.configure({ className: "held-selection" }),
  CurrentBlock,
  Clipboard,
  Shortcuts,
  Highlighter,
  FindReplace,
];
