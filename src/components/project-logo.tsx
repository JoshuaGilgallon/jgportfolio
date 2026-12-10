import s from "./project-logo.module.css";

// the project's logo from its admin link, in a squircle.
// on a card it's grey at rest and the card's hover fades the colour in (project-card.module.css),
// the open project shows it in colour
export function ProjectLogo({ src, colour = false }: { src: string; colour?: boolean }) {
  return (
    <span className={`${s.logo} sq`} data-logo data-colour={colour || undefined} aria-hidden>
      {/* any https host, so a plain img rather than next/image */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        width={44}
        height={44}
        loading={colour ? "eager" : "lazy"}
        decoding="async"
        draggable={false}
      />
    </span>
  );
}
