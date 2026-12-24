import type { Editor } from "@tiptap/core";
import { useSyncExternalStore } from "react";

// images are shrunk in the browser, then stored in the site's own database (app/admin/media).
// the picture shows straight away and its link is filled in once it's up

const MAX_EDGE = 2400;
const MAX_BYTES = 4 * 1024 * 1024;
// these would lose their animation
const KEEP = ["image/gif"];

export type Upload = { preview: string; error?: string; retry?: () => void };

let uploads: ReadonlyMap<string, Upload> = new Map();
const listeners = new Set<() => void>();

function change(id: string, upload: Upload | null) {
  const next = new Map(uploads);
  if (upload) next.set(id, upload);
  else next.delete(id);
  uploads = next;
  for (const listener of listeners) listener();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

export const useUploads = () => useSyncExternalStore(subscribe, () => uploads, () => uploads);
export const uploadsPending = (map: ReadonlyMap<string, Upload>) => [...map.values()].some((u) => !u.error);

async function shrink(file: File): Promise<{ blob: Blob; width: number; height: number }> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("That file isn’t an image this browser can read.");
  });
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  if (KEEP.includes(file.type)) return { blob: file, width: bitmap.width, height: bitmap.height };
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  // redrawing also drops the photo's metadata, location included
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const encode = (type: string, quality?: number) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, quality));
  // browsers without a webp encoder hand back a png
  const blob = (await encode("image/webp", 0.86)) ?? (await encode("image/png"));
  if (!blob) throw new Error("Couldn’t read that image.");
  return { blob, width, height };
}

export async function uploadImage(file: File): Promise<string> {
  const { blob, width, height } = await shrink(file);
  if (blob.size > MAX_BYTES) throw new Error("That image is over 4 MB.");
  const response = await fetch(`/admin/media?w=${width}&h=${height}&name=${encodeURIComponent(file.name.slice(0, 120))}`, {
    method: "POST",
    headers: { "Content-Type": blob.type },
    body: blob,
  });
  // sent on to the sign in page
  if (response.redirected) throw new Error("You’ve been signed out. Sign in again in another tab, then retry.");
  const result = (await response.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!response.ok || !result.url) throw new Error(result.error ?? "Couldn’t upload. Try again.");
  return result.url;
}

let nextId = 0;

// for images outside the text. counted with the others, so saving waits for it
export async function uploadAlone(file: File): Promise<string> {
  const id = `upload-${Date.now()}-${nextId++}`;
  change(id, { preview: "" });
  try {
    return await uploadImage(file);
  } finally {
    change(id, null);
  }
}

export function insertUploads(editor: Editor, files: File[], at?: number) {
  const started = files.map((file) => ({ file, id: `upload-${Date.now()}-${nextId++}` }));
  for (const { file, id } of started) change(id, { preview: URL.createObjectURL(file) });
  const content = started.map(({ id }) => ({ type: "image", attrs: { uploadId: id } }));
  if (at === undefined) editor.chain().focus().insertContent(content).run();
  else editor.chain().focus().insertContentAt(at, content).run();
  for (const { file, id } of started) void send(editor, file, id);
}

// into an image block that's already there
export function uploadInto(editor: Editor, pos: number, file: File) {
  const id = `upload-${Date.now()}-${nextId++}`;
  change(id, { preview: URL.createObjectURL(file) });
  editor.commands.command(({ tr }) => {
    tr.setNodeAttribute(pos, "uploadId", id);
    return true;
  });
  void send(editor, file, id);
}

async function send(editor: Editor, file: File, id: string) {
  const { preview } = uploads.get(id)!;
  change(id, { preview });
  try {
    const src = await uploadImage(file);
    if (!editor.isDestroyed) finish(editor, id, src);
    change(id, null);
    URL.revokeObjectURL(preview);
  } catch (error) {
    change(id, {
      preview,
      error: error instanceof Error ? error.message : "Couldn’t upload.",
      retry: () => void send(editor, file, id),
    });
  }
}

function finish(editor: Editor, id: string, src: string) {
  const { tr, doc } = editor.state;
  doc.descendants((node, pos) => {
    if (node.type.name === "image" && node.attrs.uploadId === id) tr.setNodeMarkup(pos, null, { ...node.attrs, src, uploadId: null });
  });
  // undo should take the image away, not bring back its placeholder
  if (tr.docChanged) editor.view.dispatch(tr.setMeta("addToHistory", false));
}

export function dropUpload(id: string) {
  const upload = uploads.get(id);
  if (upload) URL.revokeObjectURL(upload.preview);
  change(id, null);
}
