import s from "./project-logo.module.css";

// the project's logo from its admin link, in a squircle.
// grey at rest, the card's hover fades the colour in (project-card.module.css)
export function ProjectLogo({ src }: { src: string }) {
  return (
    <span className={`${s.logo} sq`} data-logo aria-hidden>
      {/* any https host, so a plain img rather than next/image */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="" width={44} height={44} loading="lazy" decoding="async" draggable={false} />
    </span>
  );
}
