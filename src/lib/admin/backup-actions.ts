"use server";

import { backUpSoon, backupStatus, type BackupStatus } from "@/lib/backup";
import { requireAdmin } from "@/lib/session";

export async function getBackupStatus(): Promise<BackupStatus> {
  await requireAdmin();
  return backupStatus();
}

export async function backUpNow(): Promise<BackupStatus> {
  await requireAdmin();
  backUpSoon();
  return backupStatus();
}
