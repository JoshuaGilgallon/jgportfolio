import { cacheLife, cacheTag } from "next/cache";
import { cardImage, cardResponse } from "@/lib/card-image";
import { getProject, tags } from "@/lib/content";
import { splitTags } from "@/lib/format";

async function projectCard(slug: string) {
  "use cache";
  cacheLife("content");
  cacheTag(tags.projects);
  const project = await getProject(slug);
  if (!project) return null;
  const { title, summary, logoUrl } = project;
  return cardImage({ title, summary, logoUrl, detail: splitTags(project.tags).slice(0, 3).join(" · ") });
}

export async function GET(_request: Request, { params }: RouteContext<"/projects/[slug]/card.png">) {
  return cardResponse(await projectCard((await params).slug));
}
