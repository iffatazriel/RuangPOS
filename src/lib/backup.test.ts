import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backupDate, exportBackup, shouldRemindBackup } from "./backup";
import { withoutBackupMetadata, validateBackup } from "./logic";
import { db, getBackup } from "./db";
import { downloadBlob } from "./download";

vi.mock("./download", () => ({ downloadBlob: vi.fn() }));
vi.mock("./db", () => ({ defaults: {}, getBackup: vi.fn(), db: {
  transaction: vi.fn(async (_mode, _table, run) => run()),
  settings: { get: vi.fn(async () => ({ name: "Warung", receiptPaper: "80" })), put: vi.fn() },
} }));
beforeEach(() => vi.clearAllMocks());
afterEach(() => vi.unstubAllGlobals());
const now = new Date("2026-11-23T12:00:00Z");
it("reminds only stores with sales and no backup or a backup older than three days", () => {
  expect(shouldRemindBackup(now, undefined, true)).toBe(true);
  expect(shouldRemindBackup(now, "2026-11-20T11:59:59Z", true)).toBe(true);
  for (const last of [undefined, "invalid", "2020-01-01"]) expect(shouldRemindBackup(now, last, false)).toBe(false);
  expect(shouldRemindBackup(now, "invalid", true)).toBe(true);
  for (const last of [now.toISOString(), "2026-11-20T12:00:00Z", "2026-11-24T12:00:00Z"])
    expect(shouldRemindBackup(now, last, true)).toBe(false);
  expect(backupDate()).toBe("belum pernah");
  expect(backupDate("invalid")).toBe("belum pernah");
  expect(backupDate(now.toISOString())).toContain("2026");
});
it("excludes local backup metadata, accepts legacy backups and rejects invalid widths", () => {
  expect(withoutBackupMetadata({ lastBackupAt: "now", pin: {}, pinLock: {}, name: "Warung" })).toEqual({ name: "Warung" });
  const backup = { version: 1, products: [], categories: [], sales: [], settings: { name: "W", address: "", phone: "", footer: "", lastBackupAt: "forged" } };
  const settings = validateBackup(backup).settings;
  expect(settings).not.toHaveProperty("lastBackupAt");
  expect(settings).not.toHaveProperty("receiptPaper");
  for (const receiptPaper of ["58", "80", "a4"]) expect(validateBackup({ ...backup, settings: { ...backup.settings, receiptPaper } }).settings.receiptPaper).toBe(receiptPaper);
  expect(() => validateBackup({ ...backup, settings: { ...backup.settings, receiptPaper: "bad" } })).toThrow("Pengaturan");
});
it("records a backup only after its download is triggered, preserving current settings", async () => {
  vi.mocked(getBackup).mockResolvedValue({ version: 1 } as Awaited<ReturnType<typeof getBackup>>);
  await exportBackup();
  expect(downloadBlob).toHaveBeenCalledWith(expect.any(Blob), expect.stringMatching(/^ruangpos-.*\.json$/));
  expect(db.settings.put).toHaveBeenCalledWith(expect.objectContaining({ receiptPaper: "80", lastBackupAt: expect.any(String) }));
  expect(vi.mocked(downloadBlob).mock.invocationCallOrder[0]).toBeLessThan(vi.mocked(db.settings.put).mock.invocationCallOrder[0]);
});
it("does not mark failed serialization or downloads as a successful backup", async () => {
  vi.mocked(getBackup).mockRejectedValueOnce(new Error("read failed"));
  await expect(exportBackup()).rejects.toThrow("read failed");
  expect(db.settings.put).not.toHaveBeenCalled();
  vi.mocked(getBackup).mockResolvedValue({ version: 1 } as Awaited<ReturnType<typeof getBackup>>);
  vi.mocked(downloadBlob).mockImplementationOnce(() => { throw new Error("download failed"); });
  await expect(exportBackup()).rejects.toThrow("download failed");
  expect(db.settings.put).not.toHaveBeenCalled();
});
it("silently cancels the picker without exporting or changing the backup date", async () => {
  const picker = vi.fn().mockRejectedValue(new DOMException("Cancelled", "AbortError"));
  vi.stubGlobal("window", { showSaveFilePicker: picker });
  expect(await exportBackup()).toBe(false);
  expect(picker).toHaveBeenCalledWith(expect.objectContaining({ suggestedName: expect.stringMatching(/\.json$/) }));
  expect(getBackup).not.toHaveBeenCalled();
  expect(downloadBlob).not.toHaveBeenCalled();
  expect(db.settings.put).not.toHaveBeenCalled();
});
it("waits for the writable to close before recording a picker backup", async () => {
  let finish!: () => void;
  const closed = new Promise<void>(resolve => { finish = resolve; });
  const writable = { write: vi.fn().mockResolvedValue(undefined), close: vi.fn(() => closed) };
  vi.stubGlobal("window", { showSaveFilePicker: vi.fn().mockResolvedValue({ createWritable: async () => writable }) });
  vi.mocked(getBackup).mockResolvedValue({ version: 1 } as Awaited<ReturnType<typeof getBackup>>);
  const pending = exportBackup();
  await vi.waitFor(() => expect(writable.close).toHaveBeenCalledOnce());
  expect(writable.write).toHaveBeenCalledWith(expect.any(Blob));
  expect(db.settings.put).not.toHaveBeenCalled();
  finish();
  expect(await pending).toBe(true);
  expect(db.settings.put).toHaveBeenCalledOnce();
  expect(downloadBlob).not.toHaveBeenCalled();
});
it("does not record aborted writes or failed file closes", async () => {
  vi.mocked(getBackup).mockResolvedValue({ version: 1 } as Awaited<ReturnType<typeof getBackup>>);
  const close = vi.fn().mockRejectedValue(new Error("Disk full"));
  const write = vi.fn().mockRejectedValueOnce(new DOMException("Cancelled", "AbortError")).mockResolvedValue(undefined);
  vi.stubGlobal("window", { showSaveFilePicker: vi.fn().mockResolvedValue({ createWritable: async () => ({ write, close }) }) });
  expect(await exportBackup()).toBe(false);
  expect(close).not.toHaveBeenCalled();
  await expect(exportBackup()).rejects.toThrow("Disk full");
  expect(db.settings.put).not.toHaveBeenCalled();
  expect(downloadBlob).not.toHaveBeenCalled();
});
it("falls back to a normal download when the picker is blocked", async () => {
  vi.mocked(getBackup).mockResolvedValue({ version: 1 } as Awaited<ReturnType<typeof getBackup>>);
  vi.stubGlobal("window", { showSaveFilePicker: vi.fn().mockRejectedValue(new DOMException("Blocked", "SecurityError")) });
  expect(await exportBackup()).toBe(true);
  expect(downloadBlob).toHaveBeenCalledOnce();
  expect(db.settings.put).toHaveBeenCalledOnce();
});
