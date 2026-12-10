import type { MetadataRoute } from "next";
import { getPage, getPosts, getProjects } from "@/lib/content";
import { site } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, projects, about] = await Promise.all([getPosts(), getProjects(), getPage("about")]);
  return [
    { url: site.url, priority: 1 },
    ...(about ? [{ url: `${site.url}/about`, lastModified: about.updatedAt }] : []),
    ...(projects.length ? [{ url: `${site.url}/projects` }] : []),
    ...(posts.length ? [{ url: `${site.url}/writing`, lastModified: posts[0].updatedAt }] : []),
    ...posts.map((p) => ({ url: `${site.url}/writing/${p.slug}`, lastModified: p.updatedAt })),
    ...projects.map((p) => ({ url: `${site.url}/projects/${p.slug}`, lastModified: p.updatedAt })),
  ];
}
