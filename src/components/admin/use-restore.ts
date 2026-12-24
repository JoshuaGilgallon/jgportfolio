import { useEffect, useState, useTransition } from "react";
import type { RestoreResult, TrashItem } from "@/lib/admin/config";
import { restoreEntry } from "@/lib/admin/trash-actions";

export function useRestore() {
  const [result, setResult] = useState<RestoreResult | null>(null);
  const [restoring, start] = useTransition();

  // next keeps a page's state after leaving it, old news by the time it's opened again
  useEffect(() => () => setResult(null), []);

  const restore = ({ type, id }: TrashItem) =>
    start(async () => {
      const next = await restoreEntry(type, id).catch((error) => {
        // signed out, next moves to the sign in page by throwing
        if (isRedirect(error)) throw error;
        return { error: "Couldn’t restore it, you may be offline. Try again." };
      });
      start(() => setResult(next));
    });

  return { result, restoring, restore };
}

export const isRedirect = (error: unknown) =>
  String((error as { digest?: unknown } | null)?.digest).startsWith("NEXT_REDIRECT");
