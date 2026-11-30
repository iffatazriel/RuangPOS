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
  const filename = `ruangpos-${day()}.json`;
  const browser = typeof window === "undefined" ? undefined : window as Window & {
    showSaveFilePicker?: (options: { suggestedName: string; types: { description: string; accept: Record<string, string[]> }[] }) => Promise<{
      createWritable: () => Promise<{ write: (blob: Blob) => Promise<void>; close: () => Promise<void> }>;
    }>;
  };
  const isAbort = (error: unknown) => !!error && typeof error === "object" && "name" in error && error.name === "AbortError";
  let file;
  try {
    file = await browser?.showSaveFilePicker?.({ suggestedName: filename, types: [{ description: "Cadangan JSON", accept: { "application/json": [".json"] } }] });
  } catch (error) {
    if (isAbort(error)) return false;
    // Picker blocked (e.g. site file-editing permission denied): fall back to a normal download.
    file = undefined;
  }
  try {
    const backup = await getBackup();
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    if (file) {
      const writable = await file.createWritable();
      await writable.write(blob);
      await writable.close();
    } else {
      // Anchor downloads do not expose save-dialog cancellation.
      downloadBlob(blob, filename);
    }
  } catch (error) {
    if (isAbort(error)) return false;
    throw error;
  }
  await db.transaction("rw", db.settings, async () => {
    const current = (await db.settings.get("store")) ?? defaults;
    await db.settings.put({ ...current, id: "store", lastBackupAt: new Date().toISOString() });
  });
  return true;
}
