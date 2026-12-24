import type { Element, Nodes, Root } from "hast";

export type ArticleHeading = { id: string; text: string; level: 1 | 2 };

// ids the site itself uses. next keeps recent pages mounted, so these can share the document
const TAKEN = ["main", "about", "projects", "writing", "publications", "contact", "project-title"];

// fewer than this and the body is quicker to scan than a list
const MIN_HEADINGS = 2;

// rehype plugin that gives every heading an id to link to, and collects the ones for the
// contents list into `found`: the top two levels in use, not those inside a toggle or quote
export function rehypeHeadings({ found }: { found: ArticleHeading[] }) {
  return (tree: Root) => {
    const used = new Set(TAKEN);
    const visit = (node: Root | Element) => {
      for (const child of node.children) {
        if (child.type !== "element") continue;
        // the footnotes' own heading already has one
        if (depthOf(child) && !child.properties.id) child.properties.id = uniqueId(textOf(child), used);
        visit(child);
      }
    };
    visit(tree);

    const top = tree.children.filter((n): n is Element => n.type === "element" && depthOf(n) > 0 && textOf(n) !== "");
    const depths = [...new Set(top.map(depthOf))].sort();
    const listed = top.filter((n) => depths.indexOf(depthOf(n)) < 2);
    if (listed.length < MIN_HEADINGS) return;
    for (const n of listed) {
      found.push({ id: String(n.properties.id), text: textOf(n), level: depthOf(n) === depths[0] ? 1 : 2 });
    }
  };
}

// 0 for anything that isn't a heading
const depthOf = (node: Element) => Number(/^h([1-6])$/.exec(node.tagName)?.[1] ?? 0);

const textOf = (node: Element) => rawText(node).replace(/\s+/g, " ").trim();

function rawText(node: Nodes): string {
  if (node.type === "text") return node.value;
  // a footnote's number isn't part of the heading
  if (node.type === "element" && node.tagName === "sup") return "";
  return "children" in node ? node.children.map(rawText).join("") : "";
}

function uniqueId(text: string, used: Set<string>) {
  const slug =
    text
      .toLowerCase()
      .replace(/['’]/g, "")
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, "-")
      .replace(/^-+|-+$/g, "") || "section";
  let id = slug;
  for (let n = 2; used.has(id); n++) id = `${slug}-${n}`;
  used.add(id);
  return id;
}
