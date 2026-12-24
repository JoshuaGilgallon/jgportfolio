"use client";

import { EditorContent, useEditor, type Content, type Editor } from "@tiptap/react";
import Link from "next/link";
import { startTransition, useActionState, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { contentTypes, type EntryValues, type RevisionText, type SaveState } from "@/lib/admin/config";
import { TrashButton } from "../admin/delete-buttons";
import { FieldControl } from "../admin/fields";
import { Preview } from "../admin/preview";
import { ShareLinkField } from "../admin/share-link-field";
import { HapticTap } from "../haptic-tap";
import { ArrowUpRight, ChevronLeft } from "../icons";
import prose from "../prose.module.css";
import { BlockHandle } from "./block-handle";
import { StudioContext, type StudioTools } from "./context";
import { clearCreated, clearDraft, draftKey, markCreated, writeDraft } from "./draft";
import { extensions } from "./extensions";
import { clearFind } from "./find";
import { FindBar } from "./find-bar";
import { LinkBox, linkBoxAt, type LinkBoxState, type LinkKind } from "./link-box";
import { docToMarkdown, markdownToDoc } from "./markdown";
import { MediaDialog } from "./media-dialog";
import { History, Outline } from "./panel";
import { Rail } from "./rail";
import { ShortcutsDialog } from "./shortcuts-dialog";
import { SlashMenu } from "./slash-menu";
import type { StudioProps } from "./studio";
import { TableBar } from "./table-bar";
import { FormatTools, ToolButton, mod } from "./toolbar";
import { uploadsPending, useUploads } from "./upload";
import b from "./blocks.module.css";
import s from "./editor.module.css";

type Mode = "visual" | "markdown" | "preview";
type Tab = "settings" | "outline" | "history";

const DRAFT_DELAY = 700;

// swaps the whole document in. top level blocks keep their source, see markdown.ts
function load(editor: Editor, markdown: string) {
  const { tr, schema } = editor.state;
  editor.view.dispatch(tr.replaceWith(0, tr.doc.content.size, markdownToDoc(markdown, schema).content));
}

export function StudioForm({ type, id, values, targets, action, onDelete, publicHref, shareLink, restored }: StudioProps & { restored: boolean }) {
  const config = contentTypes[type];
  const key = draftKey(type, id);
  const isNew = id === undefined;
  const initial = String(values.body ?? "");

  const form = useRef<HTMLFormElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLTextAreaElement>(null);
  const summary = useRef<HTMLTextAreaElement>(null);
  // always the current markdown, whichever view it's being written in
  const body = useRef(initial);
  // the text the editor opened with, and how it reads back. until they differ the original stands
  const opened = useRef({ markdown: initial, written: "" });
  const loading = useRef(false);

  const [mode, setMode] = useState<Mode>("visual");
  const [source, setSource] = useState("");
  const [tab, setTab] = useState<Tab>("settings");
  const [focus, setFocus] = useState(false);
  const [finding, setFinding] = useState(false);
  const [help, setHelp] = useState(false);
  const [linkBox, setLinkBox] = useState<LinkBoxState | null>(null);
  const [picking, setPicking] = useState<{ onPick: (src: string) => void } | null>(null);
  const uploading = uploadsPending(useUploads());

  /* saving */

  // counts edits, so one made while saving still counts as unsaved after
  const version = useRef(0);
  const [dirty, setDirty] = useState(restored);
  const draftTimer = useRef(0);

  const keepDraft = useCallback(() => {
    clearTimeout(draftTimer.current);
    draftTimer.current = 0;
    if (!form.current) return;
    const data = new FormData(form.current);
    data.set("body", body.current);
    const draft: EntryValues = {};
    for (const { name, type: kind } of config.fields) {
      draft[name] = kind === "toggle" ? data.get(name) === "on" : String(data.get(name) ?? "");
    }
    writeDraft(key, draft);
  }, [config, key]);

  const edited = useCallback(() => {
    version.current++;
    setDirty(true);
    clearTimeout(draftTimer.current);
    draftTimer.current = window.setTimeout(keepDraft, DRAFT_DELAY);
  }, [keepDraft]);

  const [state, save, saving] = useActionState<SaveState, FormData>(async (previous, data) => {
    const at = version.current;
    try {
      const result = await action(previous, data);
      if (result.ok && version.current === at) {
        clearTimeout(draftTimer.current);
        clearDraft(key);
        setDirty(false);
      }
      return result;
    } catch (error) {
      // next moves to the new entry's page by throwing, that has to carry on up
      const digest = String((error as { digest?: unknown })?.digest);
      if (digest.startsWith("NEXT_REDIRECT")) {
        // not when it's the sign in page, the draft is all there is then
        if (isNew && digest.includes(`/admin/${type}/`)) markCreated(key);
        throw error;
      }
      return { error: "Couldn’t save, you may be offline or signed out. Your writing is kept in this browser." };
    }
  }, {});

  useEffect(() => {
    if (!isNew) clearCreated();
  }, [isNew]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  /* the editor */

  const setBody = useCallback(
    (markdown: string) => {
      body.current = markdown;
      edited();
    },
    [edited],
  );

  const openLink = useCallback((editor: Editor, kind: LinkKind) => {
    if (canvas.current && !editor.isActive("codeBlock")) setLinkBox(linkBoxAt(editor, kind, canvas.current));
  }, []);

  const editor = useEditor({
    extensions,
    immediatelyRender: true,
    editorProps: {
      attributes: { class: prose.prose, "data-prose": "", "aria-label": "Body", spellcheck: "true" },
      // clear of the bars at the top, and off the bottom edge
      scrollMargin: { top: 150, bottom: 80, left: 0, right: 0 },
      scrollThreshold: { top: 150, bottom: 80, left: 0, right: 0 },
      handleClick: (_view, _pos, event) => {
        const target = event.target as HTMLElement;
        const link = target.closest("a[href], [data-slab]");
        // once the click has put the cursor there
        if (link) setTimeout(() => editorRef.current && openLink(editorRef.current, link.matches("a") ? "link" : "slab"));
        return false;
      },
    },
    // here rather than as content, it takes the editor's own schema to read
    onBeforeCreate: ({ editor }) => {
      const doc = markdownToDoc(initial, editor.schema);
      editor.options.content = doc as unknown as Content;
      opened.current = { markdown: initial, written: docToMarkdown(doc) };
    },
    onUpdate: ({ editor }) => {
      setLinkBox(null);
      if (loading.current) return;
      const written = docToMarkdown(editor.state.doc);
      const markdown = written === opened.current.written ? opened.current.markdown : written;
      // the editor adds an empty last line by itself, which isn't an edit
      if (markdown !== body.current) setBody(markdown);
    },
  });
  const editorRef = useRef<Editor | null>(null);
  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  const reload = (markdown: string) => {
    loading.current = true;
    load(editor, markdown);
    opened.current = { markdown, written: docToMarkdown(editor.state.doc) };
    loading.current = false;
  };

  // the markdown the visual editor stands for right now
  const writtenNow = () => {
    const written = docToMarkdown(editor.state.doc);
    return written === opened.current.written ? opened.current.markdown : written;
  };

  const show = (next: Mode) => {
    if (next === mode) return;
    const markdown = body.current;
    if (next === "visual" && markdown !== writtenNow()) reload(markdown);
    setSource(markdown);
    setLinkBox(null);
    setMode(next);
  };

  const restore = (text: RevisionText) => {
    title.current!.value = text.title;
    summary.current!.value = text.summary;
    reload(text.body);
    setSource(text.body);
    setBody(text.body);
  };

  const tools = useMemo(
    (): StudioTools => ({
      targets,
      openMedia: (onPick) => setPicking({ onPick }),
      openLink: (kind) => openLink(editor, kind),
    }),
    [targets, editor, openLink, setPicking],
  );

  // leaving by a link inside the admin doesn't ask first, so make sure it's kept
  useEffect(
    () => () => {
      if (draftTimer.current) keepDraft();
    },
    [keepDraft],
  );

  const closeFind = useCallback(() => {
    clearFind(editor);
    setFinding(false);
  }, [editor]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !event.defaultPrevented && !document.querySelector(":popover-open, dialog[open]")) {
        if (finding) closeFind();
        else setFocus(false);
      }
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
      const name = event.key.toLowerCase();
      if (name === "s" && !event.shiftKey) form.current?.requestSubmit();
      else if (name === "/") setHelp(true);
      else if (name === "f" && !event.shiftKey && mode === "visual") setFinding(true);
      else if (name === "k" && mode === "visual" && editor.isFocused) openLink(editor, event.shiftKey ? "slab" : "link");
      else return;
      event.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editor, finding, closeFind, mode, openLink]);

  /* the page */

  const errors = state.fieldErrors ?? {};
  const settings = config.fields.filter(({ name }) => !["title", "summary", "body", "languages"].includes(name));
  const languages = config.fields.find((field) => field.type === "languages");
  const field = (f: (typeof config.fields)[number]) => (
    <FieldControl key={f.name} field={f} defaultValue={values[f.name]} error={errors[f.name]} onEdit={edited} />
  );
  const visual = mode === "visual";
  // on to the next one, a title is one line
  const onTitleKey = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (event.currentTarget.name === "title") summary.current?.focus();
    else if (visual) editor.commands.focus("start");
  };

  return (
    <StudioContext value={tools}>
      <form
        ref={form}
        // manual submit stops react resetting the fields
        onSubmit={(e) => {
          e.preventDefault();
          if (saving || uploading) return;
          const data = new FormData(e.currentTarget);
          data.set("body", body.current);
          startTransition(() => save(data));
        }}
        onChange={(e) => {
          // the boxes and blocks inside the editor report their own edits
          if ((e.target as unknown as HTMLInputElement).name) edited();
        }}
        onKeyDown={(e) => {
          // enter in one of those would press save
          if (e.key === "Enter" && e.target instanceof HTMLInputElement && !e.target.name) e.preventDefault();
        }}
        className={s.studio}
        data-focus={focus || undefined}
        noValidate
      >
        <div className={s.top}>
          <Link href={`/admin/${type}`} className={s.back}>
            <ChevronLeft /> {config.label}
          </Link>
          <div className={`${s.segments} ${s.modes}`} role="group" aria-label="View">
            {(["visual", "markdown", "preview"] as const).map((m) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => show(m)}>
                {m[0].toUpperCase() + m.slice(1)}
              </button>
            ))}
          </div>
          {publicHref ? (
            <a href={publicHref} className={s.view}>
              View on site <ArrowUpRight />
            </a>
          ) : (
            <span className={s.view} />
          )}
        </div>

        <div className={s.sticky}>
          <div className={`${s.toolbar} sq`}>
            <FormatTools editor={editor} disabled={!visual} />
            <div className={s.toolbarEnd}>
              <ToolButton icon="find" label="Find and replace" keys={`${mod()}F`} active={finding} disabled={!visual} onClick={() => (finding ? closeFind() : setFinding(true))} />
              <ToolButton icon="focus" label="Focus" active={focus} onClick={() => setFocus(!focus)} />
              <ToolButton icon="keyboard" label="Shortcuts" keys={`${mod()}/`} onClick={() => setHelp(true)} />
              <span className={s.status} role="status" aria-live="polite">
                {uploading ? "Uploading…" : state.error && !saving ? <b>{state.error}</b> : dirty ? "Unsaved" : state.savedAt ? "Saved" : ""}
              </span>
              <button type="submit" className={s.save} disabled={saving || uploading}>
                {saving ? "Saving…" : isNew ? "Create" : "Save"}
                <HapticTap />
              </button>
            </div>
          </div>
          {finding && visual && <FindBar editor={editor} onClose={closeFind} />}
        </div>

        <div className={s.columns}>
          <Rail editor={editor} disabled={!visual} />

          <div className={s.page}>
            <textarea
              ref={title}
              name="title"
              aria-label="Title"
              aria-invalid={errors.title ? true : undefined}
              placeholder="Title"
              rows={1}
              className={s.title}
              defaultValue={String(values.title ?? "")}
              onKeyDown={onTitleKey}
            />
            {errors.title && <span className={s.error}>{errors.title}</span>}
            <textarea
              ref={summary}
              name="summary"
              aria-label="Summary"
              aria-invalid={errors.summary ? true : undefined}
              placeholder="A sentence or two, shown in lists and previews"
              rows={1}
              className={s.summary}
              defaultValue={String(values.summary ?? "")}
              onKeyDown={onTitleKey}
            />
            {errors.summary && <span className={s.error}>{errors.summary}</span>}
            {languages && <div className={s.languages}>{field(languages)}</div>}

            <div ref={canvas} className={`${s.canvas} ${b.editing}`} hidden={!visual}>
              <EditorContent editor={editor} />
              <BlockHandle editor={editor} canvas={canvas} />
              <TableBar editor={editor} canvas={canvas} />
              <SlashMenu editor={editor} canvas={canvas} />
              {linkBox && <LinkBox key={`${linkBox.from}-${linkBox.kind}`} editor={editor} state={linkBox} targets={targets} onClose={() => setLinkBox(null)} />}
            </div>
            {mode === "markdown" && (
              <textarea
                aria-label="Markdown"
                className={s.source}
                value={source}
                spellCheck
                onChange={(e) => {
                  setSource(e.target.value);
                  setBody(e.target.value);
                }}
              />
            )}
            {mode === "preview" && (
              <div className={s.previewBody}>
                {source.trim() ? <Preview markdown={source} /> : <p className={s.quiet}>Nothing to preview.</p>}
              </div>
            )}
            {errors.body && <span className={s.error}>{errors.body}</span>}
          </div>

          <aside className={s.panel} aria-label="Details">
            <div className={s.segments} role="group" aria-label="Panel">
              {(["settings", "outline", ...(isNew ? [] : (["history"] as const))] as const).map((t) => (
                <button key={t} type="button" aria-pressed={tab === t} onClick={() => setTab(t)}>
                  {t[0].toUpperCase() + t.slice(1)}
                </button>
              ))}
            </div>
            <div className={s.settings} hidden={tab !== "settings"}>
              {shareLink && <ShareLinkField link={shareLink} live={!!publicHref} />}
              {settings.map(field)}
              {onDelete && <TrashButton onTrash={onDelete} />}
            </div>
            {tab === "outline" && <Outline editor={editor} />}
            {tab === "history" && !isNew && <History type={type} id={id} savedAt={state.savedAt} onRestore={restore} />}
          </aside>
        </div>
      </form>
      {picking && <MediaDialog onPick={picking.onPick} onClose={() => setPicking(null)} />}
      {help && <ShortcutsDialog onClose={() => setHelp(false)} />}
    </StudioContext>
  );
}
