"use client";

import Link from "next/link";
import { HapticTap } from "@/components/haptic-tap";
import type { TrashItem } from "@/lib/admin/config";
import { useRestore } from "./use-restore";
import s from "./admin.module.css";

// on the list an entry was just deleted from. item is null once it's out of the trash
export function UndoBar({ item }: { item: TrashItem | null }) {
  const { result, restoring, restore } = useRestore();
  const text = item ? (result?.error ?? `“${item.title}” is in the trash.`) : (result?.done ?? result?.error);
  if (!text) return null;

  return (
    <div className={`${s.undo} sq`}>
      <span role="status">{text}</span>
      {item && (
        <>
          <Link href="/admin/trash" className={s.quietButton}>
            Open trash
          </Link>
          <button type="button" className={`${s.primary} ${s.small}`} disabled={restoring} onClick={() => restore(item)}>
            {restoring ? "Restoring…" : "Undo"}
            <HapticTap />
          </button>
        </>
      )}
    </div>
  );
}
