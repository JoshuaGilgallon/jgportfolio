import type { ComponentProps } from "react";
import { calloutKind, uploadSize, type CalloutKind } from "@/lib/markdown/syntax";
import { ChevronRight } from "./icons";

// the blocks lib/markdown/remark-blocks.ts names, drawn the same on the pages, in the preview
// and in the editor. styles are in prose.module.css

const calloutIcons: Record<CalloutKind, string> = {
  note: "M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16M12 11.5V16M12 8.3h.01",
  tip: "M9.5 17.5h5M10.5 20h3M12 4a5.5 5.5 0 0 0-3.2 10c.5.4.7.9.7 1.5h5c0-.6.2-1.1.7-1.5A5.5 5.5 0 0 0 12 4",
  warning: "M10.6 5.3 4 16.8a1.6 1.6 0 0 0 1.4 2.4h13.2a1.6 1.6 0 0 0 1.4-2.4L13.4 5.3a1.6 1.6 0 0 0-2.8 0M12 10v3.5M12 16.3h.01",
};

export const calloutLabels: Record<CalloutKind, string> = { note: "Note", tip: "Tip", warning: "Warning" };

export function CalloutIcon({ kind }: { kind: CalloutKind }) {
  return (
    <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={calloutIcons[kind]} />
    </svg>
  );
}

export function ProseImage({ src, alt = "", ...props }: ComponentProps<"img">) {
  const url = typeof src === "string" ? src : undefined;
  return (
    // any host and mostly unknown dimensions, so plain img
    // eslint-disable-next-line @next/next/no-img-element
    <img {...props} src={url} alt={alt} {...(url && uploadSize(url))} loading="lazy" decoding="async" className="sq" />
  );
}

type WithNode<T extends keyof React.JSX.IntrinsicElements> = ComponentProps<T> & { node?: unknown };

export const proseBlocks = {
  img: ({ node, ...props }: WithNode<"img">) => <ProseImage {...props} />,
  aside: ({ node, children, ...props }: WithNode<"aside"> & { "data-callout"?: string }) => {
    const kind = calloutKind(props["data-callout"]);
    return (
      <aside {...props} className="sq" aria-label={calloutLabels[kind]}>
        <CalloutIcon kind={kind} />
        <div>{children}</div>
      </aside>
    );
  },
  summary: ({ node, children, ...props }: WithNode<"summary">) => (
    <summary {...props}>
      <ChevronRight />
      <span>{children}</span>
    </summary>
  ),
};
