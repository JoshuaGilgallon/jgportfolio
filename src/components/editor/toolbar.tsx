"use client";

import { useEditorState, type Editor } from "@tiptap/react";
import { useStudio } from "./context";
import { Icon, type IconName } from "./icons";
import { Menu } from "./menu";
import s from "./editor.module.css";

const styles = [
  { level: 0, label: "Body", icon: "text" },
  { level: 2, label: "Heading", icon: "heading" },
  { level: 3, label: "Subheading", icon: "subheading" },
  { level: 4, label: "Small heading", icon: "bold" },
] as const satisfies { level: number; label: string; icon: IconName }[];

export function setStyle(editor: Editor, level: number) {
  const chain = editor.chain().focus();
  if (level) chain.setNode("heading", { level }).run();
  else chain.setParagraph().run();
}

export function ToolButton({
  icon,
  label,
  keys,
  active,
  disabled,
  onClick,
}: {
  icon: IconName;
  label: string;
  keys?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`${s.tool} sq`}
      aria-label={label}
      aria-pressed={active}
      title={keys ? `${label} (${keys})` : label}
      disabled={disabled}
      // keeps the text selected
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      <Icon name={icon} />
    </button>
  );
}

export const mod = () => (typeof navigator !== "undefined" && /Mac|iP(hone|ad)/.test(navigator.platform) ? "⌘" : "Ctrl ");

export function FormatTools({ editor, disabled }: { editor: Editor; disabled: boolean }) {
  const { openLink } = useStudio();
  const on = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      level: e.isActive("heading") ? (e.getAttributes("heading").level as number) : 0,
      bold: e.isActive("bold"),
      italic: e.isActive("italic"),
      strike: e.isActive("strike"),
      code: e.isActive("code"),
      link: e.isActive("link"),
      slab: e.isActive("slab"),
      bullets: e.isActive("bulletList"),
      numbers: e.isActive("orderedList"),
      checks: e.isActive("taskList"),
      quote: e.isActive("blockquote"),
      undo: e.can().undo(),
      redo: e.can().redo(),
      // code blocks take no formatting
      plain: e.isActive("codeBlock"),
    }),
  });
  const run = () => editor.chain().focus();
  const m = mod();
  const off = disabled || on.plain;
  const style = styles.find((x) => x.level === on.level);

  return (
    <div className={s.tools} role="toolbar" aria-label="Formatting">
      <Menu
        label="Text style"
        className={`${s.styleButton} sq`}
        disabled={disabled}
        items={styles.map(({ level, label, icon }) => ({
          label,
          icon,
          active: on.level === level,
          hint: `${m}Alt ${level}`,
          run: () => setStyle(editor, level),
        }))}
      >
        <span>{style?.label ?? "Heading"}</span>
        <Icon name="down" size={16} />
      </Menu>
      <span className={s.gap} />
      <ToolButton icon="bold" label="Bold" keys={`${m}B`} active={on.bold} disabled={off} onClick={() => run().toggleBold().run()} />
      <ToolButton icon="italic" label="Italic" keys={`${m}I`} active={on.italic} disabled={off} onClick={() => run().toggleItalic().run()} />
      <ToolButton icon="strike" label="Strikethrough" keys={`${m}Shift S`} active={on.strike} disabled={off} onClick={() => run().toggleStrike().run()} />
      <ToolButton icon="code" label="Inline code" keys={`${m}E`} active={on.code} disabled={off} onClick={() => run().toggleCode().run()} />
      <ToolButton icon="link" label="Link" keys={`${m}K`} active={on.link} disabled={off} onClick={() => openLink("link")} />
      <ToolButton icon="slab" label="Slab" keys={`${m}Shift K`} active={on.slab} disabled={off} onClick={() => openLink("slab")} />
      <span className={s.gap} />
      <ToolButton icon="bullets" label="Bullets" keys={`${m}Shift 8`} active={on.bullets} disabled={off} onClick={() => run().toggleBulletList().run()} />
      <ToolButton icon="numbers" label="Numbers" keys={`${m}Shift 7`} active={on.numbers} disabled={off} onClick={() => run().toggleOrderedList().run()} />
      <ToolButton icon="checks" label="Checklist" keys={`${m}Shift 9`} active={on.checks} disabled={off} onClick={() => run().toggleTaskList().run()} />
      <ToolButton icon="quote" label="Quote" keys={`${m}Shift B`} active={on.quote} disabled={off} onClick={() => run().toggleBlockquote().run()} />
      <span className={s.gap} />
      <ToolButton icon="undo" label="Undo" keys={`${m}Z`} disabled={disabled || !on.undo} onClick={() => run().undo().run()} />
      <ToolButton icon="redo" label="Redo" keys={`${m}Shift Z`} disabled={disabled || !on.redo} onClick={() => run().redo().run()} />
    </div>
  );
}
