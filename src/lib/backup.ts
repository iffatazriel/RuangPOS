import { db, defaults, getBackup } from "./db";
import { downloadBlob } from "./download";
import { day } from "./logic";

export function shouldRemindBackup(now: Date, lastBackupAt: string | undefined, hasSales: boolean) {
  if (!hasSales) return false;
  const last = lastBackupAt ? Date.parse(lastBackupAt) : NaN;
  return !Number.isFinite(last) || now.getTime() - last > 3 * 86400000;
}
export function backupDate(lastBackupAt?: string) {
  return lastBackupAt && Number.isFinite(Date.parse(lastBackupAt))
    ? new Date(lastBackupAt).toLocaleString("id-ID") : "belum pernah";
}
export async function exportBackup() {
  const backup = await getBackup();
  downloadBlob(new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" }), `ruangpos-${day()}.json`);
  await db.transaction("rw", db.settings, async () => {
    const current = (await db.settings.get("store")) ?? defaults;
    await db.settings.put({ ...current, id: "store", lastBackupAt: new Date().toISOString() });
  });
}
