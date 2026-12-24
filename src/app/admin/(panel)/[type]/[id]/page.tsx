import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EntryForm } from "@/components/admin/entry-form";
import { Studio } from "@/components/editor/studio";
import { deleteEntry, saveEntry } from "@/lib/admin/actions";
import { contentTypes, isContentType, isWritten } from "@/lib/admin/config";
import { getEntry, linkTargets, toFormValues } from "@/lib/admin/store";
import { requireAdmin } from "@/lib/session";
import { isShared, shareLink } from "@/lib/short-links";

// fine to block, it's private
export const instant = false;

export async function generateMetadata({ params }: PageProps<"/admin/[type]/[id]">): Promise<Metadata> {
  const { type } = await params;
  return { title: isContentType(type) ? `Edit ${contentTypes[type].singular}` : "Not found" };
}

export default async function EditEntryPage({ params }: PageProps<"/admin/[type]/[id]">) {
  await requireAdmin();
  const { type, id: rawId } = await params;
  const id = Number(rawId);
  if (!isContentType(type) || !Number.isInteger(id) || id < 1) notFound();

  const entry = await getEntry(type, id);
  if (!entry) notFound();

  const values = toFormValues(entry);
  const publicHref =
    type === "posts" && entry.published
      ? `/writing/${values.slug}`
      : type === "projects" && entry.published
        ? `/projects/${values.slug}`
        : type === "pages" && entry.published
          ? `/${values.slug}`
          : undefined;
  const config = contentTypes[type];
  const fixed = "fixed" in config && config.fixed;

  const form = {
    values,
    action: saveEntry.bind(null, type, id),
    onDelete: fixed ? undefined : deleteEntry.bind(null, type, id),
    publicHref,
    shareLink: isShared(type) ? await shareLink(type, id) : undefined,
  };

  return isWritten(type) ? (
    <Studio key={`${type}-${id}`} type={type} id={id} targets={await linkTargets()} {...form} />
  ) : (
    <EntryForm key={`${type}-${id}`} type={type} isNew={false} {...form} />
  );
}
