import type { Extension as FromMarkdownExtension } from "mdast-util-from-markdown";
import { directiveFromMarkdown, directiveToMarkdown } from "mdast-util-directive";
import type { Options as ToMarkdownExtension } from "mdast-util-to-markdown";
import { directive } from "micromark-extension-directive";
import type { Extension as MicromarkExtension } from "micromark-util-types";

// the blocks markdown has no syntax for, written as directives:
//
//   :::callout{kind="tip"}      :::toggle[Summary]      :::gallery            ::button[Label]{href="https://…"}
//   body                        body                    ![](a) ![](b)
//   :::                         :::                     :::
//
// only the block forms are on. the inline one turns text like "10:30" or "std::vec" into markup

export function blockSyntax(): MicromarkExtension {
  return { flow: directive().flow };
}

export function blockFromMarkdown(): FromMarkdownExtension {
  return directiveFromMarkdown();
}

export function blockToMarkdown(): ToMarkdownExtension {
  const extension = directiveToMarkdown();
  // with inline directives off, a colon inside a sentence needs no escaping
  return { ...extension, unsafe: extension.unsafe?.filter((rule) => rule.inConstruct !== "phrasing" && !isPhrasingColon(rule)) };
}

const isPhrasingColon = (rule: { character: string; inConstruct?: unknown }) =>
  rule.character === ":" && Array.isArray(rule.inConstruct) && rule.inConstruct.includes("phrasing");

export const calloutKinds = ["note", "tip", "warning"] as const;
export type CalloutKind = (typeof calloutKinds)[number];
export const calloutKind = (value: unknown): CalloutKind =>
  calloutKinds.includes(value as CalloutKind) ? (value as CalloutKind) : "note";

// an image's size rides on its url as a fragment, so it's still a plain markdown image anywhere else
export const imageSizes = ["small", "full", "wide"] as const;
export type ImageSize = (typeof imageSizes)[number];

export function splitImageSize(url: string): { src: string; size: ImageSize } {
  const match = url.match(/#(small|wide)$/);
  return match ? { src: url.slice(0, match.index), size: match[1] as ImageSize } : { src: url, size: "full" };
}

export const joinImageSize = (src: string, size: ImageSize) => (size === "full" ? src : `${src}#${size}`);

// uploads carry their pixel size in the name, which lets the page hold their space
export function uploadSize(src: string) {
  const match = src.match(/^\/media\/[a-z0-9]+-(\d+)x(\d+)\.[a-z]+$/);
  return match ? { width: Number(match[1]), height: Number(match[2]) } : undefined;
}
