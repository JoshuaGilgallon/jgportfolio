"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { HapticTap } from "@/components/haptic-tap";
import { backUpNow, getBackupStatus } from "@/lib/admin/backup-actions";
import type { BackupStatus as Status } from "@/lib/backup";
import admin from "./admin.module.css";
import s from "./backup-status.module.css";

const time = new Intl.DateTimeFormat("en-GB", { hour: "numeric", minute: "2-digit" });
const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" });

const subscribe = () => () => {};

function describe({ missing, running, last, error }: Status) {
  if (missing.length) return { state: "off", label: "Backups off" };
  if (running) return { state: "running", label: "Backing up…" };
  if (error) return { state: "failed", label: "Backup failed" };
  return last ? { state: "done", label: "Backed up" } : { state: "off", label: "No backup yet" };
}

const size = (bytes: number) => (bytes < 1e6 ? `${Math.ceil(bytes / 1e3)} KB` : `${(bytes / 1e6).toFixed(1)} MB`);

// a save renders the layout again with running set, so this only asks while there's one going
export function BackupStatus({ initial }: { initial: Status }) {
  const [rendered, setRendered] = useState(initial);
  const [status, setStatus] = useState(initial);
  if (rendered !== initial) {
    setRendered(initial);
    setStatus(initial);
  }

  useEffect(() => {
    if (!status.running) return;
    let gone = false;
    const timer = setTimeout(async () => {
      const next = await getBackupStatus().catch(() => ({ ...status }));
      if (!gone) setStatus(next);
    }, 1000);
    return () => {
      gone = true;
      clearTimeout(timer);
    };
  }, [status]);

  // the server doesn't know the time zone
  const onClient = useSyncExternalStore(subscribe, () => true, () => false);
  const button = useRef<HTMLButtonElement>(null);
  const card = useRef<HTMLDivElement>(null);
  const { state, label } = describe(status);
  const { missing, running, last, error } = status;
  const at = (ms: number) => (new Date(ms).toDateString() === new Date().toDateString() ? time.format(ms) : day.format(ms));

  return (
    <>
      <button ref={button} type="button" popoverTarget="backup-card" className={`${admin.barLink} ${s.button}`} data-state={state}>
        <span>
          <span role="status">{label}</span>
          {state === "done" && onClient && <span className={s.time}> {at(last!.at)}</span>}
        </span>
        <HapticTap />
      </button>
      <div
        ref={card}
        id="backup-card"
        popover="auto"
        className={`${s.card} sq`}
        onBeforeToggle={(e) => {
          if (e.newState !== "open") return;
          const left = Math.min(button.current!.getBoundingClientRect().left, document.documentElement.clientWidth - 320);
          card.current!.style.left = `${Math.max(8, left)}px`;
        }}
      >
        {missing.length ? (
          <>
            <p>The database is copied to Cloudflare R2 after every save, once these are set on the server:</p>
            <p>
              {missing.map((name) => (
                <code key={name}>{name}</code>
              ))}
            </p>
          </>
        ) : (
          <>
            {error && <p className={s.error}>{error}</p>}
            <p>
              {last && onClient
                ? `Last backed up ${day.format(last.at)} at ${time.format(last.at)}, ${size(last.bytes)}.`
                : "Nothing has been backed up yet."}{" "}
              The database is copied to Cloudflare R2 after every save.
            </p>
            <button type="button" className={s.now} disabled={running} onClick={async () => setStatus(await backUpNow())}>
              {running ? "Backing up…" : "Back up now"}
              <HapticTap />
            </button>
          </>
        )}
      </div>
    </>
  );
}
