"use client";

import { findParentNode, useEditorState, type Editor } from "@tiptap/react";
import { ToolButton } from "./toolbar";
import s from "./editor.module.css";

// the table's own controls, above it while the cursor's inside
export function TableBar({ editor, canvas }: { editor: Editor; canvas: React.RefObject<HTMLDivElement | null> }) {
  const table = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      const found = findParentNode((node) => node.type.name === "table")(e.state.selection);
      if (!found) return null;
      const cell = e.isActive("tableHeader") ? e.getAttributes("tableHeader") : e.getAttributes("tableCell");
      return { pos: found.pos, rows: found.node.childCount, columns: found.node.firstChild!.childCount, align: (cell.align ?? "left") as string };
    },
  });
  if (!table) return null;

  const place = (el: HTMLDivElement | null) => {
    const dom = editor.view.nodeDOM(table.pos);
    if (!el || !canvas.current || !(dom instanceof HTMLElement)) return;
    el.style.top = `${dom.getBoundingClientRect().top - canvas.current.getBoundingClientRect().top - el.offsetHeight - 6}px`;
  };

  // markdown aligns whole columns
  const align = (value: string | null) =>
    editor
      .chain()
      .focus()
      .command(({ state, tr }) => {
        const node = state.doc.nodeAt(table.pos)!;
        const { $from } = state.selection;
        let depth = $from.depth;
        while (depth > 0 && $from.node(depth).type.name !== "tableRow") depth--;
        const column = $from.index(depth);
        node.forEach((row, offset) => {
          let at = table.pos + 1 + offset + 1;
          row.forEach((cell, _o, i) => {
            if (i === column) tr.setNodeAttribute(at, "align", value);
            at += cell.nodeSize;
          });
        });
        return true;
      })
      .run();
  const run = () => editor.chain().focus();

  return (
    <div ref={place} className={`${s.floating} ${s.tableBar} sq`} role="toolbar" aria-label="Table">
      <button type="button" className={s.textButton} onClick={() => run().addRowAfter().run()}>
        Add row
      </button>
      <button type="button" className={s.textButton} onClick={() => run().addColumnAfter().run()}>
        Add column
      </button>
      <span className={s.gap} />
      <ToolButton icon="left" label="Align left" active={table.align === "left"} onClick={() => align(null)} />
      <ToolButton icon="center" label="Align centre" active={table.align === "center"} onClick={() => align("center")} />
      <ToolButton icon="right" label="Align right" active={table.align === "right"} onClick={() => align("right")} />
      <span className={s.gap} />
      <button type="button" className={s.textButton} disabled={table.rows < 2} onClick={() => run().deleteRow().run()}>
        Delete row
      </button>
      <button type="button" className={s.textButton} disabled={table.columns < 2} onClick={() => run().deleteColumn().run()}>
        Delete column
      </button>
      <ToolButton icon="trash" label="Delete table" onClick={() => run().deleteTable().run()} />
    </div>
  );
}
