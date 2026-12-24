import type { Cover } from "@/lib/cover";
import s from "./project-cover.module.css";

// the image behind an open project's header, darkened towards the text
export function ProjectCover({ cover }: { cover: Cover }) {
  return (
    <span className={s.cover} aria-hidden>
      {/* uploaded images are already shrunk, so a plain img rather than next/image */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={cover.url} alt="" style={{ objectPosition: `${cover.x}% ${cover.y}%` }} decoding="async" draggable={false} />
    </span>
  );
}
