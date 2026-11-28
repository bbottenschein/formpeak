"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { startAbsence, type AbsenceState } from "./actions";

const REASONS = ["sick", "injured", "away"] as const;

/** „Pause eintragen“ als Blatt von unten: Grund, ab wann, optional bis wann. */
export function AbsenceSheet({ today, label, variant = "link" }: { today: string; label: string; variant?: "link" | "button" }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState<(typeof REASONS)[number]>("sick");
  const [state, action, pending] = useActionState<AbsenceState, FormData>(startAbsence, {});
  useEffect(() => {
    if (state.ok) ref.current?.close();
  }, [state]);
  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className={variant === "button" ? "btn-secondary" : "self-start text-sm text-muted underline underline-offset-4"}
      >
        {label}
      </button>
      <dialog
        ref={ref}
        onClick={(e) => e.target === ref.current && ref.current?.close()}
        className="m-0 mt-auto w-full max-w-none border-t border-line bg-surface p-0 text-foreground backdrop:bg-black/60"
      >
        <form action={action} className="mx-auto flex max-w-lg flex-col gap-4 px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-4">
          <p className="font-display text-xl font-semibold">{t("absence.title")}</p>
          <input type="hidden" name="reason" value={reason} />
          <div className="grid grid-cols-3 gap-2">
            {REASONS.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={reason === r}
                onClick={() => setReason(r)}
                className={`h-12 rounded-lg border font-display text-lg font-semibold uppercase ${
                  reason === r ? "border-primary bg-primary text-primary-foreground" : "border-line bg-surface"
                }`}
              >
                {t(`absence.reason.${r}`)}
              </button>
            ))}
          </div>
          <p className="text-sm text-muted">{t(`absence.hint.${reason}`)}</p>
          <label className="flex items-center justify-between gap-3">
            <span className="text-sm text-muted">{t("absence.from")}</span>
            <input type="date" name="from" defaultValue={today} className="input w-44 py-1.5" />
          </label>
          <label className="flex items-center justify-between gap-3">
            <span className="text-sm text-muted">{t("absence.until")}</span>
            <input type="date" name="until" className="input w-44 py-1.5" />
          </label>
          {state.error && (
            <p role="alert" className="text-sm text-danger">
              {state.error}
            </p>
          )}
          <button disabled={pending} className="btn-primary">
            {pending ? t("absence.saving") : t("absence.save")}
          </button>
        </form>
      </dialog>
    </>
  );
}
