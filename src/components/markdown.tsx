import rehypeShiki from "@shikijs/rehype";
import { cacheLife, cacheTag } from "next/cache";
import { MarkdownAsync } from "react-markdown";
import remarkGfm from "remark-gfm";
import { tags } from "@/lib/content";
import { rehypeHeadings, type ArticleHeading } from "@/lib/markdown/headings";
import { remarkBlocks } from "@/lib/markdown/remark-blocks";
import { pagePath, sameTab, pagePaths, urlTransform } from "@/lib/page-links";
import { pageTitles } from "@/lib/page-titles";
import { ArticleBody } from "./article-body";
import { CodeBlock } from "./code-block";
import { Contents } from "./contents";
import { PageLink } from "./page-link";
import { proseBlocks } from "./prose-blocks";
import s from "./prose.module.css";

// raw html stays disabled. `contents` lists the headings beside or above the body
export async function Markdown({ children, contents = false }: { children: string; contents?: boolean }) {
  // cached so highlighting only runs once per body
  "use cache";
  cacheLife("content");

  // page links show their page's title, so renames refresh this
  const paths = pagePaths(children);
  if (paths.length) cacheTag(tags.projects, tags.posts, tags.pages);
  const titles = await pageTitles(paths);

  // called rather than rendered, so the headings are in before the list above them
  const headings: ArticleHeading[] = [];
  const body = await MarkdownAsync({
    children,
    urlTransform,
    remarkPlugins: [remarkGfm, remarkBlocks],
    rehypePlugins: [
      [rehypeHeadings, { found: headings }],
      [
        rehypeShiki,
        {
          theme: "github-light",
          lazy: true,
          fallbackLanguage: "text",
          defaultLanguage: "text",
        },
      ],
    ],
    components: {
      ...proseBlocks,
      pre: ({ node, className, ...props }) => (
        <CodeBlock>
          <pre className={`${className ?? ""} sq`} {...props} />
        </CodeBlock>
      ),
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
    },
  });

  return (
    <ArticleBody>
      {contents && headings.length > 0 && <Contents headings={headings} />}
      <div className={s.prose} data-prose>
        {body}
      </div>
    </ArticleBody>
  );
}
