"use client";

import { useRef } from "react";
import { Scrollbar } from "./scrollbar";

// the project body in the modal. the centred modal makes this its own scroller under a
// fixed header (modal.module.css); elsewhere it doesn't overflow and the bar stays hidden
export function ScrollBox({ className, children }: { className?: string; children: React.ReactNode }) {
  const scroller = useRef<HTMLDivElement>(null);

  return (
    <div className={className} data-box data-scroll-box>
      {/* focusable so the keyboard can scroll it, modal.tsx focuses it on open */}
      <div ref={scroller} data-scroller tabIndex={-1}>
        {/* steady first child, so the bar sees content streaming in */}
        <div>{children}</div>
      </div>
      <Scrollbar target={scroller} flash={1800} />
    </div>
  );
}
