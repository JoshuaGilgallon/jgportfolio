import "server-only";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { addShortLink, isShortCode, sharedTables, type SharedType } from "./short-code";
import { site } from "./site";

export type { SharedType };

const { shortLinks } = schema;

export const isShared = (type: string): type is SharedType => type in sharedTables;

export const entryPath = (type: SharedType, slug: string) => `/${type === "posts" ? "writing" : "projects"}/${slug}`;

// an entry without one still works, and the next save or deploy tries again
export async function ensureShortLink(type: SharedType, entryId: number) {
  try {
    await addShortLink(db, type, entryId);
  } catch (error) {
    console.error("[short links] couldn’t add one", error);
  }
}

export async function shareLink(type: SharedType, entryId: number) {
  const [row] = await db
    .select({ code: shortLinks.code })
    .from(shortLinks)
    .where(and(eq(shortLinks.type, type), eq(shortLinks.entryId, entryId)))
    .limit(1);
  return row && `${site.url}/${row.code}`;
}

// where a short link leads right now, null if nothing published is there.
// looked up by id, so links survive a changed slug
export async function resolveShortCode(text: string) {
  const code = text.toLowerCase();
  if (!isShortCode(code)) return null;
  const [link] = await db.select().from(shortLinks).where(eq(shortLinks.code, code)).limit(1);
  if (!link) return null;
  const table = sharedTables[link.type];
  const [entry] = await db
    .select({ slug: table.slug })
    .from(table)
    .where(and(eq(table.id, link.entryId), eq(table.published, true)))
    .limit(1);
  return entry ? entryPath(link.type, entry.slug) : null;
}
