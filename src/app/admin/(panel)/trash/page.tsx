import type { Metadata } from "next";
import { TrashView } from "@/components/admin/trash-view";
import { listTrash } from "@/lib/admin/trash";
import { requireAdmin } from "@/lib/session";

// fine to block, it's private
export const instant = false;

export const metadata: Metadata = { title: "Trash" };

export default async function TrashPage() {
  await requireAdmin();
  return <TrashView items={await listTrash()} />;
}
