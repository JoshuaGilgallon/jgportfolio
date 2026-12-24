"use client";

import { HapticTap } from "@/components/haptic-tap";
import { contentTypes, type TrashItem } from "@/lib/admin/config";
import { emptyTrash, purgeEntry } from "@/lib/admin/trash-actions";
import { DeleteButton } from "./delete-buttons";
import { useRestore } from "./use-restore";
import s from "./admin.module.css";

export function TrashView({ items }: { items: TrashItem[] }) {
  const { result, restoring, restore } = useRestore();

  return (
    <main>
      <div className={s.head}>
        <h1 className={s.title}>Trash</h1>
        {items.length > 0 && <DeleteButton onDelete={emptyTrash} label="Empty trash" armedLabel="Tap again to empty" />}
      </div>

      <p className={s.trashNote} role="status">
        {result?.done ?? result?.error ?? "Nothing in here is on the site. It stays until you restore it or delete it for good."}
      </p>

      {items.length === 0 ? (
        <div className={`${s.empty} sq`}>
          <p>The trash is empty.</p>
        </div>
      ) : (
        <ul className={`${s.list} sq`}>
          {items.map((item) => {
            const { singular } = contentTypes[item.type];
            return (
              <li key={`${item.type}-${item.id}`} className={s.item}>
                <div className={s.trashText}>
                  <span className={s.rowTitle}>{item.title}</span>
                  <span className={s.trashMeta}>
                    {singular[0].toUpperCase() + singular.slice(1)}
                    {!item.published && (item.type === "links" ? ", hidden" : ", draft")} · Deleted {item.deleted}
                  </span>
                </div>
                <div className={s.trashActions}>
                  <button
                    type="button"
                    className={s.quietButton}
                    disabled={restoring}
                    aria-label={`Restore ${item.title}`}
                    onClick={() => restore(item)}
                  >
                    Restore
                    <HapticTap />
                  </button>
                  <DeleteButton
                    onDelete={() => purgeEntry(item.type, item.id)}
                    label="Delete"
                    armedLabel="Tap again"
                    subject={item.title}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
