import { cacheLife, cacheTag } from "next/cache";
import { cardImage, cardResponse } from "@/lib/card-image";
import { getPost, tags } from "@/lib/content";
import { formatLongDate } from "@/lib/format";

async function postCard(slug: string) {
  "use cache";
  cacheLife("content");
  cacheTag(tags.posts);
  const post = await getPost(slug);
  if (!post) return null;
  const { title, summary, date } = post;
  return cardImage({ title, summary, detail: formatLongDate(date) });
}

export async function GET(_request: Request, { params }: RouteContext<"/writing/[slug]/card.png">) {
  return cardResponse(await postCard((await params).slug));
}
