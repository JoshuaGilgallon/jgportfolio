import "server-only";
import { getPage, getPost, getProject } from "./content";

// the title a page link shows, null when there's no such published page
export async function pageTitle(path: string): Promise<string | null> {
  if (path === "/") return "Home";
  if (path === "/projects") return "Projects";
  if (path === "/writing") return "Writing";
  if (path === "/about") return (await getPage("about"))?.title ?? null;
  const [, section, slug, rest] = path.split("/");
  if (!slug || rest !== undefined) return null;
  if (section === "projects") return (await getProject(slug))?.title ?? null;
  if (section === "writing") return (await getPost(slug))?.title ?? null;
  return null;
}

export async function pageTitles(paths: string[]) {
  const titles = await Promise.all(paths.map(pageTitle));
  return new Map(paths.map((path, i) => [path, titles[i]]));
}
