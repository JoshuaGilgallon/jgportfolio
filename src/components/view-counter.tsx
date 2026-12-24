"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { ownViews } from "@/lib/own-views";

// a page counts once per visit. closing a project goes back to the page under it,
// which isn't another view of that page
const seen = new Set<string>();

// how this visit started, empty if it was from another page here
function arrival() {
  const params = new URLSearchParams(location.search);
  const tag = params.get("utm_source") || params.get("ref");
  if (tag) return tag;
  if (!document.referrer) return "direct";
  const from = new URL(document.referrer);
  return from.host === location.host ? "" : from.hostname;
}

// tells /api/seen about each page. no cookies or ids, only the path and where they came from
export function ViewCounter() {
  const pathname = usePathname();

  useEffect(() => {
    if (seen.has(pathname)) return;
    const first = seen.size === 0;
    seen.add(pathname);
    if (ownViews() === "off") return;
    if (first) {
      // reloading, or coming back from another site, was already counted
      const [load] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
      if (load?.type === "reload" || load?.type === "back_forward") return;
    }
    const send = () => navigator.sendBeacon("/api/seen", JSON.stringify({ path: pathname, source: first ? arrival() : "" }));
    // chrome can load a page before it's opened, wait until it is
    if ((document as { prerendering?: boolean }).prerendering) {
      document.addEventListener("prerenderingchange", send, { once: true });
    } else send();
  }, [pathname]);

  return null;
}
