import type { ArticleHeading } from "@/lib/markdown/headings";
import { ContentsRail } from "./contents-rail";
import s from "./contents.module.css";
import { ChevronRight } from "./icons";

// an article's headings. beside the body where there's room, otherwise folded above it.
// contents.module.css shows one or the other
export function Contents({ headings }: { headings: ArticleHeading[] }) {
  return (
    <>
      <details className={`${s.fold} sq`}>
        <summary>
          <ChevronRight />
          <span>Contents</span>
        </summary>
        <nav aria-label="Contents">
          <ul>
            {headings.map((h) => (
              <li key={h.id} data-level={h.level}>
                <a href={`#${h.id}`}>{h.text}</a>
              </li>
            ))}
          </ul>
        </nav>
      </details>
      <ContentsRail headings={headings} />
    </>
  );
}
