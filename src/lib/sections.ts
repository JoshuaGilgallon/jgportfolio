export type NavItem = { id: string; label: string; href?: string };

// home sections that have content, plus the about page when it's published.
// items with an href are pages, the rest are anchors on home
export function homeSections(count: { projects: number; posts: number; links: number; about: boolean }) {
  return [
    count.about && { id: "about", label: "About", href: "/about" },
    count.projects > 0 && { id: "projects", label: "Projects", href: "/projects" },
    count.posts > 0 && { id: "writing", label: "Writing" },
    count.links > 0 && { id: "contact", label: "Contact" },
  ].filter(Boolean) as NavItem[];
}
