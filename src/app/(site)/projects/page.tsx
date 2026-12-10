import type { Metadata } from "next";
import { ProjectCard, ProjectGrid } from "@/components/project-card";
import { TextLink } from "@/components/text-link";
import { getProjects } from "@/lib/content";
import a from "../article.module.css";
import s from "./projects.module.css";

export const metadata: Metadata = {
  title: "Projects",
  description: "Everything I’ve built, by year.",
  alternates: { canonical: "/projects" },
};

const OTHER = "Other";

export default async function ProjectsPage() {
  const projects = await getProjects();

  // by year, newest first. admin order within a year, undated last
  const years = new Map<string, typeof projects>();
  for (const project of projects) {
    const year = /^\d{4}$/.test(project.year.trim()) ? project.year.trim() : OTHER;
    years.set(year, [...(years.get(year) ?? []), project]);
  }
  const groups = [...years].sort(([x], [y]) => (x === OTHER ? 1 : y === OTHER ? -1 : Number(y) - Number(x)));

  return (
    <>
      <header className={a.header}>
        <span className={a.back}>
          <TextLink href="/" back>
            Home
          </TextLink>
        </span>
        <h1 className={a.title}>Projects</h1>
      </header>

      {groups.length === 0 ? (
        <p className={s.empty}>Nothing here yet.</p>
      ) : (
        groups.map(([year, items]) => (
          <section key={year} className={s.year} aria-labelledby={`y${year}`}>
            <h2 id={`y${year}`} className={s.yearTitle}>
              {year}
            </h2>
            <ProjectGrid>
              {items.map((project) => (
                <ProjectCard key={project.id} project={project} />
              ))}
            </ProjectGrid>
          </section>
        ))
      )}
    </>
  );
}
