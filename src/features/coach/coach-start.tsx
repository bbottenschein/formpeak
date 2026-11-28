"use client";

import { useT } from "@/lib/i18n/client";
import { openCoach } from "./open";

/** Coach › Chat: Einstieg in den Chat mit Beispielfragen (ein Tipp füllt die Frage vor). */
export function CoachStart({ enabled }: { enabled: boolean }) {
  const t = useT();
  if (!enabled) return <p className="card text-sm text-muted">{t("coach.unavailable")}</p>;
  return (
    <div className="flex flex-col gap-3">
      <button type="button" className="btn-primary" onClick={() => openCoach()}>
        {t("coach.open")}
      </button>
      <ul className="flex flex-col divide-y divide-line border-y border-line">
        {[t("coach.example1"), t("coach.example2"), t("coach.example3")].map((q) => (
          <li key={q}>
            <button type="button" onClick={() => openCoach(q)} className="flex w-full items-center justify-between gap-3 py-3 text-left text-sm">
              <span>{q}</span>
              <span aria-hidden className="text-muted">→</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
