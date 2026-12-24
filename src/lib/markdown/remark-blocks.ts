import type { Image, Paragraph, PhrasingContent, Root, RootContent } from "mdast";
import type { ContainerDirective, LeafDirective } from "mdast-util-directive";
import { blockFromMarkdown, blockSyntax, calloutKind, splitImageSize } from "./syntax";

type Parent = { children: RootContent[] };
type Data = { micromarkExtensions?: unknown[]; fromMarkdownExtensions?: unknown[] };

// remark plugin for the site's own blocks, shared by the pages and the admin preview.
// it only names elements here, components/prose-blocks.tsx draws them
export function remarkBlocks(this: unknown) {
  const data = (this as { data(): Data }).data();
  (data.micromarkExtensions ??= []).push(blockSyntax());
  (data.fromMarkdownExtensions ??= []).push([blockFromMarkdown()]);
  return (tree: Root, file: { toString(): string }) => transform(tree, String(file));
}

function transform(parent: Parent, source: string) {
  parent.children = parent.children.map((node) => {
    const next =
      node.type === "containerDirective"
        ? container(node, source)
        : node.type === "leafDirective"
          ? leaf(node, source)
          : node.type === "paragraph"
            ? figure(node)
            : node;
    if ("children" in next && next.type !== "paragraph") transform(next as Parent, source);
    return next;
  });
}

function container(node: ContainerDirective, source: string): RootContent {
  if (node.name === "callout") {
    node.data = { hName: "aside", hProperties: { dataCallout: calloutKind(node.attributes?.kind) } };
    return node;
  }
  if (node.name === "toggle") {
    const [label, ...rest] = node.children;
    const labelled = label?.type === "paragraph" && label.data?.directiveLabel;
    const summary: Paragraph = labelled ? label : { type: "paragraph", children: [{ type: "text", value: "Details" }] };
    summary.data = { ...summary.data, hName: "summary" };
    node.children = [summary, ...(labelled ? rest : node.children)];
    node.data = { hName: "details", hProperties: { className: ["sq"] } };
    return node;
  }
  if (node.name === "gallery") {
    const images = galleryImages(node);
    node.children = images as unknown as ContainerDirective["children"];
    node.data = { hName: "div", hProperties: { dataGallery: String(images.length) } };
    return node;
  }
  return verbatim(node, source);
}

function leaf(node: LeafDirective, source: string): RootContent {
  const href = node.attributes?.href;
  if (node.name !== "button" || !href) return verbatim(node, source);
  return {
    type: "paragraph",
    children: [{ type: "link", url: href, children: node.children as never, data: { hProperties: { dataButton: "" } } }],
  };
}

export function galleryImages(node: ContainerDirective): Image[] {
  return node.children.flatMap((child) =>
    child.type === "paragraph" ? child.children.filter((c): c is Image => c.type === "image") : [],
  );
}

// the image, when it's all there is in a paragraph
export function loneImage(node: Paragraph): Image | null {
  const [image, ...rest] = node.children.filter((c: PhrasingContent) => c.type !== "text" || c.value.trim());
  return image?.type === "image" && rest.length === 0 ? image : null;
}

function figure(node: Paragraph): RootContent {
  const image = loneImage(node);
  if (!image) return node;
  const { src, size } = splitImageSize(image.url);
  const caption = image.title?.trim();
  return {
    type: "paragraph",
    data: { hName: "figure", hProperties: { dataSize: size } },
    children: [
      { ...image, url: src, title: null },
      ...(caption
        ? [{ type: "emphasis" as const, data: { hName: "figcaption" }, children: [{ type: "text" as const, value: caption }] }]
        : []),
    ],
  };
}

// a directive the site doesn't know was most likely just text
function verbatim(node: RootContent, source: string): RootContent {
  const { start, end } = node.position ?? {};
  const value = source.slice(start?.offset ?? 0, end?.offset ?? 0);
  return { type: "paragraph", children: [{ type: "text", value }] };
}
