"use client";

import { useEffect, useRef, useState } from "react";
import { HapticTap } from "./haptic-tap";
import { Check, Copy } from "./icons";

// copies text and is true for a moment after
export function useCopy() {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopied(false), 1600);
    } catch {
      // no clipboard access, the text can still be selected
    }
  }

  return [copied, copy] as const;
}

export function CopyButton({
  value,
  shown = value,
  className,
  valueClassName,
  iconClassName,
  children,
}: {
  value: string;
  // what it reads as, when that isn't the value itself
  shown?: string;
  className?: string;
  valueClassName?: string;
  iconClassName?: string;
  children: React.ReactNode;
}) {
  const [copied, copy] = useCopy();

  return (
    <button type="button" onClick={() => copy(value)} className={className}>
      {children}
      <span className={valueClassName} aria-live="polite">
        {copied ? "Copied" : shown}
      </span>
      {copied ? <Check className={iconClassName} /> : <Copy className={iconClassName} />}
      <HapticTap />
    </button>
  );
}
