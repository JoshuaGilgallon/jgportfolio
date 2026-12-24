"use client";

import type { Editor } from "@tiptap/react";
import { blockItems } from "./blocks";
import { useStudio } from "./context";
import { endDrag, startDrag } from "./extensions";
import { Icon } from "./icons";
import s from "./editor.module.css";

// the components, click one to add it at the cursor or drag it to where it goes
export function Rail({ editor, disabled }: { editor: Editor; disabled: boolean }) {
  const tools = useStudio();

  return (
    <aside className={`${s.rail} sq`} aria-label="Components">
      {(["Components", "Text"] as const).map((group) => (
        <div key={group} className={s.railGroup}>
          <h2 className={s.railTitle}>{group}</h2>
          {blockItems
            .filter((item) => item.group === group)
            .map((item) => (
              <button
                key={item.id}
                type="button"
                className={`${s.railItem} sq`}
                title={item.hint}
                disabled={disabled}
                draggable={!!item.node && !disabled}
                onDragStart={(e) => startDrag(editor, editor.schema.nodeFromJSON(item.node), e)}
                onDragEnd={() => endDrag(editor)}
                onClick={() => item.run(editor, tools)}
              >
                <Icon name={item.icon} />
                <span>{item.label}</span>
              </button>
            ))}
        </div>
      ))}
    </aside>
  );
}
