"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { quickFeedback } from "@/features/sessions/actions";
import { useT } from "@/lib/i18n/client";

/** Spielminuten zum Antippen (gerundet reicht für Ausgleich und Sprint-Dosis). */
const MINUTES = [0, 15, 30, 45, 60, 75, 90] as const;

/**
 * RPE einer Einheit mit einem Tipp nachtragen (aus der Übersicht). Bei Spielen zuerst die
 * Spielminuten – daraus entscheidet die App über Ausgleich oder Recovery am Tag danach.
 */
export function QuickFeedback({
  sessionId,
  title,
  meta,
  isMatch = false,
  doneHref,
}: {
  sessionId: string;
  title: string;
  meta: string;
  isMatch?: boolean;
  /** Nach dem Speichern dorthin (Feedback aus der Push-Meldung). */
  doneHref?: string;
}) {
  const t = useT();
  const router = useRouter();
  const [minutes, setMinutes] = useState<number | null>(null);
  // Eigene Spielnote (B2 „Deine Muster“); 0 Minuten = nicht gespielt → keine Note.
  const [rating, setRating] = useState<number | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const needRating = isMatch && minutes != null && minutes > 0 && rating == null;
  const needMinutes = (isMatch && minutes == null) || needRating;

  function pick(rpe: number) {
    setPicked(rpe);
    startTransition(async () => {
      const res = await quickFeedback(sessionId, rpe, isMatch ? minutes : null, isMatch ? rating : null);
      setSaved(res.ok);
      if (res.ok && doneHref) setTimeout(() => router.push(doneHref), 900);
    });
  }

  const chip = (active: boolean) =>
    `h-10 rounded-md border font-display text-base font-semibold disabled:opacity-70 ${
      active ? "border-primary bg-primary text-primary-foreground" : "border-line bg-surface"
    }`;

  return (
    <div className="card flex flex-col gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <div>
          <p className="font-display text-lg font-semibold uppercase tracking-wide">{title}</p>
          <p className="text-xs text-muted">{meta}</p>
        </div>
        <Link href={`/sessions/${sessionId}`} aria-label={t("overview.feedbackDetails")} className="text-muted hover:text-foreground">
          →
        </Link>
      </div>
      {isMatch && (
        <>
          <p className="eyebrow text-xs">{t("overview.minutesHint")}</p>
          <div className="grid grid-cols-7 gap-1" role="radiogroup" aria-label={t("overview.minutesHint")}>
            {MINUTES.map((m) => (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={minutes === m}
                disabled={pending || saved}
                onClick={() => setMinutes(m)}
                className={chip(minutes === m)}
              >
                {m}
              </button>
            ))}
          </div>
        </>
      )}
      {isMatch && minutes != null && minutes > 0 && (
        <>
          <p className="eyebrow text-xs">{t("overview.ratingHint")}</p>
          <div className="grid grid-cols-5 gap-1" role="radiogroup" aria-label={t("overview.ratingHint")}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={rating === n}
                disabled={pending || saved}
                onClick={() => setRating(n)}
                className={chip(rating === n)}
              >
                {n}
              </button>
            ))}
          </div>
          <div className="flex justify-between text-xs text-muted">
            <span>{t("overview.ratingLow")}</span>
            <span>{t("overview.ratingHigh")}</span>
          </div>
        </>
      )}
      {!needMinutes && (
        <>
          <p className="eyebrow text-xs">{t("overview.rpeHint")}</p>
          <div className="grid grid-cols-11 gap-1" role="radiogroup" aria-label="RPE">
            {Array.from({ length: 11 }, (_, n) => n).map((n) => (
              <button
                key={n}
                type="button"
                role="radio"
                aria-checked={picked === n}
                disabled={pending || saved}
                onClick={() => pick(n)}
                className={chip(picked === n)}
              >
                {n}
              </button>
            ))}
          </div>
        </>
      )}
      {saved && <p className="text-sm text-muted">{t("overview.feedbackSaved")}</p>}
    </div>
  );
}
