interface StorageAccess {
  persisted?: () => Promise<boolean>;
  persist?: () => Promise<boolean>;
  estimate?: () => Promise<StorageEstimate>;
}
export interface StorageInfo {
  supported: boolean;
  persisted: boolean;
  usage?: number;
  quota?: number;
  error?: string;
}
export async function storageInfo(request = false, storage: StorageAccess | undefined = globalThis.navigator?.storage): Promise<StorageInfo> {
  const info: StorageInfo = { supported: typeof storage?.persisted === "function" && typeof storage?.persist === "function", persisted: false };
  try {
    if (info.supported) {
      info.persisted = await storage!.persisted!();
      if (request && !info.persisted) info.persisted = await storage!.persist!();
    }
  } catch { info.error = "Permintaan penyimpanan permanen belum berhasil. Anda bisa mencoba lagi."; }
  try {
    if (typeof storage?.estimate === "function") Object.assign(info, await storage.estimate());
  } catch { info.error ??= "Informasi kapasitas penyimpanan belum dapat dibaca."; }
  return info;
}
export function formatBytes(value?: number) {
  if (value === undefined || !Number.isFinite(value) || value < 0) return "Tidak tersedia";
  const unit = Math.min(3, Math.floor(Math.log(Math.max(1, value)) / Math.log(1024)));
  return `${(value / 1024 ** unit).toLocaleString("id-ID", { maximumFractionDigits: 1 })} ${["B", "KB", "MB", "GB"][unit]}`;
}
