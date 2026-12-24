"use client";

import { useEffect, useState, useTransition } from "react";
import { HapticTap } from "@/components/haptic-tap";
import { isRedirect } from "./use-restore";
import s from "./admin.module.css";

function useDelete(onDelete: () => Promise<void>) {
  const [failed, setFailed] = useState(false);
  const [pending, start] = useTransition();
  const run = () =>
    start(async () => {
      setFailed(false);
      try {
        await onDelete();
      } catch (error) {
        // next moves to the list, or the sign in page, by throwing
        if (isRedirect(error)) throw error;
        start(() => setFailed(true));
      }
    });
  return { failed, pending, run };
}

// one tap, the list it goes back to can undo it
export function TrashButton({ onTrash }: { onTrash: () => Promise<void> }) {
  const { failed, pending, run } = useDelete(onTrash);
  return (
    <button type="button" className={s.danger} disabled={pending} onClick={run}>
      {pending ? "Moving…" : failed ? "Didn’t work, try again" : "Move to trash"}
      <HapticTap />
    </button>
  );
}

// for good, so it takes two taps
export function DeleteButton({
  onDelete,
  label,
  armedLabel,
  subject,
}: {
  onDelete: () => Promise<void>;
  label: string;
  armedLabel: string;
  // what it deletes, for screen readers when there are several
  subject?: string;
}) {
  const [armed, setArmed] = useState(false);
  const { failed, pending, run } = useDelete(onDelete);

  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);

  const text = pending ? "Deleting…" : armed ? armedLabel : failed ? "Try again" : label;
  return (
    <button
      type="button"
      className={`${s.danger} ${armed ? s.dangerArmed : ""}`}
      disabled={pending}
      aria-label={subject && `${text}: ${subject}`}
      onClick={() => {
        setArmed(!armed);
        if (armed) run();
      }}
    >
      {text}
      <HapticTap />
    </button>
  );
}
