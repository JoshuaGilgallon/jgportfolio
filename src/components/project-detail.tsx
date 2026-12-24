import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getProject, getShareLink } from "@/lib/content";
import { coverOf } from "@/lib/cover";
import { splitTags } from "@/lib/format";
import a from "@/app/(site)/article.module.css";
import c from "./project-cover.module.css";
import { ArrowUpRight } from "./icons";
import { Markdown } from "./markdown";
import { ProjectCover } from "./project-cover";
import { ProjectLogo } from "./project-logo";
import { ScrollBox } from "./scroll-box";
import { ShareButton } from "./share-button";

// shared by the modal and the full page
export async function ProjectDetail({ slug, inModal = false }: { slug: Promise<string>; inModal?: boolean }) {
  const project = await getProject(await slug);
  if (!project) notFound();

  const cover = coverOf(project);
  const link = await getShareLink("projects", project);
  const tags = splitTags(project.tags);
  const Heading = inModal ? "h2" : "h1";
  const headerClass =
    [
      project.logoUrl && a.withLogo,
      cover ? c.header : project.logoUrl && !inModal && a.logoSpace,
      cover && !inModal && `${c.page} sq`,
    ]
      .filter(Boolean)
      .join(" ") || undefined;
  // body streams in after the header
  const body = (
    <Suspense fallback={<div className={a.bodyPending} />}>
      <Markdown contents>{project.body}</Markdown>
    </Suspense>
  );

  return (
    <article>
      {/* data-box: the centred modal draws the header and body as two squircles, see modal.module.css */}
      {/* a logo sits left of the title. it comes after the title in the markup
          so the title stays the header's first child (modal.module.css trims it).
          a cover image goes behind all of it, see project-cover.module.css */}
      <header
        data-box={inModal || undefined}
        data-cover={cover ? "" : undefined}
        className={headerClass}
      >
        <Heading id="project-title" className={`${a.title} ${inModal || project.logoUrl || cover ? a.flush : ""}`}>
          {project.title}
        </Heading>
        {project.logoUrl && <ProjectLogo src={project.logoUrl} colour />}
        {cover && <ProjectCover cover={cover} />}
        {project.summary && <p className={a.summary}>{project.summary}</p>}
        {(project.year || tags.length > 0) && (
          <p className={a.meta}>
            {project.year && <span>{project.year}</span>}
            {tags.length > 0 && <span>{tags.join(", ")}</span>}
          </p>
        )}
        <div className={a.actions}>
          {project.url && (
            <a href={project.url} className={`${a.button} ${a.primary}`}>
              Visit <ArrowUpRight />
            </a>
          )}
          {project.repoUrl && (
            <a href={project.repoUrl} className={a.button}>
              Source <ArrowUpRight />
            </a>
          )}
          <ShareButton url={link} title={project.title} className={a.button} />
        </div>
      </header>
      {project.body.trim() &&
        (inModal ? (
          <ScrollBox className={a.body}>{body}</ScrollBox>
        ) : (
          <div className={a.body}>{body}</div>
        ))}
    </article>
  );
}
