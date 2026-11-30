import { expect, it, vi } from "vitest";
import { formatBytes, storageInfo } from "./storage";

it("requests persistence only when supported and not already granted", async () => {
  const persist = vi.fn().mockResolvedValue(true);
  const storage = { persisted: async () => false, persist, estimate: async () => ({ usage: 1024, quota: 4096 }) };
  expect(await storageInfo(true, storage)).toMatchObject({ supported: true, persisted: true, usage: 1024, quota: 4096 });
  expect(persist).toHaveBeenCalledOnce();
  await storageInfo(true, { ...storage, persisted: async () => true });
  await storageInfo(false, storage);
  expect(persist).toHaveBeenCalledOnce();
});
it("handles unsupported, denied and rejected storage APIs", async () => {
  expect(await storageInfo(true, {})).toEqual({ supported: false, persisted: false });
  expect(await storageInfo(true, { persisted: async () => false, persist: async () => false })).toEqual({ supported: true, persisted: false });
  const reject = async () => { throw new Error("Denied"); };
  expect(await storageInfo(true, { persisted: reject, persist: reject, estimate: reject })).toMatchObject({ persisted: false, error: expect.any(String) });
  expect(await storageInfo(true, { persisted: async () => false, persist: reject })).toMatchObject({ persisted: false, error: expect.any(String) });
});
it("formats usage, empty and invalid capacity values", () => {
  expect(formatBytes(0)).toBe("0 B");
  expect(formatBytes(1536)).toBe("1,5 KB");
  expect(formatBytes(1024 ** 3)).toBe("1 GB");
  for (const value of [undefined, NaN, -1]) expect(formatBytes(value)).toBe("Tidak tersedia");
});
