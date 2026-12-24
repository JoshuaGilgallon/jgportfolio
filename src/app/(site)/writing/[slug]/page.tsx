import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/markdown";
import { ShareButton } from "@/components/share-button";
import { TextLink } from "@/components/text-link";
import { getPost, getPosts, getShareLink } from "@/lib/content";
import { formatLongDate, readingTime } from "@/lib/format";
import { entryMetadata } from "@/lib/link-preview";
import a from "../../article.module.css";

// the build needs at least one param, so use a placeholder that 404s
const PLACEHOLDER = "__none__";

export async function generateStaticParams() {
  const posts = await getPosts();
  return posts.length ? posts.map((p) => ({ slug: p.slug })) : [{ slug: PLACEHOLDER }];
}

export async function generateMetadata({ params }: PageProps<"/writing/[slug]">): Promise<Metadata> {
  const post = await getPost((await params).slug);
  if (!post) return {};
  return entryMetadata("posts", post, {
    type: "article",
    publishedTime: post.date.toISOString(),
    modifiedTime: post.updatedAt.toISOString(),
  });
}

export default function PostPage({ params }: PageProps<"/writing/[slug]">) {
  return (
    <>
      <div className={a.header}>
        <span className={a.back}>
          <TextLink href="/writing" back>
            Writing
          </TextLink>
        </span>
      </div>
      <Suspense fallback={<div className={a.pending} />}>
        <Post slug={params.then((p) => p.slug)} />
      </Suspense>
    </>
  );
}

async function Post({ slug }: { slug: Promise<string> }) {
  const post = await getPost(await slug);
  if (!post) notFound();

  return (
    <article>
      <header>
        <h1 className={a.title}>{post.title}</h1>
        {post.summary && <p className={a.summary}>{post.summary}</p>}
        <p className={a.meta}>
          <time dateTime={post.date.toISOString()}>{formatLongDate(post.date)}</time>
          <span>{readingTime(post.body)} min read</span>
        </p>
        <div className={a.actions}>
          <ShareButton url={await getShareLink("posts", post)} title={post.title} className={a.button} />
        </div>
      </header>
      <div className={a.body}>
        <Markdown contents>{post.body}</Markdown>
      </div>
    </article>
  );
}
