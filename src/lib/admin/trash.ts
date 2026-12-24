import "server-only";
import { and, desc, eq, getTableColumns } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { timeAgo } from "@/lib/format";
import { isContentType, type ContentType, type TrashItem } from "./config";
import { ofEntry, tables } from "./store";

// no auth checks here, callers must do it

const { trash, revisions } = schema;

const inTrash = (type: ContentType, entryId: number) => and(eq(trash.type, type), eq(trash.entryId, entryId));

type Row = typeof trash.$inferSelect;

const toItem = ({ type, entryId, title, deletedAt, data }: Row): TrashItem | null =>
  isContentType(type)
    ? { type, id: entryId, title, published: data.published === true, deleted: timeAgo(deletedAt) }
    : null;

export async function listTrash() {
  const rows = await db.select().from(trash).orderBy(desc(trash.deletedAt), desc(trash.id));
  return rows.map(toItem).filter((item) => item !== null);
}

export async function getTrashed(type: ContentType, id: number) {
  const [row] = await db.select().from(trash).where(inTrash(type, id)).limit(1);
  return row ? toItem(row) : null;
}

export async function moveToTrash(type: ContentType, id: number) {
  const table = tables[type];
  await db.transaction(async (tx) => {
    const [row] = await tx.select().from(table).where(eq(table.id, id)).limit(1);
    // already gone, from another tab
    if (!row) return;
    const title = "title" in row ? row.title : row.label;
    await tx.insert(trash).values({ type, entryId: id, title, data: row });
    await tx.delete(table).where(eq(table.id, id));
  });
}

// json has no dates. a column dropped since is left out, one added since gets its default
function toRow(type: ContentType, data: Record<string, unknown>) {
  const row: Record<string, unknown> = {};
  for (const [key, column] of Object.entries(getTableColumns(tables[type]))) {
    if (!(key in data)) continue;
    row[key] = column.dataType === "date" && data[key] !== null ? new Date(String(data[key])) : data[key];
  }
  return row;
}

// puts an entry back under its old id, so its history and place in the list come back too.
// if its slug was taken meanwhile it gets the next free one. null if it isn't in the trash
export async function restoreFromTrash(type: ContentType, id: number) {
  const table = tables[type];
  return db.transaction(async (tx) => {
    const [trashed] = await tx.select().from(trash).where(inTrash(type, id)).limit(1);
    if (!trashed) return null;
    const row = toRow(type, trashed.data);

    let renamed: string | null = null;
    if ("slug" in table && typeof row.slug === "string") {
      const taken = async (slug: string) =>
        (await tx.select({ id: table.id }).from(table).where(eq(table.slug, slug)).limit(1)).length > 0;
      const base = row.slug.slice(0, 74).replace(/-+$/, "");
      for (let n = 2; await taken(row.slug as string); n++) row.slug = renamed = `${base}-${n}`;
    }

    await tx.insert(table).values(row as typeof table.$inferInsert);
    await tx.delete(trash).where(eq(trash.id, trashed.id));
    return { title: trashed.title, slug: renamed };
  });
}

// for good, history included
export async function deleteFromTrash(type: ContentType, id: number) {
  await db.transaction(async (tx) => {
    const gone = await tx.delete(trash).where(inTrash(type, id)).returning({ id: trash.id });
    // restored from another tab, its history is in use again
    if (gone.length) await tx.delete(revisions).where(ofEntry(type, id));
  });
}

export async function deleteAllTrash() {
  await db.transaction(async (tx) => {
    const gone = await tx.delete(trash).returning({ type: trash.type, entryId: trash.entryId });
    for (const { type, entryId } of gone) {
      await tx.delete(revisions).where(and(eq(revisions.type, type), eq(revisions.entryId, entryId)));
    }
  });
}
