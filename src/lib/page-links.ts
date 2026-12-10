import { defaultUrlTransform } from "react-markdown";

// markdown links to pages on this site: [word](page:/projects/slab).
// they render as a chip that expands to the page's title (components/page-link.tsx).
// they open a new tab, unless flagged to stay in this one: [word](page:/projects/slab?same-tab)

const PREFIX = "page:";

// the site path a page link points at, or null for any other link
export function pagePath(href: string | undefined): string | null {
  if (!href?.startsWith(PREFIX)) return null;
  const path = href.slice(PREFIX.length).trim().replace(/[?#].*$/, "").replace(/\/+$/, "");
  if (!/^\/?[a-z0-9/-]*$/i.test(path)) return null;
  return path.startsWith("/") ? path || "/" : `/${path}`;
}

// true for a page link flagged to open in the same tab
export function sameTab(href: string | undefined) {
  const query = href?.match(/\?([^#]*)/)?.[1] ?? "";
  return query.split("&").some((flag) => flag.trim() === "same-tab");
}

// react-markdown drops unknown protocols, so let page: through
export function urlTransform(url: string) {
  return url.startsWith(PREFIX) ? url : defaultUrlTransform(url);
}

// every page path in a markdown body
export function pagePaths(markdown: string) {
  const paths = new Set<string>();
  for (const match of markdown.matchAll(/\]\(\s*(page:[^)\s]*)/g)) {
    const path = pagePath(match[1]);
    if (path) paths.add(path);
  }
  return [...paths];
}
