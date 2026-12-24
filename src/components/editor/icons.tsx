// one stroke weight and corner style across the editor, on the same 24 grid as components/icons.tsx

const paths = {
  undo: "M8.5 5 4.5 9l4 4M4.5 9H14a5 5 0 0 1 0 10h-3",
  redo: "m15.5 5 4 4-4 4M19.5 9H10a5 5 0 0 0 0 10h3",
  bold: "M7.5 5h5a3.4 3.4 0 0 1 0 6.8h-5zM7.5 11.8h6a3.6 3.6 0 0 1 0 7.2h-6z",
  italic: "M10.5 5H17M7 19h6.5M14 5l-4 14",
  strike: "M5 12h14M16.5 8c-.4-1.9-2-3-4.4-3C9.6 5 8 6.2 8 8.2c0 .8.3 1.5.9 2M7.5 16c.5 1.9 2.2 3 4.6 3 2.6 0 4.4-1.2 4.4-3.3 0-.5-.1-1-.3-1.4",
  code: "m8.5 7-5 5 5 5M15.5 7l5 5-5 5",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  slab: "M7 8h10a3 3 0 0 1 3 3v2a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-2a3 3 0 0 1 3-3zM8.5 12h7",
  bullets: "M9.5 6.5H20M9.5 12H20M9.5 17.5H20M5 6.5h.01M5 12h.01M5 17.5h.01",
  numbers: "M10.5 6.5H20M10.5 12H20M10.5 17.5H20M4.5 5l1.5-.8V9M4.3 14.8c.3-.7.8-1 1.5-1 .9 0 1.5.5 1.5 1.3 0 1.2-2.9 2-2.9 3.9h3",
  checks: "m4 7 1.5 1.5L8.5 5.5M4 16l1.5 1.5 3-3M12 7h8M12 16h8",
  quote: "M5 5.5v13M10 8h9.5M10 12h9.5M10 16h6",
  heading: "M6 5v14M18 5v14M6 12h12",
  subheading: "M5 6v12M13 6v12M5 12h8M17 11.8c.3-.9 1-1.3 1.8-1.3 1 0 1.7.6 1.7 1.5 0 1.4-3.5 2.7-3.5 5.5h3.5",
  text: "M6 7V5.5h12V7M12 5.5v13M9.5 18.5h5",
  image: "M6.5 4.5h11a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2zM9 10.3a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6M5 17.5l4.5-4 3 2.5 3-3 4 3.5",
  gallery: "M5.5 5h5v6.5h-5zM13.5 5h5v3.5h-5zM5.5 14.5h5V19h-5zM13.5 11.5h5V19h-5z",
  callout: "M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16M12 11.5v4.5M12 8.3h.01",
  toggle: "m5 7.5 3 3 3-3M14 9h5.5M5 16h14.5",
  codeblock: "M6.5 4.5h11a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2zM10 9.5 7.5 12l2.5 2.5M14 9.5l2.5 2.5-2.5 2.5",
  table: "M6.5 5h11a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM4.5 10h15M4.5 14.5h15M12 10v9",
  button: "M7.5 7.5h9a4.5 4.5 0 0 1 0 9h-9a4.5 4.5 0 0 1 0-9zM9.5 12h5M12.5 10l2 2-2 2",
  divider: "M4 12h16M8 6.5h8M8 17.5h8",
  footnote: "M5 7h7M8.5 7v11M16 5.5l1.5-1V10M4.5 18h8",
  find: "M10.5 17a6.5 6.5 0 1 0 0-13 6.5 6.5 0 0 0 0 13M15.5 15.5 20 20",
  focus: "M4.5 9V6.5a2 2 0 0 1 2-2H9M15 4.5h2.5a2 2 0 0 1 2 2V9M19.5 15v2.5a2 2 0 0 1-2 2H15M9 19.5H6.5a2 2 0 0 1-2-2V15M9 12h6",
  keyboard: "M5.5 6.5h13a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM7.5 10h.01M10.5 10h.01M13.5 10h.01M16.5 10h.01M8.5 14h7",
  plus: "M12 5.5v13M5.5 12h13",
  close: "M6.5 6.5l11 11M17.5 6.5l-11 11",
  up: "m6 14.5 6-6 6 6",
  down: "m6 9.5 6 6 6-6",
  duplicate: "M10.5 8.5H17a2.5 2.5 0 0 1 2.5 2.5v6a2.5 2.5 0 0 1-2.5 2.5h-6A2.5 2.5 0 0 1 8.5 17v-6.5a2 2 0 0 1 2-2M15.5 8.5v-1A2.5 2.5 0 0 0 13 5H7a2.5 2.5 0 0 0-2.5 2.5V13A2.5 2.5 0 0 0 7 15.5h1.5",
  trash: "M5 7.5h14M9.5 7.5V5.5a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2M7 7.5l.7 10.2a2 2 0 0 0 2 1.8h4.6a2 2 0 0 0 2-1.8L17 7.5",
  upload: "M12 15.5V5M7.5 9 12 4.5 16.5 9M5 15.5V17a2.5 2.5 0 0 0 2.5 2.5h9A2.5 2.5 0 0 0 19 17v-1.5",
  left: "M5 6.5h14M5 12h8M5 17.5h11",
  center: "M5 6.5h14M8 12h8M6.5 17.5h11",
  right: "M5 6.5h14M11 12h8M8 17.5h11",
  page: "M8 4.5h5.5L18 9v8.5a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2M13 4.5V9.5h5",
} as const;

export type IconName = keyof typeof paths | "grip";

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  if (name === "grip") {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
        {[6.5, 12, 17.5].flatMap((y) => [9, 15].map((x) => <circle key={`${x}${y}`} cx={x} cy={y} r="1.5" />))}
      </svg>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={paths[name]} />
    </svg>
  );
}
