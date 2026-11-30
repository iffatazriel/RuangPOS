import type { ReactNode } from "react";
import type { Settings } from "../lib/logic";

export function ReceiptPaper({ paper, children }: { paper: Settings["receiptPaper"]; children: ReactNode }) {
  const format = paper === "80" || paper === "a4" ? paper : "58";
  const width = format === "a4" ? "100%" : `${format}mm`;
  const printable = format === "a4" ? "100%" : format === "80" ? "72mm" : "48mm";
  const page = format === "a4" ? "size: A4; margin: 12mm;" : `size: ${format}mm 297mm; size: ${format}mm auto; margin: 0;`;
  return <>
    <style media="print">{`@page { ${page} }
      .modal-backdrop:has(.receipt), .modal:has(.receipt) { width: ${width}; max-width: none; }
      .receipt { width: ${printable}; }
    `}</style>
    <div className="receipt" data-paper={format}>{children}</div>
  </>;
}
