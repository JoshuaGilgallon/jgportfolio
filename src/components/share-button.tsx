"use client";

import { useEffect, useRef, useState } from "react";
import { HapticTap } from "./haptic-tap";
import { Check, Share } from "./icons";

// the phone's own share sheet, or copies the link where there's a mouse
export function ShareButton({ url, title, className }: { url: string; title: string; className?: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  async function share() {
    if (navigator.share && matchMedia("(pointer: coarse)").matches) {
      try {
        return await navigator.share({ title, url });
      } catch (error) {
        // closed the sheet
        if ((error as Error).name === "AbortError") return;
      }
    }
    clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(url);
      setState("copied");
      timer.current = setTimeout(() => setState("idle"), 1600);
    } catch {
      // no clipboard access, show the link instead
      setState("failed");
    }
  }

  return (
    <button type="button" onClick={share} className={className}>
      <span aria-live="polite">
        {state === "copied" ? "Link copied" : state === "failed" ? url.replace(/^https?:\/\//, "") : "Share"}
      </span>
      {state === "copied" ? <Check /> : <Share />}
      <HapticTap />
    </button>
  );
}
