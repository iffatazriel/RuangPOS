import { useState } from "react";
import { Download } from "lucide-react";
import { useData } from "../hooks/useData";
import { backupDate, exportBackup } from "../lib/backup";

export function LastBackup() {
  const { settings } = useData();
  return <p className="notice">Backup terakhir: {backupDate(settings.lastBackupAt)}</p>;
}
export function BackupButton({ label = "Backup sekarang" }: { label?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  return <div className="backup-export">
    <button disabled={busy} onClick={async () => {
      setBusy(true); setError(""); setDone(false);
      try { await exportBackup(); setDone(true); }
      catch (error) { setError("Gagal backup: " + (error as Error).message); }
      finally { setBusy(false); }
    }}><Download size={17} />{busy ? "Menyiapkan cadangan…" : label}</button>
    {error && <p className="error" role="alert">{error}</p>}
    {done && <p className="notice" role="status">Unduhan cadangan dimulai.</p>}
  </div>;
}
