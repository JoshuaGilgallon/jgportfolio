"use client";

import { useId, useRef } from "react";
import { Icon, type IconName } from "./icons";
import s from "./editor.module.css";

export type MenuItem = {
  label: string;
  icon?: IconName;
  hint?: string;
  active?: boolean;
  disabled?: boolean;
  danger?: boolean;
  run: () => void;
};

// a button that opens a list. it's a popover, so nothing clips it and a click away closes it
export function Menu({
  label,
  className,
  children,
  items,
  align = "start",
  disabled,
  onOpen,
  ...button
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
  items: (MenuItem | "line")[];
  align?: "start" | "end";
  disabled?: boolean;
  onOpen?: () => void;
} & Pick<React.ComponentProps<"button">, "draggable" | "onDragStart" | "onDragEnd">) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const place = () => {
    const from = trigger.current!.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = list.current!;
    const left = align === "end" ? from.right - width : from.left;
    const below = from.bottom + 8;
    const top = below + height > innerHeight - 8 ? Math.max(8, from.top - height - 8) : below;
    list.current!.style.translate = `${Math.max(8, Math.min(left, innerWidth - width - 8))}px ${top}px`;
  };

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={className}
        aria-label={label}
        title={label}
        aria-haspopup="menu"
        disabled={disabled}
        popoverTarget={id}
        // keeps the text selected
        onMouseDown={(e) => !button.draggable && e.preventDefault()}
        {...button}
      >
        {children}
      </button>
      <div
        ref={list}
        id={id}
        popover="auto"
        role="menu"
        aria-label={label}
        className={`${s.menu} sq`}
        onToggle={(e) => {
          if (e.newState !== "open") return;
          onOpen?.();
          place();
          list.current!.querySelector<HTMLElement>("[data-active], button:not(:disabled)")?.focus({ preventScroll: true });
        }}
        onKeyDown={(e) => {
          const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
          if (!step) return;
          e.preventDefault();
          const buttons = [...list.current!.querySelectorAll<HTMLElement>("button:not(:disabled)")];
          const at = buttons.indexOf(document.activeElement as HTMLElement);
          buttons[(at + step + buttons.length) % buttons.length]?.focus();
        }}
      >
        {items.map((item, i) =>
          item === "line" ? (
            <hr key={i} />
          ) : (
            <button
              key={item.label}
              type="button"
              role="menuitem"
              className={`${s.menuItem} sq`}
              data-active={item.active || undefined}
              data-danger={item.danger || undefined}
              disabled={item.disabled}
              onClick={() => {
                list.current!.hidePopover();
                item.run();
              }}
            >
              {item.icon && <Icon name={item.icon} size={18} />}
              <span>{item.label}</span>
              {item.hint && <kbd>{item.hint}</kbd>}
            </button>
          ),
        )}
      </div>
    </>
  );
}
