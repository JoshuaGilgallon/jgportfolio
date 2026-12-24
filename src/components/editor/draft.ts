import { useCallback, useSyncExternalStore } from "react";
import type { EntryValues } from "@/lib/admin/config";

// unsaved writing, kept in this browser until it's saved. what's found when the page opens is
// offered back, what's written after that isn't

export type Draft = { at: number; values: EntryValues };

export const draftKey = (type: string, id?: number) => `draft:${type}:${id ?? "new"}`;

const found = new Map<string, Draft | null>();

function read(key: string): Draft | null {
  try {
    const draft = JSON.parse(localStorage.getItem(key) ?? "null") as Draft | null;
    return draft && typeof draft.at === "number" && draft.values ? draft : null;
  } catch {
    return null;
  }
}

export function useFoundDraft(key: string) {
  const subscribe = useCallback(() => () => void found.delete(key), [key]);
  return useSyncExternalStore(
    subscribe,
    () => {
      if (!found.has(key)) found.set(key, read(key));
      return found.get(key)!;
    },
    () => null,
  );
}

// false when the browser won't keep it, full or in a private window
export function writeDraft(key: string, values: EntryValues) {
  try {
    localStorage.setItem(key, JSON.stringify({ at: Date.now(), values } satisfies Draft));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(key: string) {
  try {
    localStorage.removeItem(key);
  } catch {}
}

// creating an entry moves to its own page, so that page clears the draft it came from
const CREATED = "draft-created";

export const markCreated = (key: string) => sessionStorage.setItem(CREATED, key);

export function clearCreated() {
  const key = sessionStorage.getItem(CREATED);
  if (!key) return;
  clearDraft(key);
  sessionStorage.removeItem(CREATED);
}
