import rehypeShiki from "@shikijs/rehype";
import { cacheLife, cacheTag } from "next/cache";
import { MarkdownAsync } from "react-markdown";
import remarkGfm from "remark-gfm";
import { tags } from "@/lib/content";
import { pagePath, sameTab, pagePaths, urlTransform } from "@/lib/page-links";
import { pageTitles } from "@/lib/page-titles";
import { PageLink } from "./page-link";
import s from "./prose.module.css";

// raw html stays disabled
export async function Markdown({ children }: { children: string }) {
  // cached so highlighting only runs once per body
  "use cache";
  cacheLife("content");

  // page links show their page's title, so renames refresh this
  const paths = pagePaths(children);
  if (paths.length) cacheTag(tags.projects, tags.posts, tags.pages);
  const titles = await pageTitles(paths);

  return (
    <div className={s.prose} data-prose>
      <MarkdownAsync
        urlTransform={urlTransform}
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[
          [
            rehypeShiki,
            {
              theme: "github-light",
              lazy: true,
              fallbackLanguage: "text",
              defaultLanguage: "text",
            },
          ],
        ]}
        components={{
          img: ({ src, alt = "", node, ...props }) => (
            // unknown dimensions, so plain img
            // eslint-disable-next-line @next/next/no-img-element
            <img src={typeof src === "string" ? src : undefined} alt={alt} loading="lazy" decoding="async" className="sq" {...props} />
          ),
          pre: ({ node, className, ...props }) => <pre className={`${className ?? ""} sq`} {...props} />,
          a: ({ node, href, children, ...props }) => {
            const path = pagePath(href);
            if (!path) return <a href={href} {...props}>{children}</a>;
            const title = titles.get(path);
            // no such published page, keep the word without a dead link
            return title ? (
              <PageLink href={path} title={title} newTab={!sameTab(href)}>
                {children}
              </PageLink>
            ) : (
              <>{children}</>
            );
          },
        }}
      >
        {children}
      </MarkdownAsync>
    </div>
  );
}
