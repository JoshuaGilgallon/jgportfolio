"use client";

import { useEffect, useState } from "react";
import type { Field } from "@/lib/admin/config";
import { HapticTap } from "@/components/haptic-tap";
import { CoverField } from "./cover-field";
import { LanguagesField } from "./languages-field";
import s from "./admin.module.css";

// shared by the plain form and the writing editor

export function FieldControl({
  field,
  defaultValue,
  error,
  onEdit,
}: {
  field: Field;
  defaultValue?: string | boolean;
  error?: string;
  // for edits that don't fire a change event, like adding a row
  onEdit: () => void;
}) {
  const id = `f-${field.name}`;
  const describedBy = [field.hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") || undefined;
  const common = {
    id,
    name: field.name,
    required: field.required,
    placeholder: field.placeholder,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
  };
  const str = typeof defaultValue === "string" ? defaultValue : "";

  if (field.type === "toggle") {
    return (
      <div className={`${s.field} ${s.toggleField} sq`}>
        <span className={s.toggleText}>
          <label htmlFor={id} className={s.toggleLabel}>
            {field.label}
          </label>
          {field.hint && (
            <span id={`${id}-hint`} className={s.hint}>
              {field.hint}
            </span>
          )}
        </span>
        <input
          id={id}
          name={field.name}
          type="checkbox"
          role="switch"
          className={s.switch}
          defaultChecked={defaultValue === true}
        />
      </div>
    );
  }

  if (field.type === "cover") {
    return <CoverField field={field} defaultValue={str} error={error} onEdit={onEdit} />;
  }

  return (
    <div className={`${s.field} ${field.half ? s.half : ""}`}>
      <label htmlFor={id} className={s.label}>
        {field.label}
      </label>
      {field.type === "languages" ? (
        <LanguagesField {...common} defaultValue={str} onEdit={onEdit} />
      ) : field.type === "textarea" ? (
        <textarea {...common} defaultValue={str} rows={2} className={`${s.input} ${s.textarea} sq`} />
      ) : field.type === "select" ? (
        <select {...common} defaultValue={str} className={`${s.input} ${s.select} sq`}>
          {field.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      ) : (
        <input
          {...common}
          type={field.type === "url" ? "url" : field.type === "date" ? "date" : "text"}
          defaultValue={str}
          className={`${s.input} sq`}
          spellCheck={field.name === "slug" || field.type === "url" ? false : undefined}
          autoCapitalize={field.name === "slug" || field.type === "url" ? "none" : undefined}
        />
      )}
      {error ? (
        <span id={`${id}-error`} className={s.error}>
          {error}
        </span>
      ) : (
        field.hint && (
          <span id={`${id}-hint`} className={s.hint}>
            {field.hint}
          </span>
        )
      )}
    </div>
  );
}

export function DeleteButton({ onDelete, label }: { onDelete: () => Promise<void>; label: string }) {
  const [armed, setArmed] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  return (
    <button
      type="button"
      className={`${s.danger} ${armed ? s.dangerArmed : ""}`}
      disabled={pending}
      onClick={async () => {
        if (!armed) return setArmed(true);
        setPending(true);
        await onDelete();
      }}
    >
      {pending ? "Deleting…" : armed ? "Tap again to delete" : label}
      <HapticTap />
    </button>
  );
}
