"use client";

import { useRef, useState } from "react";
import type { Field } from "@/lib/admin/config";
import { parseCover, writeCover, type Cover } from "@/lib/cover";
import { useStudio } from "@/components/editor/context";
import { uploadAlone } from "@/components/editor/upload";
import { HapticTap } from "@/components/haptic-tap";
import s from "./admin.module.css";
import c from "./cover-field.module.css";

const STEP = 5;
const clamp = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

// a switch, an image and the point of it to keep in view, sent as one json field.
// the other inputs have no name so only the json is posted
export function CoverField({
  field,
  defaultValue,
  error,
  onEdit,
}: {
  field: Field;
  defaultValue: string;
  error?: string;
  onEdit: () => void;
}) {
  const id = `f-${field.name}`;
  const { openMedia } = useStudio();
  const [cover, setCover] = useState(() => parseCover(defaultValue));
  const [uploading, setUploading] = useState(false);
  const [problem, setProblem] = useState("");
  const [over, setOver] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const frame = useRef<HTMLDivElement>(null);

  const patch = (change: Partial<Cover>) => {
    setCover((now) => ({ ...now, ...change }));
    onEdit();
  };
  const show = (url: string) => {
    setProblem("");
    patch({ url, x: 50, y: 50 });
  };

  const upload = async (picked?: File) => {
    if (!picked || uploading) return;
    setUploading(true);
    setProblem("");
    try {
      show(await uploadAlone(picked));
    } catch (e) {
      setProblem(e instanceof Error ? e.message : "Couldn’t upload. Try again.");
    } finally {
      setUploading(false);
    }
  };

  const aim = (e: React.PointerEvent) => {
    const box = frame.current!.getBoundingClientRect();
    patch({ x: clamp(((e.clientX - box.left) / box.width) * 100), y: clamp(((e.clientY - box.top) / box.height) * 100) });
  };
  const nudge = (e: React.KeyboardEvent) => {
    const by = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] }[e.key];
    if (!by) return;
    e.preventDefault();
    patch({ x: clamp(cover.x + by[0]), y: clamp(cover.y + by[1]) });
  };

  const message = problem || error;

  return (
    <div className={`${s.field} ${c.wrap} sq`}>
      <input type="hidden" name={field.name} value={writeCover(cover)} />
      <div className={c.head}>
        <span className={s.toggleText}>
          <label htmlFor={id} className={s.toggleLabel}>
            {field.label}
          </label>
          <span id={`${id}-hint`} className={s.hint}>
            {field.hint}
          </span>
        </span>
        <input
          id={id}
          type="checkbox"
          role="switch"
          className={s.switch}
          aria-describedby={`${id}-hint`}
          checked={cover.on}
          onChange={(e) => patch({ on: e.target.checked })}
        />
      </div>

      {cover.on && (
        <div
          className={`${c.body} sq`}
          data-over={over || undefined}
          onDragOver={(e) => {
            if (!e.dataTransfer.types.includes("Files")) return;
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver(false);
          }}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            upload(e.dataTransfer.files[0]);
          }}
        >
          <input
            ref={file}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              upload(e.target.files?.[0]);
              // so picking the same file again counts
              e.target.value = "";
            }}
          />
          {cover.url ? (
            <>
              <div
                ref={frame}
                className={c.frame}
                onPointerDown={(e) => {
                  if (e.button !== 0) return;
                  e.currentTarget.setPointerCapture(e.pointerId);
                  aim(e);
                }}
                onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && aim(e)}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={cover.url} alt="" draggable={false} onError={() => setProblem("This image doesn’t load.")} />
                <button
                  type="button"
                  className={c.point}
                  style={{ left: `${cover.x}%`, top: `${cover.y}%` }}
                  aria-label={`Focus point, ${cover.x}% across and ${cover.y}% down. Move it with the arrow keys.`}
                  onKeyDown={nudge}
                />
              </div>
              <p className={c.note}>Drag the point to what should stay in view when the image is cropped.</p>
            </>
          ) : (
            <p className={c.note}>Drop a wide image here, or</p>
          )}
          <div className={c.actions}>
            <button type="button" className={c.pill} disabled={uploading} onClick={() => file.current?.click()}>
              {uploading ? "Uploading…" : cover.url ? "Replace" : "Upload"}
              <HapticTap />
            </button>
            <button type="button" className={c.pill} disabled={uploading} onClick={() => openMedia(show)}>
              Choose
              <HapticTap />
            </button>
            {cover.url && (
              <button type="button" className={c.pill} disabled={uploading} onClick={() => show("")}>
                Remove
                <HapticTap />
              </button>
            )}
          </div>
        </div>
      )}
      {message && (
        <span className={s.error} role="alert">
          {message}
        </span>
      )}
    </div>
  );
}
