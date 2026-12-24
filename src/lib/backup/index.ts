import "server-only";
import { after } from "next/server";
import { listStored, missingSettings, prune, upload, type Stored } from "./r2";
import { takeSnapshot } from "./snapshot";

export type BackupStatus = {
  // settings that still need a value, backups are off until they have one
  missing: string[];
  running: boolean;
  last: Omit<Stored, "name"> | null;
  error: string | null;
};

type State = { pending: boolean; work?: Promise<void>; last: Stored | null; error: string | null };

// pages, actions and routes can each get their own copy of this module
const globalForBackup = globalThis as unknown as { backup?: State };
const state = (globalForBackup.backup ??= { pending: false, last: null, error: null });

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

// call after changing content. the save doesn't wait for it or fail with it
export function backUpSoon() {
  if (missingSettings().length) return;
  state.pending = true;
  after(drain);
}

// one at a time. saves made during a backup share the next one
async function drain() {
  if (state.pending) state.work ??= work();
  await state.work;
}

async function work() {
  try {
    while (state.pending) {
      state.pending = false;
      await backUp();
    }
  } finally {
    state.work = undefined;
  }
}

async function backUp() {
  try {
    const at = new Date();
    state.last = await upload(at, await takeSnapshot());
    state.error = null;
  } catch (error) {
    console.error("[backup] failed", error);
    state.error = messageOf(error);
    return;
  }
  // the new backup is safe either way
  await prune().catch((error) => console.error("[backup] couldn’t remove old backups", error));
}

export async function backupStatus(): Promise<BackupStatus> {
  const missing = missingSettings();
  const running = state.pending || !!state.work;
  let { last, error } = state;
  // nothing since the server started, so look at what's there
  if (!missing.length && !running && !last && !error) {
    try {
      last = state.last ??= (await listStored())[0] ?? null;
    } catch (e) {
      error = messageOf(e);
    }
  }
  return { missing, running, last: last && { at: last.at, bytes: last.bytes }, error };
}
