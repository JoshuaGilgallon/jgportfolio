"use client";

import { Dialog } from "./dialog";
import { mod } from "./toolbar";
import s from "./editor.module.css";

const groups = (m: string): [string, [string, string][]][] => [
  [
    "Add",
    [
      ["/", "Any block"],
      ["[[", "A slab to one of your pages"],
      ["## and a space", "Heading, ### for a subheading"],
      ["- or 1. and a space", "List"],
      ["[ ] and a space", "Checklist"],
      ["> and a space", "Quote"],
      ["``` and a language", "Code block"],
      ["---", "Divider"],
    ],
  ],
  [
    "Format",
    [
      [`${m}B`, "Bold"],
      [`${m}I`, "Italic"],
      [`${m}Shift S`, "Strikethrough"],
      [`${m}E`, "Inline code"],
      [`${m}K`, "Link"],
      [`${m}Shift K`, "Slab"],
      [`${m}Alt 0`, "Body text, 2 to 4 for headings"],
    ],
  ],
  [
    "Move",
    [
      ["Alt ↑ or ↓", "Move the block"],
      [`${m}Shift D`, "Duplicate the block"],
      [`${m}Enter`, "New line below the block"],
      ["Shift Enter", "Line break"],
    ],
  ],
  [
    "Document",
    [
      [`${m}S`, "Save"],
      [`${m}F`, "Find and replace"],
      [`${m}Z`, "Undo"],
      [`${m}Shift Z`, "Redo"],
      [`${m}Shift V`, "Paste as plain text"],
      [`${m}/`, "This list"],
    ],
  ],
];

export function ShortcutsDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Shortcuts" onClose={onClose}>
      <div className={s.shortcuts}>
        {groups(mod()).map(([title, rows]) => (
          <section key={title}>
            <h3>{title}</h3>
            <dl>
              {rows.map(([keys, what]) => (
                <div key={keys}>
                  <dt>{what}</dt>
                  <dd>
                    <kbd>{keys}</kbd>
                  </dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </Dialog>
  );
}
