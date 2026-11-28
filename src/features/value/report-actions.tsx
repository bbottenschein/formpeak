"use client";

import { useState } from "react";
import { useT } from "@/lib/i18n/client";

/** Teilen (Web Share, sonst in die Zwischenablage) und als PDF sichern (Drucken). */
export function ReportActions({ text }: { text: string }) {
  const t = useT();
  const [copied, setCopied] = useState(false);
  return (
    <div className="grid grid-cols-2 gap-2 print:hidden">
      <button
        type="button"
        className="btn-primary"
        onClick={async () => {
          try {
            if (navigator.share) await navigator.share({ title: "FormPeak.", text });
            else {
              await navigator.clipboard.writeText(text);
              setCopied(true);
            }
          } catch {
            // abgebrochen
          }
        }}
      >
        {copied ? t("report.copied") : t("report.share")}
      </button>
      <button type="button" className="btn-secondary" onClick={() => window.print()}>
        {t("report.pdf")}
      </button>
    </div>
  );
}
