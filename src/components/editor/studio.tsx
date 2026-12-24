"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { contentTypes, type EntryValues, type LinkTarget, type SaveState, type WrittenType } from "@/lib/admin/config";
import { clearDraft, draftKey, useFoundDraft } from "./draft";
import s from "./editor.module.css";

// the editor only runs in the browser
const StudioForm = dynamic(() => import("./studio-form").then((m) => m.StudioForm), {
  ssr: false,
  loading: () => <div className={s.loading}>Loading the editor…</div>,
});

export type StudioProps = {
  type: WrittenType;
  // missing for a new entry
  id?: number;
  values: EntryValues;
  targets: LinkTarget[];
  action: (state: SaveState, formData: FormData) => Promise<SaveState>;
  onDelete?: () => Promise<void>;
  publicHref?: string;
  // the short link, for types that have one
  shareLink?: string;
};

const time = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

export function Studio(props: StudioProps) {
  const { type, id, values } = props;
  const key = draftKey(type, id);
  const draft = useFoundDraft(key);
  const [answer, setAnswer] = useState<"restored" | "discarded" | null>(null);

  const changed =
    draft && contentTypes[type].fields.some(({ name }) => String(draft.values[name] ?? "") !== String(values[name] ?? ""));
  const restored = answer === "restored" && draft;

  return (
    <main data-studio>
      {changed && !answer && (
        <div className={`${s.draft} sq`} role="status">
          <span>You have writing from {time.format(draft.at)} that wasn’t saved.</span>
          <button type="button" className={s.smallPrimary} onClick={() => setAnswer("restored")}>
            Restore
          </button>
          <button
            type="button"
            className={s.textButton}
            onClick={() => {
              clearDraft(key);
              setAnswer("discarded");
            }}
          >
            Discard
          </button>
        </div>
      )}
      <StudioForm
        key={restored ? "restored" : "saved"}
        {...props}
        values={restored ? { ...values, ...draft.values } : values}
        restored={!!restored}
      />
    </main>
  );
}
