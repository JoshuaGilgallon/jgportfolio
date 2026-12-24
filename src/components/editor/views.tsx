"use client";

import { NodeSelection } from "@tiptap/pm/state";
import { NodeViewContent, NodeViewWrapper, type ReactNodeViewProps } from "@tiptap/react";
import { useRef, useState } from "react";
import { calloutKinds, imageSizes, type CalloutKind, type ImageSize } from "@/lib/markdown/syntax";
import { ChevronRight } from "../icons";
import { CalloutIcon, calloutLabels, ProseImage } from "../prose-blocks";
import { useStudio } from "./context";
import { languageId, languages } from "./highlight";
import { Icon } from "./icons";
import { dropUpload, uploadInto, useUploads } from "./upload";
import s from "./blocks.module.css";

// how each block looks while it's being written. the shapes come from prose.module.css, the
// same as on the site, and the controls around them from blocks.module.css

// arrows and backspace stay in a block's own inputs. enter leaves them, for the line below
function fieldKeys({ editor, getPos, node }: ReactNodeViewProps) {
  return (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const pos = getPos();
    if (pos === undefined) return;
    const inside = node.isAtom ? pos + node.nodeSize + 1 : pos + 2;
    const chain = editor.chain();
    if (node.isAtom) chain.insertContentAt(inside - 1, { type: "paragraph" });
    chain.setTextSelection(inside).scrollIntoView().run();
    // now, the focus command waits a frame and the next key would land here
    editor.view.focus();
  };
}

const imageLink = (url: string) => /^(https:\/\/\S+|\/media\/\S+)$/i.test(url.trim());

export function ImageView(props: ReactNodeViewProps) {
  const { node, updateAttributes, deleteNode, selected, editor, getPos } = props;
  const { src, alt, caption, uploadId } = node.attrs as { src: string; alt: string; caption: string; uploadId: string | null };
  const size = node.attrs.size as ImageSize;
  const upload = useUploads().get(uploadId ?? "");
  const { openMedia } = useStudio();
  const file = useRef<HTMLInputElement>(null);
  const [broken, setBroken] = useState("");

  const pick = (files: FileList | null) => {
    const pos = getPos();
    if (files?.[0] && pos !== undefined) uploadInto(editor, pos, files[0]);
  };
  const input = (
    <input ref={file} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files)} />
  );

  if (!src && !upload) {
    return (
      <NodeViewWrapper className={`${s.empty} sq`} data-selected={selected || undefined}>
        {input}
        <span className={s.emptyIcon}>
          <Icon name="image" size={24} />
        </span>
        <span className={s.emptyText}>Drop an image here, or</span>
        <div className={s.emptyActions}>
          <button type="button" className={s.pill} onClick={() => file.current?.click()}>
            Upload
          </button>
          <button type="button" className={s.pill} onClick={() => openMedia((url) => updateAttributes({ src: url, uploadId: null }))}>
            Choose
          </button>
          <LinkInput label="Image link" placeholder="Paste a link" accept={imageLink} onAccept={(url) => updateAttributes({ src: url })} />
        </div>
      </NodeViewWrapper>
    );
  }

  return (
    <NodeViewWrapper as="figure" data-size={size} data-selected={selected || undefined} className={s.figure}>
      {input}
      <div className={s.media} data-drag-handle>
        <ProseImage src={upload?.preview ?? src} alt={alt} onError={() => setBroken(src)} />
        {upload && !upload.error && <span className={s.uploading}>Uploading…</span>}
        {upload?.error && (
          <div className={`${s.notice} sq`} role="alert">
            <span>{upload.error}</span>
            <button type="button" className={s.pill} onClick={upload.retry}>
              Retry
            </button>
            <button
              type="button"
              className={s.pill}
              onClick={() => {
                dropUpload(uploadId!);
                updateAttributes({ uploadId: null });
              }}
            >
              Cancel
            </button>
          </div>
        )}
        {!upload && broken === src && <div className={`${s.notice} sq`}>This image doesn’t load.</div>}
        <div className={s.bar} contentEditable={false}>
          <div className={s.segments} role="group" aria-label="Size">
            {imageSizes.map((value) => (
              <button key={value} type="button" aria-pressed={size === value} onClick={() => updateAttributes({ size: value })}>
                {value[0].toUpperCase() + value.slice(1)}
              </button>
            ))}
          </div>
          <button type="button" className={s.barButton} aria-label="Replace" title="Replace" onClick={() => file.current?.click()}>
            <Icon name="upload" size={18} />
          </button>
          <button
            type="button"
            className={s.barButton}
            aria-label="Choose another"
            title="Choose another"
            onClick={() => openMedia((url) => updateAttributes({ src: url }))}
          >
            <Icon name="gallery" size={18} />
          </button>
          <button type="button" className={s.barButton} aria-label="Remove" title="Remove" onClick={deleteNode}>
            <Icon name="trash" size={18} />
          </button>
        </div>
      </div>
      <figcaption className={s.captions} data-filled={caption || alt ? "" : undefined}>
        <input
          aria-label="Caption"
          placeholder="Add a caption"
          value={caption}
          onChange={(e) => updateAttributes({ caption: e.target.value })}
          onKeyDown={fieldKeys(props)}
        />
        <input
          aria-label="Description for screen readers"
          placeholder="Describe it for screen readers"
          className={s.alt}
          value={alt}
          onChange={(e) => updateAttributes({ alt: e.target.value })}
          onKeyDown={fieldKeys(props)}
        />
      </figcaption>
    </NodeViewWrapper>
  );
}

// takes a link on enter, on paste or on leaving, once it's a whole one
function LinkInput({
  label,
  placeholder,
  accept,
  onAccept,
}: {
  label: string;
  placeholder: string;
  accept: (url: string) => boolean;
  onAccept: (url: string) => void;
}) {
  const [value, setValue] = useState("");
  const commit = (url: string) => {
    if (!accept(url)) return false;
    setValue("");
    onAccept(url.trim());
    return true;
  };
  return (
    <input
      type="url"
      aria-label={label}
      placeholder={placeholder}
      className={s.linkInput}
      value={value}
      spellCheck={false}
      onChange={(e) => setValue(e.target.value)}
      onPaste={(e) => commit(e.clipboardData.getData("text/plain")) && e.preventDefault()}
      onBlur={() => commit(value)}
      onKeyDown={(e) => {
        if (e.key !== "Enter") return;
        e.preventDefault();
        commit(value);
      }}
    />
  );
}

type GalleryImage = { src: string; alt: string };

export function GalleryView({ node, updateAttributes, selected, editor, getPos }: ReactNodeViewProps) {
  const images = node.attrs.images as GalleryImage[];
  const { openMedia } = useStudio();
  const file = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState("");

  // reads the node again, several uploads can land one after another
  const change = (next: (images: GalleryImage[]) => GalleryImage[]) => {
    const pos = getPos();
    const current = pos === undefined ? null : editor.state.doc.nodeAt(pos);
    if (current?.type.name === "gallery") updateAttributes({ images: next(current.attrs.images) });
  };
  const add = (src: string) => change((all) => [...all, { src, alt: "" }]);
  const upload = async (files: FileList | null) => {
    const { uploadImage } = await import("./upload");
    for (const f of files ?? []) {
      setStatus("Uploading…");
      try {
        add(await uploadImage(f));
        setStatus("");
      } catch (error) {
        setStatus(error instanceof Error ? error.message : "Couldn’t upload.");
        return;
      }
    }
  };
  const move = (from: number, to: number) =>
    change((all) => {
      const next = [...all];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    });

  return (
    <NodeViewWrapper className={s.galleryBlock} data-selected={selected || undefined}>
      <input
        ref={file}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          void upload(e.target.files);
        }}
      />
      {images.length > 0 && (
        <div data-gallery={images.length}>
          {images.map((image, i) => (
            <div key={`${image.src}-${i}`} className={s.tile}>
              <ProseImage src={image.src} alt={image.alt} />
              <div className={s.tileBar}>
                <button type="button" className={s.barButton} disabled={i === 0} aria-label="Move earlier" onClick={() => move(i, i - 1)}>
                  <Icon name="undo" size={16} />
                </button>
                <button type="button" className={s.barButton} disabled={i === images.length - 1} aria-label="Move later" onClick={() => move(i, i + 1)}>
                  <Icon name="redo" size={16} />
                </button>
                <button type="button" className={s.barButton} aria-label="Remove image" onClick={() => change((all) => all.filter((_, j) => j !== i))}>
                  <Icon name="trash" size={16} />
                </button>
              </div>
              <input
                aria-label="Description for screen readers"
                placeholder="Describe it"
                className={s.tileAlt}
                value={image.alt}
                onChange={(e) => change((all) => all.map((im, j) => (j === i ? { ...im, alt: e.target.value } : im)))}
              />
            </div>
          ))}
        </div>
      )}
      <div className={images.length ? s.galleryAdd : `${s.empty} sq`}>
        {!images.length && (
          <>
            <span className={s.emptyIcon}>
              <Icon name="gallery" size={24} />
            </span>
            <span className={s.emptyText}>Add images to show side by side</span>
          </>
        )}
        <div className={s.emptyActions}>
          <button type="button" className={s.pill} onClick={() => file.current?.click()}>
            Upload
          </button>
          <button type="button" className={s.pill} onClick={() => openMedia(add)}>
            Choose
          </button>
          <LinkInput label="Image link" placeholder="Paste a link" accept={imageLink} onAccept={add} />
          {status && <span className={s.emptyText}>{status}</span>}
        </div>
      </div>
    </NodeViewWrapper>
  );
}

export function CalloutView({ node, updateAttributes }: ReactNodeViewProps) {
  const kind = node.attrs.kind as CalloutKind;
  const next = calloutKinds[(calloutKinds.indexOf(kind) + 1) % calloutKinds.length];
  return (
    <NodeViewWrapper as="aside" data-callout={kind} className={`${s.callout} sq`}>
      <button
        type="button"
        contentEditable={false}
        className={s.calloutKind}
        aria-label={`${calloutLabels[kind]}, change to ${calloutLabels[next].toLowerCase()}`}
        title={`${calloutLabels[kind]}. Click for ${calloutLabels[next].toLowerCase()}`}
        onClick={() => updateAttributes({ kind: next })}
      >
        <CalloutIcon kind={kind} />
      </button>
      <NodeViewContent className={s.calloutBody} />
    </NodeViewWrapper>
  );
}

export function ToggleView(props: ReactNodeViewProps) {
  const { node, updateAttributes } = props;
  const [open, setOpen] = useState(true);
  return (
    <NodeViewWrapper className={`${s.toggle} sq`} data-open={open || undefined}>
      <div className={s.toggleHead} contentEditable={false}>
        <button type="button" aria-label={open ? "Close" : "Open"} aria-expanded={open} onClick={() => setOpen(!open)}>
          <ChevronRight />
        </button>
        <input
          aria-label="Toggle title"
          placeholder="Title"
          value={node.attrs.summary}
          onChange={(e) => updateAttributes({ summary: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Enter") setOpen(true);
            fieldKeys(props)(e);
          }}
        />
      </div>
      <NodeViewContent className={s.toggleBody} />
    </NodeViewWrapper>
  );
}

export function ButtonView(props: ReactNodeViewProps) {
  const { node, updateAttributes, selected } = props;
  const { label, href } = node.attrs as { label: string; href: string };
  const { targets } = useStudio();
  const valid = /^(https?:\/\/|mailto:|\/)\S*$/i.test(href);
  return (
    <NodeViewWrapper className={s.button} data-selected={selected || undefined}>
      <span className={s.buttonShape} data-drag-handle>
        <span aria-hidden>{label || "Button"}</span>
        <input
          aria-label="Button label"
          placeholder="Button"
          value={label}
          onChange={(e) => updateAttributes({ label: e.target.value })}
          onKeyDown={fieldKeys(props)}
        />
      </span>
      <input
        aria-label="Button link"
        aria-invalid={href !== "" && !valid ? true : undefined}
        placeholder="https:// or a page on this site"
        list="editor-pages"
        className={s.linkInput}
        value={href}
        spellCheck={false}
        onChange={(e) => updateAttributes({ href: e.target.value.trim() })}
        onKeyDown={fieldKeys(props)}
      />
      <datalist id="editor-pages">
        {targets.map((t) => (
          <option key={t.path} value={t.path}>
            {t.title}
          </option>
        ))}
      </datalist>
    </NodeViewWrapper>
  );
}

export function CodeBlockView({ node, updateAttributes }: ReactNodeViewProps) {
  const language = node.attrs.language as string | null;
  const known = languageId(language);
  const [copied, setCopied] = useState(false);
  return (
    <NodeViewWrapper className={s.codeBlock}>
      <div className={s.codeBar} contentEditable={false}>
        <select
          aria-label="Language"
          value={known ?? language ?? ""}
          onChange={(e) => updateAttributes({ language: e.target.value || null })}
        >
          <option value="">Plain text</option>
          {language && !known && <option value={language}>{language}</option>}
          {Object.entries(languages).map(([id, { label }]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className={s.barButton}
          aria-label="Copy code"
          onClick={async () => {
            await navigator.clipboard.writeText(node.textContent);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          }}
        >
          <Icon name={copied ? "checks" : "duplicate"} size={16} />
        </button>
      </div>
      <pre className="sq" spellCheck={false}>
        <NodeViewContent<"code"> as="code" />
      </pre>
    </NodeViewWrapper>
  );
}

// markdown the editor has no visual form for, kept as it is
export function RawView({ node, updateAttributes, selected }: ReactNodeViewProps) {
  return (
    <NodeViewWrapper className={`${s.raw} sq`} data-selected={selected || undefined}>
      <span className={s.rawLabel}>Markdown</span>
      <textarea
        aria-label="Markdown source"
        value={node.attrs.source}
        spellCheck={false}
        onChange={(e) => updateAttributes({ source: e.target.value })}
      />
    </NodeViewWrapper>
  );
}

export function FootnoteView({ node, editor }: ReactNodeViewProps) {
  // back up to where it's used
  const back = () => {
    let at = -1;
    editor.state.doc.descendants((n, pos) => {
      if (n.type.name === "footnoteReference" && n.attrs.label === node.attrs.label && at < 0) at = pos;
    });
    if (at < 0) return;
    editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, at)).scrollIntoView());
    editor.view.focus();
  };
  return (
    <NodeViewWrapper className={s.footnote}>
      <button type="button" contentEditable={false} className={s.footnoteLabel} title="Go to where it’s used" onClick={back}>
        {node.attrs.label}
      </button>
      <NodeViewContent className={s.footnoteBody} />
    </NodeViewWrapper>
  );
}
