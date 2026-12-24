import type { JSONContent } from "@tiptap/core";
import type { Mark, Node as PMNode, Schema } from "@tiptap/pm/model";
import type {
  AlignType,
  BlockContent,
  Definition,
  Image,
  List,
  ListItem,
  Paragraph,
  PhrasingContent,
  Root,
  RootContent,
  Table,
} from "mdast";
import type { ContainerDirective } from "mdast-util-directive";
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown, gfmToMarkdown } from "mdast-util-gfm";
import { toMarkdown } from "mdast-util-to-markdown";
import { gfm } from "micromark-extension-gfm";
import { pagePath, sameTab } from "@/lib/page-links";
import { galleryImages, loneImage } from "@/lib/markdown/remark-blocks";
import {
  blockFromMarkdown,
  blockSyntax,
  blockToMarkdown,
  calloutKind,
  joinImageSize,
  splitImageSize,
  type ImageSize,
} from "@/lib/markdown/syntax";

// markdown <-> the visual editor. markdown stays what's stored.
//
// blocks that haven't been edited are written back exactly as they were: prosemirror nodes
// are immutable, so a block that's still the same object is still the same text. anything the
// editor has no visual form for becomes a raw block holding its source

const sources = new WeakMap<PMNode, string>();

/* reading */

type Context = { markdown: string; definitions: Map<string, Definition> };

const key = (identifier: string) => identifier.toLowerCase();

function parseTree(markdown: string): Root {
  return fromMarkdown(markdown, {
    extensions: [gfm(), blockSyntax()],
    mdastExtensions: [gfmFromMarkdown(), blockFromMarkdown()],
  });
}

export function markdownToDoc(markdown: string, schema: Schema): PMNode {
  const tree = parseTree(markdown);
  const context: Context = { markdown, definitions: new Map() };
  for (const node of tree.children) {
    if (node.type === "definition") context.definitions.set(key(node.identifier), node);
  }
  const content = tree.children.map((node) => {
    const pm = schema.nodeFromJSON(readBlock(node, context));
    sources.set(pm, sourceOf(node, markdown));
    return pm;
  });
  return schema.topNodeType.create(null, content.length ? content : [schema.nodes.paragraph.create()]);
}

// from the start of the line, indented code needs its indent
function sourceOf(node: RootContent, markdown: string) {
  const start = node.position!.start;
  return markdown.slice(start.offset! - (start.column - 1), node.position!.end.offset).trimEnd();
}

const raw = (source: string): JSONContent => ({ type: "rawBlock", attrs: { source } });
const emptyParagraph: JSONContent = { type: "paragraph" };

function readBlock(node: RootContent, context: Context): JSONContent {
  switch (node.type) {
    case "paragraph": {
      const image = loneImage(node);
      return image ? readImage(image) : { type: "paragraph", content: readInline(node.children, context) };
    }
    case "heading":
      return { type: "heading", attrs: { level: node.depth }, content: readInline(node.children, context) };
    case "blockquote":
      return { type: "blockquote", content: readBlocks(node.children, context) };
    case "list":
      return readList(node, context) ?? rawNode(node, context);
    case "code":
      return {
        type: "codeBlock",
        attrs: { language: node.lang || null, meta: node.meta || null },
        content: node.value ? [{ type: "text", text: node.value }] : [],
      };
    case "thematicBreak":
      return { type: "horizontalRule" };
    case "table":
      return readTable(node, context);
    case "footnoteDefinition":
      return {
        type: "footnoteDefinition",
        attrs: { label: node.label ?? node.identifier },
        content: readBlocks(node.children, context),
      };
    case "containerDirective":
      if (node.name === "callout") {
        return {
          type: "callout",
          attrs: { kind: calloutKind(node.attributes?.kind) },
          content: readBlocks(node.children, context),
        };
      }
      if (node.name === "toggle") {
        const [label, ...rest] = node.children;
        const labelled = label?.type === "paragraph" && label.data?.directiveLabel;
        return {
          type: "toggle",
          attrs: { summary: labelled ? plainText(label.children) : "" },
          content: readBlocks(labelled ? rest : node.children, context),
        };
      }
      if (node.name === "gallery") {
        const images = galleryImages(node).map(({ url, alt }) => ({ src: url, alt: alt ?? "" }));
        return { type: "gallery", attrs: { images } };
      }
      return rawNode(node, context);
    case "leafDirective":
      if (node.name === "button" && node.attributes?.href) {
        return {
          type: "linkButton",
          attrs: { label: plainText(node.children), href: node.attributes.href },
        };
      }
      return rawNode(node, context);
    default:
      return rawNode(node, context);
  }
}

function rawNode(node: RootContent, context: Context): JSONContent {
  // the slice only lines up at the top level, further in it carries the parent's prefixes
  const top = node.position!.start.column === 1;
  return raw(top ? sourceOf(node, context.markdown) : write({ type: "root", children: [node] }));
}

function readBlocks(nodes: RootContent[], context: Context): JSONContent[] {
  return nodes.length ? nodes.map((n) => readBlock(n, context)) : [emptyParagraph];
}

function readImage(image: Image): JSONContent {
  const { src, size } = splitImageSize(image.url);
  return { type: "image", attrs: { src, size, alt: image.alt ?? "", caption: image.title ?? "" } };
}

function readList(list: List, context: Context): JSONContent | null {
  const tasks = list.children.filter((item) => item.checked != null).length;
  // checkboxes on only some items have no visual form here
  if (tasks && (tasks < list.children.length || list.ordered)) return null;
  const content = list.children.map((item): JSONContent => {
    const blocks = readBlocks(item.children, context);
    // items open with a line of text
    if (blocks[0].type !== "paragraph") blocks.unshift(emptyParagraph);
    return tasks
      ? { type: "taskItem", attrs: { checked: item.checked }, content: blocks }
      : { type: "listItem", content: blocks };
  });
  const spread = list.spread || list.children.some((item) => item.spread);
  if (tasks) return { type: "taskList", attrs: { spread }, content };
  if (list.ordered) return { type: "orderedList", attrs: { start: list.start ?? 1, spread }, content };
  return { type: "bulletList", attrs: { spread }, content };
}

function readTable(table: Table, context: Context): JSONContent {
  const columns = Math.max(...table.children.map((row) => row.children.length));
  return {
    type: "table",
    content: table.children.map((row, r) => ({
      type: "tableRow",
      content: Array.from({ length: columns }, (_, c) => ({
        type: r === 0 ? "tableHeader" : "tableCell",
        attrs: { align: table.align?.[c] ?? null },
        content: [{ type: "paragraph", content: readInline(row.children[c]?.children ?? [], context) }],
      })),
    })),
  };
}

type MarkJSON = { type: string; attrs?: Record<string, unknown> };

function readInline(nodes: PhrasingContent[], context: Context, marks: MarkJSON[] = []): JSONContent[] {
  const text = (value: string, extra: MarkJSON[] = []): JSONContent[] =>
    value ? [{ type: "text", text: value.replace(/\s*\n\s*/g, " "), marks: [...marks, ...extra] }] : [];
  const nested = (children: PhrasingContent[], mark: MarkJSON) => readInline(children, context, [...marks, mark]);
  const atom = (type: string, attrs?: Record<string, unknown>): JSONContent[] => [{ type, attrs, marks }];

  return nodes.flatMap((node): JSONContent[] => {
    switch (node.type) {
      case "text":
        return text(node.value);
      case "strong":
        return nested(node.children, { type: "bold" });
      case "emphasis":
        return nested(node.children, { type: "italic" });
      case "delete":
        return nested(node.children, { type: "strike" });
      case "inlineCode":
        return text(node.value, [{ type: "code" }]);
      case "break":
        return atom("hardBreak");
      case "link":
        return nested(node.children, linkMark(node.url, node.title));
      case "image":
        return atom("inlineImage", { src: node.url, alt: node.alt ?? "", title: node.title ?? null });
      case "footnoteReference":
        return atom("footnoteReference", { label: node.label ?? node.identifier });
      case "linkReference": {
        const target = context.definitions.get(key(node.identifier));
        return target ? nested(node.children, linkMark(target.url, target.title)) : readInline(node.children, context, marks);
      }
      case "imageReference": {
        const target = context.definitions.get(key(node.identifier));
        return target ? atom("inlineImage", { src: target.url, alt: node.alt ?? "", title: target.title ?? null }) : [];
      }
      // the site shows inline html as text, so it is text
      case "html":
        return text(node.value);
      default:
        return [];
    }
  });
}

function linkMark(url: string, title?: string | null): MarkJSON {
  const path = pagePath(url);
  return path
    ? { type: "slab", attrs: { path, sameTab: sameTab(url) } }
    : { type: "link", attrs: { href: url, title: title ?? null } };
}

function plainText(nodes: { type: string; value?: string; children?: unknown[] }[]): string {
  return nodes
    .map((n) => n.value ?? (n.children ? plainText(n.children as { type: string }[]) : ""))
    .join("");
}

/* writing */

type WriteOptions = { alternate?: boolean };

function write(root: Root, { alternate = false }: WriteOptions = {}) {
  return toMarkdown(root, {
    bullet: alternate ? "*" : "-",
    bulletOther: alternate ? "-" : "*",
    bulletOrdered: alternate ? ")" : ".",
    rule: "-",
    emphasis: "*",
    fences: true,
    listItemIndent: "one",
    extensions: [gfmToMarkdown(), blockToMarkdown()],
  }).trimEnd();
}

// which kind of list a block opens with, two alike in a row would read back as one list
const marker = (source: string) => source.match(/^ {0,3}(?:([-*+])|\d{1,9}([.)]))(?:\s|$)/)?.slice(1).find(Boolean);

export function docToMarkdown(doc: PMNode): string {
  const out: string[] = [];
  doc.forEach((node) => {
    let source = sources.get(node);
    if (source === undefined) {
      const block = writeBlock(node);
      source = block ? write({ type: "root", children: [block] }) : "";
      sources.set(node, source);
    }
    if (!source) return;
    const kind = marker(source);
    if (kind && out.length && marker(out[out.length - 1]) === kind) {
      const block = writeBlock(node);
      if (block?.type === "list") source = write({ type: "root", children: [block] }, { alternate: kind === "-" || kind === "." });
    }
    out.push(source);
  });
  return out.join("\n\n");
}

const writeBlocks = (node: PMNode): BlockContent[] => {
  const out: BlockContent[] = [];
  node.forEach((child) => {
    const block = writeBlock(child);
    if (block) out.push(block as BlockContent);
  });
  return out;
};

const text = (value: string) => ({ type: "text" as const, value });

// null for blocks with nothing in them, like the blank line at the end
function writeBlock(node: PMNode): RootContent | null {
  const { attrs } = node;
  switch (node.type.name) {
    case "paragraph": {
      const children = writeInline(node);
      return children.length ? { type: "paragraph", children } : null;
    }
    case "heading": {
      const children = writeInline(node, false);
      return children.length ? { type: "heading", depth: attrs.level, children } : null;
    }
    case "blockquote":
      return { type: "blockquote", children: writeBlocks(node) };
    case "bulletList":
      return { type: "list", ordered: false, spread: attrs.spread, children: writeItems(node) };
    case "taskList":
      return { type: "list", ordered: false, spread: attrs.spread, children: writeItems(node) };
    case "orderedList":
      return { type: "list", ordered: true, start: attrs.start, spread: attrs.spread, children: writeItems(node) };
    case "codeBlock":
      // meta needs a language in front of it
      return {
        type: "code",
        lang: attrs.language || (attrs.meta ? "text" : null),
        meta: attrs.meta,
        value: node.textContent,
      };
    case "horizontalRule":
      return { type: "thematicBreak" };
    case "table":
      return writeTable(node);
    case "image": {
      if (!attrs.src) return null;
      const url = joinImageSize(attrs.src, attrs.size as ImageSize);
      return { type: "paragraph", children: [{ type: "image", url, alt: attrs.alt, title: attrs.caption.trim() || null }] };
    }
    case "gallery": {
      const images = (attrs.images as { src: string; alt: string }[]).filter((image) => image.src);
      if (!images.length) return null;
      const children = images.flatMap(({ src, alt }, i): PhrasingContent[] => [
        ...(i ? [text("\n")] : []),
        { type: "image", url: src, alt },
      ]);
      return directive("gallery", {}, [{ type: "paragraph", children }]);
    }
    case "callout":
      return directive("callout", { kind: attrs.kind }, writeBlocks(node));
    case "toggle": {
      const label: Paragraph = { type: "paragraph", data: { directiveLabel: true }, children: [text(attrs.summary.trim() || "Details")] };
      return directive("toggle", {}, [label, ...writeBlocks(node)]);
    }
    case "linkButton":
      if (!attrs.href) return null;
      return {
        type: "leafDirective",
        name: "button",
        attributes: { href: attrs.href },
        children: [text(attrs.label.trim() || attrs.href)],
      };
    case "footnoteDefinition":
      return { type: "footnoteDefinition", identifier: attrs.label, label: attrs.label, children: writeBlocks(node) };
    case "rawBlock":
      // written out as is
      return attrs.source.trim() ? { type: "html", value: attrs.source } : null;
    default:
      return node.textContent ? { type: "paragraph", children: [text(node.textContent)] } : null;
  }
}

function directive(name: string, attributes: Record<string, string>, children: BlockContent[]): ContainerDirective {
  return { type: "containerDirective", name, attributes, children };
}

function writeItems(list: PMNode): ListItem[] {
  const items: ListItem[] = [];
  list.forEach((item) => {
    items.push({
      type: "listItem",
      spread: list.attrs.spread,
      checked: item.type.name === "taskItem" ? item.attrs.checked : null,
      children: writeBlocks(item),
    });
  });
  return items;
}

function writeTable(node: PMNode): Table {
  const align: AlignType[] = [];
  node.firstChild?.forEach((cell) => align.push(cell.attrs.align ?? null));
  const table: Table = { type: "table", align, children: [] };
  node.forEach((row) => {
    const cells: Table["children"][number]["children"] = [];
    row.forEach((cell) => {
      const children: PhrasingContent[] = [];
      // a cell is one line in markdown
      cell.forEach((block) => {
        if (children.length && block.content.size) children.push(text(" "));
        children.push(...writeInline(block, false));
      });
      cells.push({ type: "tableCell", children });
    });
    table.children.push({ type: "tableRow", children: cells });
  });
  return table;
}

type Inline = { node: PMNode; marks: readonly Mark[] };

function writeInline(block: PMNode, breaks = true): PhrasingContent[] {
  const items: Inline[] = [];
  block.forEach((node) => items.push({ node, marks: node.marks }));
  const isBreak = (item?: Inline) => item?.node.type.name === "hardBreak";
  // a break at the end of a block does nothing
  while (isBreak(items[items.length - 1])) items.pop();
  return trim(nest(items, breaks));
}

// markdown marks nest where prosemirror's overlap, so wrap the longest run first
function nest(items: Inline[], breaks: boolean): PhrasingContent[] {
  const out: PhrasingContent[] = [];
  for (let i = 0; i < items.length; ) {
    const { node, marks } = items[i];
    let best: { mark: Mark; end: number } | null = null;
    for (const mark of marks) {
      if (mark.type.name === "code") continue;
      let end = i + 1;
      while (end < items.length && mark.isInSet(items[end].marks)) end++;
      if (!best || end > best.end) best = { mark, end };
    }
    if (best) {
      const { mark, end } = best;
      const inner = items.slice(i, end).map((item) => ({ node: item.node, marks: mark.removeFromSet(item.marks) }));
      out.push(...wrap(mark, nest(inner, breaks)));
      i = end;
      continue;
    }
    out.push(...writeLeaf(node, marks, breaks));
    i++;
  }
  // neighbouring text has to be one node, or each piece gets escaped without seeing the next
  return out.reduce<PhrasingContent[]>((merged, node) => {
    const last = merged[merged.length - 1];
    if (node.type === "text" && last?.type === "text") last.value += node.value;
    else merged.push(node);
    return merged;
  }, []);
}

function writeLeaf(node: PMNode, marks: readonly Mark[], breaks: boolean): PhrasingContent[] {
  if (node.isText) {
    const value = node.text!;
    return marks.some((m) => m.type.name === "code") ? [{ type: "inlineCode", value }] : [text(value)];
  }
  const { attrs } = node;
  switch (node.type.name) {
    case "hardBreak":
      return breaks ? [{ type: "break" }] : [text(" ")];
    case "inlineImage":
      return attrs.src ? [{ type: "image", url: attrs.src, alt: attrs.alt, title: attrs.title }] : [];
    case "footnoteReference":
      return [{ type: "footnoteReference", identifier: attrs.label, label: attrs.label }];
    default:
      return [];
  }
}

function wrap(mark: Mark, children: PhrasingContent[]): PhrasingContent[] {
  if (!children.length) return [];
  const { attrs } = mark;
  switch (mark.type.name) {
    case "link":
      return [{ type: "link", url: attrs.href ?? "", title: attrs.title ?? null, children: children as never }];
    case "slab":
      return [{ type: "link", url: `page:${attrs.path}${attrs.sameTab ? "?same-tab" : ""}`, children: children as never }];
    case "bold":
    case "italic":
    case "strike": {
      // **bold ** isn't bold, so spaces at the ends move outside
      const before = takeSpace(children, "start");
      const after = takeSpace(children, "end");
      const type = ({ bold: "strong", italic: "emphasis", strike: "delete" } as const)[mark.type.name as "bold"];
      return [
        ...(before ? [text(before)] : []),
        ...(children.length ? [{ type, children } as PhrasingContent] : []),
        ...(after ? [text(after)] : []),
      ];
    }
    default:
      return children;
  }
}

function takeSpace(nodes: PhrasingContent[], side: "start" | "end") {
  const node = side === "start" ? nodes[0] : nodes[nodes.length - 1];
  if (node?.type !== "text") return "";
  const kept = side === "start" ? node.value.trimStart() : node.value.trimEnd();
  const space = node.value.length - kept.length;
  if (!space) return "";
  const taken = side === "start" ? node.value.slice(0, space) : node.value.slice(kept.length);
  if (kept) node.value = kept;
  else if (side === "start") nodes.shift();
  else nodes.pop();
  return taken;
}

function trim(nodes: PhrasingContent[]) {
  takeSpace(nodes, "start");
  takeSpace(nodes, "end");
  return nodes;
}
