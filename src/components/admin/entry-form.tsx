"use client";

import Link from "next/link";
import { startTransition, useActionState, useEffect, useState } from "react";
import { contentTypes, type ContentType, type EntryValues, type SaveState } from "@/lib/admin/config";
import { HapticTap } from "@/components/haptic-tap";
import { ArrowUpRight, ChevronLeft } from "@/components/icons";
import { DeleteButton, FieldControl } from "./fields";
import s from "./admin.module.css";

type Props = {
  type: ContentType;
  values: EntryValues;
  action: (state: SaveState, formData: FormData) => Promise<SaveState>;
  onDelete?: () => Promise<void>;
  publicHref?: string;
  // set pages are edited with no delete, so this can't come from onDelete
  isNew?: boolean;
};

export function EntryForm({ type, values, action, onDelete, publicHref, isNew = !onDelete }: Props) {
  const config = contentTypes[type];
  // dirty when there are edits newer than the last save
  const [version, setVersion] = useState(0);
  const [state, formAction, pending] = useActionState<SaveState & { version?: number }, FormData>(
    async (prev, data) => ({
      ...(await action(prev, data)),
      version: Number(data.get("__version")),
    }),
    {},
  );
  const bump = () => setVersion((v) => v + 1);
  const savedVersion = state.ok ? (state.version ?? 0) : 0;
  const dirty = version > savedVersion;
  const showSaved = !!state.savedAt && !dirty;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const title = isNew ? `New ${config.singular}` : String(values.title ?? values.label ?? `Edit ${config.singular}`);

  return (
    <main>
      <div className={s.editorHead}>
        <div className={s.editorNav}>
          <Link href={`/admin/${type}`} className={s.back}>
            <ChevronLeft /> {config.label}
          </Link>
          {publicHref && (
            <a href={publicHref} className={s.viewLink}>
              View on site <ArrowUpRight />
            </a>
          )}
        </div>
        <h1 className={s.title}>{title}</h1>
      </div>

      <form
        // manual submit stops react resetting the fields
        onSubmit={(e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          data.set("__version", String(version));
          startTransition(() => formAction(data));
        }}
        onChange={() => bump()}
        className={s.form}
        noValidate
      >
        <div className={s.fields}>
          {config.fields.map((field) => (
            <FieldControl
              key={field.name}
              field={field}
              defaultValue={values[field.name]}
              error={state.fieldErrors?.[field.name]}
              onEdit={bump}
            />
          ))}
        </div>

        <div className={s.saveBar}>
          <div className={`${s.page} ${s.saveInner}`}>
            {onDelete ? <DeleteButton onDelete={onDelete} label={`Delete ${config.singular}`} /> : <span />}
            <div className={s.saveRight}>
              <span className={s.status} role="status" aria-live="polite">
                {state.error ? (
                  <span className={s.statusError}>{state.error}</span>
                ) : showSaved ? (
                  <span key={state.savedAt} className={s.saved}>
                    Saved
                  </span>
                ) : dirty ? (
                  "Unsaved changes"
                ) : null}
              </span>
              <button type="submit" className={s.primary} disabled={pending}>
                {pending ? "Saving…" : isNew ? "Create" : "Save"}
                <HapticTap />
              </button>
            </div>
          </div>
        </div>
      </form>
    </main>
  );
}
