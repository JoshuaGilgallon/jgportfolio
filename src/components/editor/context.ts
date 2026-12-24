"use client";

import { createContext, useContext } from "react";
import type { LinkTarget } from "@/lib/admin/config";

// what the blocks and menus need from the studio around them (studio.tsx)
export type StudioTools = {
  targets: LinkTarget[];
  // opens the uploaded images, and hands back the link of the one picked
  openMedia: (onPick: (src: string) => void) => void;
  // opens the box for a link or a slab at the selection
  openLink: (kind: "link" | "slab") => void;
};

export const StudioContext = createContext<StudioTools>({ targets: [], openMedia: () => {}, openLink: () => {} });
export const useStudio = () => useContext(StudioContext);
