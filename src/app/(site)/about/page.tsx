import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Markdown } from "@/components/markdown";
import { TextLink } from "@/components/text-link";
import { getPage } from "@/lib/content";
import type { PageLanguage } from "@/lib/db/schema";
import a from "../article.module.css";
import s from "./about.module.css";

// edited in admin under pages
const SLUG = "about";

function languagesOf(json: string): PageLanguage[] {
  try {
    const rows = JSON.parse(json);
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const page = await getPage(SLUG);
  if (!page) return {};
  return { title: page.title, description: page.summary || undefined, alternates: { canonical: "/about" } };
}

export default async function AboutPage() {
  const page = await getPage(SLUG);
  if (!page) notFound();

  const languages = languagesOf(page.languages);
  const main = languages.filter((l) => l.main);
  const other = languages.filter((l) => !l.main);

  return (
    <>
      <header className={a.header}>
        <span className={a.back}>
          <TextLink href="/" back>
            Home
          </TextLink>
        </span>
        <h1 className={a.title}>{page.title}</h1>
        {page.summary && <p className={a.summary}>{page.summary}</p>}
      </header>

      {languages.length > 0 && (
        <section className={s.languages} aria-label="Languages">
          {[main, other].map(
            (group, i) =>
              group.length > 0 && (
                <ul key={i} className={i === 0 ? s.main : s.other}>
                  {group.map((language) => (
                    <li key={language.name}>
                      {/* any https host, so a plain img rather than next/image */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={language.logoUrl} alt={language.name} title={language.name} decoding="async" />
                    </li>
                  ))}
                </ul>
              ),
          )}
        </section>
      )}

      {page.body.trim() && (
        <div className={a.body}>
          <Markdown>{page.body}</Markdown>
        </div>
      )}
    </>
  );
}
