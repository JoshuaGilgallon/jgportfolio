import type { Metadata } from "next";
import { entryPath, type SharedType } from "./short-links";
import { site } from "./site";

type Entry = { slug: string; title: string; summary: string; updatedAt: Date };

export const cardSize = { width: 1200, height: 630 };

// what an entry's link shows when it's pasted into a chat or a post.
// layout.tsx's openGraph is replaced rather than merged, so it's all here
export function entryMetadata(type: SharedType, entry: Entry, openGraph: Metadata["openGraph"] = {}): Metadata {
  const path = entryPath(type, entry.slug);
  const description = entry.summary || undefined;
  return {
    title: entry.title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: site.fullName,
      locale: "en_GB",
      url: path,
      title: entry.title,
      description,
      // apps keep an image by its address, so an edit needs a new one
      images: [{ url: `${path}/card.png?v=${entry.updatedAt.getTime()}`, ...cardSize, type: "image/png", alt: entry.title }],
      ...openGraph,
    },
  };
}
