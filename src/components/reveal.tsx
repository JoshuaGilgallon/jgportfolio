import { Children, cloneElement, isValidElement, type CSSProperties, type ReactElement, type ReactNode } from "react";
import s from "./reveal.module.css";

export type RevealTier = "title" | "lead" | "body";

// key words start a touch late, less than a step so reading order holds
const HOLD = 0.6;

// marks words to land with more weight, renders nothing itself
export function Key({ children }: { children: ReactNode }) {
  return children;
}

// reveals what it holds as one word, for something with a box of its own like a page link,
// so the box blurs in with its text rather than sitting there first
export function Unit({ children }: { children: ReactNode }) {
  return children;
}

type Props = {
  children: ReactNode;
  tier: RevealTier;
  // ms before the first word
  at: number;
  // ms between words
  step: number;
};

// splits text into words that blur into focus one after another.
// css only, so it plays from the first paint, spaces stay real text
export function Reveal({ children, tier, at, step }: Props) {
  let i = 0;
  let last = at;

  const word = (text: ReactNode, key: boolean, n: number) => {
    // stray punctuation, like a full stop after an <em>, rides with the word before
    const punctuation = typeof text === "string" && /^\p{P}+$/u.test(text);
    const delay = punctuation ? last : (last = at + step * (i++ + (key ? HOLD : 0)));
    return (
      <span
        key={n}
        className={s.word}
        data-reveal={tier}
        data-key={key ? "" : undefined}
        style={{ "--d": `${Math.round(delay)}ms` } as CSSProperties}
      >
        {text}
      </span>
    );
  };

  const walk = (node: ReactNode, key: boolean): ReactNode =>
    Children.map(node, (child) => {
      if (typeof child === "string") {
        return child.split(/(\s+)/).map((part, n) => (part.trim() ? word(part, key, n) : part));
      }
      if (!isValidElement<{ children?: ReactNode }>(child)) return child;
      if (child.type === Key) return walk(child.props.children, true);
      if (child.type === Unit) return word(child.props.children, key, 0);
      const marks = child.type === "em" || child.type === "strong";
      return cloneElement(child as ReactElement<{ children?: ReactNode }>, undefined, walk(child.props.children, key || marks));
    });

  return walk(children, false);
}
