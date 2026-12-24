"use client";

import { useRef } from "react";
import s from "./code-block.module.css";
import { useCopy } from "./copy-button";
import { HapticTap } from "./haptic-tap";
import { Check, Copy } from "./icons";

// a code block with its copy button. the button is outside the pre, so it stays put
// while long lines scroll under it
export function CodeBlock({ children }: { children: React.ReactNode }) {
  const block = useRef<HTMLDivElement>(null);
  const [copied, copy] = useCopy();

  return (
    <div ref={block} className={s.block}>
      {children}
      <button
        type="button"
        className={s.copy}
        data-copied={copied || undefined}
        aria-label="Copy code"
        title="Copy code"
        onClick={() => copy((block.current?.querySelector("pre")?.textContent ?? "").replace(/\n$/, ""))}
      >
        <Copy />
        <Check />
        <HapticTap />
      </button>
      <span className="visually-hidden" role="status">
        {copied ? "Copied" : ""}
      </span>
    </div>
  );
}
