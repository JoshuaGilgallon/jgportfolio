"use client";

import { NodeSelection } from "@tiptap/pm/state";
import type { Editor } from "@tiptap/react";
import { useEffect, useState } from "react";
import { deleteBlock, duplicateBlock, endDrag, moveBlock, startDrag } from "./extensions";
import { Icon } from "./icons";
import { docToMarkdown } from "./markdown";
import { Menu } from "./menu";
import { mod } from "./toolbar";
import s from "./editor.module.css";

type Hovered = { pos: number; top: number; index: number };

// the top level blocks' elements, without the cursors and markers prosemirror puts between them
const blockElements = (editor: Editor) =>
  ([...editor.view.dom.children] as HTMLElement[]).filter((el) => !el.matches(".ProseMirror-widget, .ProseMirror-gapcursor, .ProseMirror-separator, .drop-cursor"));

// next to the block under the pointer: add below it, drag it, or open its menu
export function BlockHandle({ editor, canvas }: { editor: Editor; canvas: React.RefObject<HTMLDivElement | null> }) {
  const [hovered, setHovered] = useState<Hovered | null>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch" || event.buttons || document.querySelector(":popover-open")) return;
      const elements = blockElements(editor);
      const index = elements.findIndex((block) => {
        const { top, bottom } = block.getBoundingClientRect();
        return event.clientY >= top - 6 && event.clientY <= bottom + 6;
      });
      const { doc } = editor.state;
      if (index < 0 || index >= doc.childCount) return;
      let pos = 0;
      for (let i = 0; i < index; i++) pos += doc.child(i).nodeSize;
      const block = elements[index];
      // centred on the first line
      const line = Math.min(parseFloat(getComputedStyle(block).lineHeight) || 28, block.offsetHeight);
      const top = block.getBoundingClientRect().top - el.getBoundingClientRect().top + line / 2 - 14;
      setHovered((old) => (old?.pos === pos && old.top === top ? old : { pos, top, index }));
    };
    const hide = () => setHovered(null);
    // starting a drag counts as leaving, and taking the handle away would end it
    const leave = () => !editor.view.dragging && hide();
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    editor.on("update", hide);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
      editor.off("update", hide);
    };
  }, [editor, canvas]);

  if (!hovered) return null;
  const { pos, top, index } = hovered;
  const node = editor.state.doc.nodeAt(pos);
  if (!node) return null;
  const m = mod();

  const addBelow = () => {
    const end = pos + node.nodeSize;
    // an empty line is already somewhere to type
    const blank = node.type.name === "paragraph" && !node.content.size;
    const chain = editor.chain();
    if (!blank) chain.insertContentAt(end, { type: "paragraph" });
    chain.focus(blank ? pos + 1 : end + 1).insertContent("/").run();
  };

  const turnInto = (level: number) => {
    const chain = editor.chain().focus(pos + 1);
    if (level) chain.setNode("heading", { level }).run();
    else chain.clearNodes().run();
  };
  const isText = node.isTextblock && node.type.name !== "codeBlock";

  return (
    <div className={s.handle} style={{ top }}>
      <button type="button" className={`${s.handleButton} sq`} aria-label="Add below" title="Add below" onClick={addBelow}>
        <Icon name="plus" size={18} />
      </button>
      <Menu
        label="Drag to move, click for more"
        className={`${s.handleButton} ${s.grip} sq`}
        draggable
        onDragStart={(event) => {
          const { view, state } = editor;
          const selection = NodeSelection.create(state.doc, pos);
          view.dispatch(state.tr.setSelection(selection));
          startDrag(editor, node, event, selection);
          const element = blockElements(editor)[index];
          if (element) event.dataTransfer.setDragImage(element, 0, 0);
        }}
        onDragEnd={() => {
          endDrag(editor);
          setHovered(null);
        }}
        items={[
          ...(isText
            ? [
                { label: "Body", icon: "text" as const, active: node.type.name === "paragraph", run: () => turnInto(0) },
                { label: "Heading", icon: "heading" as const, active: node.attrs.level === 2, run: () => turnInto(2) },
                { label: "Subheading", icon: "subheading" as const, active: node.attrs.level === 3, run: () => turnInto(3) },
                "line" as const,
              ]
            : []),
          { label: "Move up", icon: "up", hint: "Alt ↑", disabled: index === 0, run: () => void moveBlock(editor, -1, pos) },
          { label: "Move down", icon: "down", hint: "Alt ↓", disabled: index >= editor.state.doc.childCount - 1, run: () => void moveBlock(editor, 1, pos) },
          { label: "Duplicate", icon: "duplicate", hint: `${m}Shift D`, run: () => void duplicateBlock(editor, pos) },
          {
            label: "Copy as Markdown",
            icon: "code",
            run: () => void navigator.clipboard.writeText(docToMarkdown(editor.schema.topNodeType.create(null, node))),
          },
          "line",
          { label: "Delete", icon: "trash", danger: true, run: () => void deleteBlock(editor, pos) },
        ]}
      >
        <Icon name="grip" size={18} />
      </Menu>
    </div>
  );
}
