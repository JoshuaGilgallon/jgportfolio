"use client";

import { useEffect, useState } from "react";
import { deleteMedia, getMedia } from "@/lib/admin/actions";
import type { MediaItem } from "@/lib/admin/config";
import { Dialog } from "./dialog";
import { Icon } from "./icons";
import s from "./editor.module.css";

const size = (bytes: number) => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`);

// every image uploaded so far
export function MediaDialog({ onPick, onClose }: { onPick: (src: string) => void; onClose: () => void }) {
  const [items, setItems] = useState<MediaItem[] | null>(null);
  const [status, setStatus] = useState("");
  const [armed, setArmed] = useState("");

  useEffect(() => {
    let current = true;
    getMedia().then(
      (found) => current && setItems(found),
      () => current && setStatus("Couldn’t load your images. Close this and try again."),
    );
    return () => {
      current = false;
    };
  }, []);

  const remove = async (file: string) => {
    if (armed !== file) return setArmed(file);
    setArmed("");
    try {
      const { error } = await deleteMedia(file);
      setStatus(error ?? "");
      if (!error) setItems((all) => all?.filter((item) => item.file !== file) ?? null);
    } catch {
      setStatus("Couldn’t delete that. Try again.");
    }
  };

  return (
    <Dialog title="Images" onClose={onClose}>
      {status && (
        <p className={s.dialogStatus} role="alert">
          {status}
        </p>
      )}
      {!items ? (
        !status && <p className={s.quiet}>Loading…</p>
      ) : !items.length ? (
        <p className={s.quiet}>No images uploaded yet. Drop one into the text to add it.</p>
      ) : (
        <ul className={s.library}>
          {items.map(({ file, name, bytes }) => (
            <li key={file}>
              <button
                type="button"
                className={`${s.libraryImage} sq`}
                aria-label={`Use ${name || file}`}
                onClick={() => {
                  onPick(`/media/${file}`);
                  onClose();
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/media/${file}`} alt="" loading="lazy" decoding="async" />
              </button>
              <span className={s.libraryName} title={name}>
                {name || file}
              </span>
              <span className={s.libraryMeta}>
                {armed === file ? "Click again to delete" : size(bytes)}
                <button type="button" aria-label={`Delete ${name || file}`} data-armed={armed === file || undefined} onClick={() => remove(file)}>
                  <Icon name="trash" size={16} />
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}
