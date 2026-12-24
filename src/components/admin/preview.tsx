"use client";

import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { remarkBlocks } from "@/lib/markdown/remark-blocks";
import { pagePath, sameTab, urlTransform } from "@/lib/page-links";
import { PageLink } from "../page-link";
import { proseBlocks } from "../prose-blocks";
import prose from "../prose.module.css";

// no syntax colours in the preview. page links show their path, the site shows the title
export function Preview({ markdown }: { markdown: string }) {
  return (
    <div className={prose.prose} data-prose>
      <Markdown
        remarkPlugins={[remarkGfm, remarkBlocks]}
        urlTransform={urlTransform}
        components={{
          ...proseBlocks,
          pre: ({ node, className, ...props }) => <pre className={`${className ?? ""} sq`} {...props} />,
          a: ({ node, href, children, ...props }) => {
            const path = pagePath(href);
            if (!path) return <a href={href} {...props}>{children}</a>;
            return (
              <PageLink href={path} title={path} newTab={!sameTab(href)}>
                {children}
              </PageLink>
            );
          },
        }}
      >
        {markdown}
      </Markdown>
    </div>
  );
}
