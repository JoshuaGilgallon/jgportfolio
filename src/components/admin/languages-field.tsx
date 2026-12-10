"use client";

import { useState } from "react";
import type { PageLanguage } from "@/lib/db/schema";
import { HapticTap } from "@/components/haptic-tap";
import s from "./admin.module.css";
import l from "./languages-field.module.css";

type Row = PageLanguage & { key: number };

function parse(value: string): PageLanguage[] {
  try {
    const rows = JSON.parse(value || "[]");
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

let nextKey = 0;

// a list of logos, sent as one json field. row inputs have no name so only the json is posted
export function LanguagesField({
  id,
  name,
  defaultValue,
  onEdit,
  "aria-invalid": invalid,
  "aria-describedby": describedBy,
}: {
  id: string;
  name: string;
  defaultValue: string;
  onEdit: () => void;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const [rows, setRows] = useState<Row[]>(() => parse(defaultValue).map((r) => ({ ...r, key: nextKey++ })));

  // buttons don't fire the form's change event, so tell it about every edit
  const update = (next: Row[]) => {
    setRows(next);
    onEdit();
  };
  const patch = (i: number, change: Partial<PageLanguage>) =>
    update(rows.map((r, j) => (j === i ? { ...r, ...change } : r)));
  const move = (i: number, by: number) => {
    const next = [...rows];
    [next[i], next[i + by]] = [next[i + by], next[i]];
    update(next);
  };

  const json = JSON.stringify(rows.map(({ name, logoUrl, main }) => ({ name, logoUrl, main })));

  return (
    <div id={id} className={l.wrap} role="group" aria-label="Languages" aria-describedby={describedBy}>
      <input type="hidden" name={name} value={json} />
      {rows.length > 0 && (
        <ul className={l.rows}>
          {rows.map((row, i) => (
            <li key={row.key} className={`${l.row} sq`}>
              <span className={`${l.preview} sq`} aria-hidden>
                {/^https:\/\/\S+$/i.test(row.logoUrl) && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={row.logoUrl} alt="" />
                )}
              </span>
              <input
                aria-label="Name"
                aria-invalid={invalid && !row.name.trim() ? true : undefined}
                className={`${s.input} ${l.name} sq`}
                placeholder="Name"
                value={row.name}
                onChange={(e) => patch(i, { name: e.target.value })}
              />
              <input
                aria-label="Logo link"
                aria-invalid={invalid && !/^https:\/\/\S+$/i.test(row.logoUrl.trim()) ? true : undefined}
                type="url"
                className={`${s.input} ${l.url} sq`}
                placeholder="https://…/logo.svg"
                spellCheck={false}
                autoCapitalize="none"
                value={row.logoUrl}
                onChange={(e) => patch(i, { logoUrl: e.target.value })}
              />
              <select
                aria-label="Size"
                className={`${s.input} ${s.select} ${l.size} sq`}
                value={row.main ? "main" : "smaller"}
                onChange={(e) => patch(i, { main: e.target.value === "main" })}
              >
                <option value="main">Main</option>
                <option value="smaller">Smaller</option>
              </select>
              <div className={l.actions}>
                <button
                  type="button"
                  className={s.moveButton}
                  disabled={i === 0}
                  aria-label={`Move ${row.name || "language"} up`}
                  onClick={() => move(i, -1)}
                >
                  <Icon d="m6 15 6-6 6 6" />
                  <HapticTap />
                </button>
                <button
                  type="button"
                  className={s.moveButton}
                  disabled={i === rows.length - 1}
                  aria-label={`Move ${row.name || "language"} down`}
                  onClick={() => move(i, 1)}
                >
                  <Icon d="m6 9 6 6 6-6" />
                  <HapticTap />
                </button>
                <button
                  type="button"
                  className={s.moveButton}
                  aria-label={`Remove ${row.name || "language"}`}
                  onClick={() => update(rows.filter((_, j) => j !== i))}
                >
                  <Icon d="M6 6l12 12M18 6 6 18" />
                  <HapticTap />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        className={`${l.add} sq`}
        onClick={() => update([...rows, { name: "", logoUrl: "", main: false, key: nextKey++ }])}
      >
        Add language
        <HapticTap />
      </button>
    </div>
  );
}

function Icon({ d }: { d: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={d} />
    </svg>
  );
}
