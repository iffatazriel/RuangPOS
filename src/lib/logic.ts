import type { PinCredential, PinAttempts } from "./pin";
import { validOptionGroups, validSelections, type OptionGroup, type SelectedOption } from "./options";
import { validShift, type Shift } from "./shifts";

export interface Category {
  id: string;
  name: string;
}
export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  stock: number | null;
  emoji: string;
  active: boolean;
  description?: string;
  photo?: Blob;
  optionGroups?: OptionGroup[];
  minStock?: number;
}
export interface Line {
  productId: string;
  name: string;
  emoji: string;
  price: number;
  qty: number;
  stockDeducted?: boolean;
  selectedOptions?: SelectedOption[];
}
export function stockAfterVoid(stock: number | null, item: Line) {
  return stock !== null && item.stockDeducted ? stock + item.qty : stock;
}
export interface Sale {
  id: string;
  date: string;
  items: Line[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  method: string;
  cash: number;
  voided: boolean;
  customerName?: string;
  bankAccount?: BankAccount;
  taxEnabled?: boolean;
  shiftId?: string;
}
export interface BankAccount {
  id: string;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
}
export const PPN_RATE = 11;
export interface Settings {
  name: string;
  address: string;
  phone: string;
  footer: string;
  taxEnabled: boolean;
  qris?: Blob;
  bankAccounts: BankAccount[];
  pin?: PinCredential;
  pinLock?: PinAttempts;
  lastBackupAt?: string;
  receiptPaper?: "58" | "80" | "a4";
}
export type LegacySettings = Omit<Settings, "taxEnabled" | "bankAccounts"> & {
  taxEnabled?: boolean;
  bankAccounts?: BankAccount[];
  tax?: number;
  taxPercent?: number;
};
export function migrateSettings(settings: LegacySettings): Settings {
  const { tax, taxPercent, ...rest } = settings;
  return {
    ...rest,
    taxEnabled: settings.taxEnabled ?? ((taxPercent ?? tax ?? 0) > 0),
    bankAccounts: settings.bankAccounts ?? [],
  };
}
export interface Backup {
  version: 1;
  products: (Omit<Product, "photo"> & { photo?: string })[];
  categories: Category[];
  sales: Sale[];
  shifts?: Shift[];
  settings: Omit<Settings, "qris" | "pin" | "pinLock" | "lastBackupAt"> & { qris?: string };
}
export function withoutPin<T>(settings: T): Omit<T, "pin" | "pinLock"> {
  const { pin: _pin, pinLock: _lock, ...rest } = settings as T & { pin?: unknown; pinLock?: unknown };
  void _pin; void _lock;
  return rest;
}
export function withoutBackupMetadata<T>(settings: T): Omit<T, "pin" | "pinLock" | "lastBackupAt"> {
  const { pin: _pin, pinLock: _lock, lastBackupAt: _last, ...rest } = settings as T & { pin?: unknown; pinLock?: unknown; lastBackupAt?: unknown };
  void _pin; void _lock; void _last;
  return rest;
}
export const rupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(n);
export const day = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function totals(items: Line[], discount: number, rate: number) {
  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const off = Math.min(subtotal, Math.max(0, Math.round(discount || 0)));
  const tax = Math.round(((subtotal - off) * Math.max(0, rate)) / 100);
  return { subtotal, discount: off, tax, total: subtotal - off + tax };
}
export function stats(sales: Sale[], date: string) {
  const rows = sales.filter((s) => !s.voided && day(new Date(s.date)) === date);
  const revenue = rows.reduce((s, r) => s + r.total, 0);
  const products = new Map<
    string,
    { name: string; emoji: string; qty: number }
  >();
  for (const s of rows)
    for (const i of s.items) {
      const p = products.get(i.productId);
      products.set(i.productId, {
        name: i.name,
        emoji: i.emoji,
        qty: (p?.qty ?? 0) + i.qty,
      });
    }
  return {
    revenue,
    count: rows.length,
    average: rows.length ? Math.round(revenue / rows.length) : 0,
    quantity: rows.flatMap((s) => s.items).reduce((s, i) => s + i.qty, 0),
    top: [...products.values()].sort((a, b) => b.qty - a.qty).slice(0, 5),
  };
}
export function series(sales: Sale[], end: string, length: number) {
  return Array.from({ length }, (_, i) => {
    const d = new Date(end + "T12:00:00");
    d.setDate(d.getDate() - length + 1 + i);
    const date = day(d);
    return { date, value: stats(sales, date).revenue };
  });
}
const obj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object";
const money = (v: unknown): v is number =>
  Number.isSafeInteger(v) && (v as number) >= 0;
export function validPhoto(value: unknown, allowPNG = false): value is string {
  if (
    typeof value !== "string" ||
    value.length > (allowPNG ? 8_000_000 : 4_000_000)
  ) return false;
  const match = /^data:image\/(jpeg|webp|png);base64,([A-Za-z0-9+/]+={0,2})$/.exec(
    value,
  );
  if (!match || match[2].length % 4 !== 0) return false;
  try {
    const bytes = atob(match[2]);
    if (match[1] === "png")
      return allowPNG &&
        bytes.startsWith("\x89PNG\r\n\x1a\n") &&
        bytes.endsWith("IEND\xaeB\x60\x82");
    return match[1] === "jpeg"
      ? bytes.startsWith("\xff\xd8\xff") && bytes.endsWith("\xff\xd9")
      : bytes.startsWith("RIFF") && bytes.slice(8, 12) === "WEBP";
  } catch {
    return false;
  }
}
export function validBankAccount(value: unknown): value is BankAccount {
  if (!obj(value)) return false;
  return ["id", "bankName", "accountNumber", "accountHolder"].every(
    key => typeof value[key] === "string" &&
      value[key].trim().length > 0 && value[key].length <= 100,
  );
}
export function validateBackup(v: unknown): Backup {
  if (
    !obj(v) ||
    v.version !== 1 ||
    !Array.isArray(v.products) ||
    !Array.isArray(v.categories) ||
    !Array.isArray(v.sales) ||
    !obj(v.settings)
  )
    throw new Error("Format cadangan tidak valid.");
  const s = v.settings;
  if (
    ![s.name, s.address, s.phone, s.footer].every(
      (x) => typeof x === "string",
    ) ||
    [s.tax, s.taxPercent].some(rate =>
      rate !== undefined &&
      (typeof rate !== "number" || !Number.isFinite(rate) || rate < 0 || rate > 100),
    ) ||
    (s.taxEnabled !== undefined && typeof s.taxEnabled !== "boolean") ||
    (s.receiptPaper !== undefined && !["58", "80", "a4"].includes(s.receiptPaper as string)) ||
    (s.qris !== undefined && !validPhoto(s.qris, true)) ||
    (s.bankAccounts !== undefined && (
      !Array.isArray(s.bankAccounts) ||
      !s.bankAccounts.every(validBankAccount) ||
      new Set(s.bankAccounts.map(a => a.id)).size !== s.bankAccounts.length
    ))
  )
    throw new Error("Pengaturan tidak valid.");
  if (
    !v.categories.every(
      (c) => obj(c) && typeof c.id === "string" && typeof c.name === "string",
    )
  )
    throw new Error("Kategori tidak valid.");
  if (
    !v.products.every(
      (p) =>
        obj(p) &&
        typeof p.id === "string" &&
        typeof p.name === "string" &&
        typeof p.category === "string" &&
        typeof p.emoji === "string" &&
        typeof p.active === "boolean" &&
        (p.description === undefined || typeof p.description === "string") &&
        (p.photo === undefined || validPhoto(p.photo)) &&
        (p.optionGroups === undefined || validOptionGroups(p.optionGroups)) &&
        (p.minStock === undefined || money(p.minStock)) &&
        money(p.price) &&
        (p.stock === null || money(p.stock)),
    )
  )
    throw new Error("Produk tidak valid.");
  if (
    !v.sales.every(
      (t) =>
        obj(t) &&
        typeof t.id === "string" &&
        typeof t.date === "string" &&
        !isNaN(Date.parse(t.date)) &&
        typeof t.voided === "boolean" &&
        (t.customerName === undefined || (
          typeof t.customerName === "string" &&
          t.customerName.trim().length > 0 && t.customerName.length <= 60
        )) &&
        (t.bankAccount === undefined || validBankAccount(t.bankAccount)) &&
        (t.taxEnabled === undefined || typeof t.taxEnabled === "boolean") &&
        (t.shiftId === undefined || (typeof t.shiftId === "string" && t.shiftId.length > 0)) &&
        ["Tunai", "QRIS", "Transfer"].includes(String(t.method)) &&
        [t.subtotal, t.discount, t.tax, t.total, t.cash].every(money) &&
        Array.isArray(t.items) &&
        t.items.every(
          (i) =>
            obj(i) &&
            typeof i.productId === "string" &&
            typeof i.name === "string" &&
            typeof i.emoji === "string" &&
            money(i.price) &&
            money(i.qty) &&
            (i.selectedOptions === undefined || validSelections(i.selectedOptions)) &&
            (i.stockDeducted === undefined ||
              typeof i.stockDeducted === "boolean") &&
            i.qty > 0,
        ),
    )
  )
    throw new Error("Transaksi tidak valid.");
  const shifts = v.shifts === undefined ? [] : v.shifts;
  const sales = v.sales;
  if (!Array.isArray(shifts) || !shifts.every(validShift) || shifts.filter(s => s.status === "open").length > 1)
    throw new Error("Shift tidak valid.");
  for (const sale of v.sales)
    if (sale.shiftId !== undefined && !shifts.some(s => s.id === sale.shiftId))
      throw new Error("Shift transaksi tidak ditemukan.");
  for (const shift of shifts)
    if (shift.summary?.saleIds.some(id => !sales.some(s => s.id === id && s.shiftId === shift.id)))
      throw new Error("Transaksi ringkasan shift tidak ditemukan.");
  for (const list of [v.products, v.categories, v.sales, shifts])
    if (new Set(list.map((x: { id: string }) => x.id)).size !== list.length)
      throw new Error("ID duplikat dalam cadangan.");
  const { qris, ...settings } = withoutBackupMetadata(s);
  return {
    ...v,
    settings: {
      ...migrateSettings(settings as LegacySettings),
      ...(qris ? { qris } : {}),
    },
  } as unknown as Backup;
}
