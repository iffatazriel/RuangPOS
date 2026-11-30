import { useEffect, useState } from "react";
import { useData } from "../hooks/useData";
import { shouldRemindBackup } from "../lib/backup";
import { day } from "../lib/logic";
import { BackupButton, LastBackup } from "./BackupButton";

const key = "ruangpos-backup-dismissed";
export function BackupReminder() {
  const { settings, sales } = useData();
  const [now, setNow] = useState(() => new Date());
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(key); } catch { return null; }
  });
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);
  if (dismissed === day(now) || !shouldRemindBackup(now, settings.lastBackupAt, sales.length > 0)) return null;
  return <section className="panel backup-reminder" aria-label="Pengingat backup">
    <div><h2>Jangan lupa cadangkan data usaha</h2><LastBackup /><p className="notice">Simpan cadangan JSON secara berkala agar data dapat dipulihkan jika perangkat atau data browser hilang.</p></div>
    <div className="actions"><BackupButton /><button onClick={() => {
      const today = day(new Date());
      setDismissed(today);
      try { localStorage.setItem(key, today); } catch { /* Storage may be unavailable. */ }
    }}>Ingatkan besok</button></div>
  </section>;
}
