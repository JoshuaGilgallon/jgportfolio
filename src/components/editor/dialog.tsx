"use client";

import { ToolButton } from "./toolbar";
import s from "./editor.module.css";

const show = (el: HTMLDialogElement | null) => {
  if (el && !el.open) el.showModal();
};

// open for as long as it's rendered
export function Dialog({ title, onClose, children, actions }: { title: string; onClose: () => void; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <dialog
      ref={show}
      className={`${s.dialog} sq`}
      aria-label={title}
      onClose={onClose}
      // only the backdrop is the dialog itself, everything else is inside it
      onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
      // the editor's shortcuts stay out of it
      onKeyDown={(e) => e.stopPropagation()}
    >
      <div className={s.dialogInner}>
        <header className={s.dialogHead}>
          <h2>{title}</h2>
          {actions}
          <ToolButton icon="close" label="Close" onClick={onClose} />
        </header>
        <div className={s.dialogBody}>{children}</div>
      </div>
    </dialog>
  );
}
