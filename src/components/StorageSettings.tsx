import { useEffect, useState } from "react";
import { formatBytes, storageInfo, type StorageInfo } from "../lib/storage";

export function StorageSettings() {
  const [info, setInfo] = useState<StorageInfo | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    void storageInfo().then(result => { if (active) setInfo(result); });
    return () => { active = false; };
  }, []);
  return <section className="panel">
    <h2>Penyimpanan</h2>
    <p role="status">{!info ? "Memeriksa penyimpanan…" : !info.supported ? "Tidak didukung" : info.persisted ? "Permanen ✓" : "Belum permanen"}</p>
    <p className="notice">Terpakai: {formatBytes(info?.usage)} / Kuota: {formatBytes(info?.quota)}</p>
    {info?.supported && !info.persisted && <button disabled={busy} onClick={async () => {
      setBusy(true);
      try { setInfo(await storageInfo(true)); }
      finally { setBusy(false); }
    }}>{busy ? "Meminta…" : "Minta penyimpanan permanen"}</button>}
    <p className="notice">Jika belum diberikan, coba instal RuangPOS sebagai PWA atau gunakan secara rutin. Chrome lebih mudah memberi izin pada aplikasi terpasang atau situs yang sering digunakan. Penyimpanan permanen membantu mencegah penghapusan otomatis, bukan pengganti backup; menghapus data browser tetap menghapus data usaha.</p>
    {info?.error && <p role="alert" className="error">{info.error}</p>}
  </section>;
}
