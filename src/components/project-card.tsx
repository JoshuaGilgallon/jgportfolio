import Link from "next/link";
import type { Project } from "@/lib/db/schema";
import { splitTags } from "@/lib/format";
import { ChevronRight } from "./icons";
import { ProjectLogo } from "./project-logo";
import s from "./project-card.module.css";

// opens the modal, scroll={false} keeps the page in place
export function ProjectCard({ project }: { project: Project }) {
  const tags = splitTags(project.tags);

  return (
    <Link href={`/projects/${project.slug}`} scroll={false} prefetch className={`${s.card} sq`} data-morph-source>
      <div className={s.top}>
        {project.logoUrl && <ProjectLogo src={project.logoUrl} />}
        {project.year && <span className={s.year}>{project.year}</span>}
      </div>
      <h3 className={s.title}>{project.title}</h3>
      {project.summary && <p className={s.summary}>{project.summary}</p>}
      <div className={s.foot}>
        <p className={s.tags}>{tags.join(" · ")}</p>
        <span className={s.plus} data-plus aria-hidden>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round">
            <path d="M12 6.5v11M6.5 12h11" />
          </svg>
        </span>
      </div>
    </Link>
  );
}

export function ProjectGrid({ children }: { children: React.ReactNode }) {
  return <div className={s.grid}>{children}</div>;
}

// under the home grid when some projects aren't featured
export function AllProjects() {
  return (
    <Link href="/projects" className={`${s.all} sq`}>
      See all projects
      <ChevronRight className={s.allChevron} />
    </Link>
  );
}
