"use server";

import { refresh, updateTag } from "next/cache";
import { z } from "zod";
import { backUpSoon } from "@/lib/backup";
import { requireAdmin } from "@/lib/session";
import { contentTypeKeys, contentTypes, type ContentType, type RestoreResult } from "./config";
import { deleteAllTrash, deleteFromTrash, restoreFromTrash } from "./trash";

// server actions are public, so check the session and validate every arg

const typeSchema = z.enum(contentTypeKeys as [ContentType, ...ContentType[]]);
const idSchema = z.number().int().positive();

export async function restoreEntry(rawType: ContentType, rawId: number): Promise<RestoreResult> {
  await requireAdmin();
  const type = typeSchema.parse(rawType);
  const id = idSchema.parse(rawId);
  let restored;
  try {
    restored = await restoreFromTrash(type, id);
  } catch (error) {
    console.error("[admin] restore failed", error);
    return { error: "Couldn’t restore it. Try again." };
  }
  // from another tab, so show how things are now
  if (!restored) {
    refresh();
    return { error: "It isn’t in the trash any more." };
  }
  updateTag(type);
  backUpSoon();
  const { title, slug } = restored;
  return {
    done: slug
      ? `“${title}” is back. Another ${contentTypes[type].singular} took its slug, so it’s now ${slug}.`
      : `“${title}” is back.`,
  };
}

export async function purgeEntry(rawType: ContentType, rawId: number) {
  await requireAdmin();
  await deleteFromTrash(typeSchema.parse(rawType), idSchema.parse(rawId));
  backUpSoon();
  refresh();
}

export async function emptyTrash() {
  await requireAdmin();
  await deleteAllTrash();
  backUpSoon();
  refresh();
}
