import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { Settings } from "../lib/logic";
import { thermalPageHeight, withPrintStyles } from "../lib/printing";

export function ReceiptPaper({ paper, children }: { paper: Settings["receiptPaper"]; children: ReactNode }) {
  const format = paper === "80" || paper === "a4" ? paper : "58";
  const width = format === "a4" ? "100%" : `${format}mm`;
  const printable = format === "a4" ? "100%" : format === "80" ? "72mm" : "48mm";
  const style = useRef<HTMLStyleElement>(null);
  const receipt = useRef<HTMLDivElement>(null);
  const layout = `.modal-backdrop:has(.receipt), .modal:has(.receipt) { width: ${width}; max-width: none; }
    .receipt { width: ${printable}; }`;
  useLayoutEffect(() => {
    if (format === "a4") return;
    const prepare = () => {
      if (!receipt.current || !style.current) return;
      const height = withPrintStyles(() => receipt.current!.getBoundingClientRect().height);
      style.current.textContent = `@page { size: ${format}mm ${thermalPageHeight(height)}mm; margin: 0; } ${layout}`;
    };
    prepare();
    window.addEventListener("beforeprint", prepare);
    return () => window.removeEventListener("beforeprint", prepare);
  }, [format, layout, children]);
  return <>
    <style ref={style} media="print">{`${format === "a4" ? "@page { size: A4; margin: 12mm; }" : ""} ${layout}`}</style>
    <div ref={receipt} className="receipt" data-paper={format}>{children}</div>
  </>;
}
