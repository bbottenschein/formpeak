"use client";

import Link from "next/link";
import { useRef } from "react";
import { startGymSession } from "@/features/log/actions";
import { useT } from "@/lib/i18n/client";

/**
 * „+“ als Schnell-Blatt von unten (docs/MASSNAHMEN.md 4.5): Check-in, Feedback nachtragen,
 * Gym-Einheit, Einheit eintragen, Körpermaße – ein Tipp, kein eigener Bereich.
 */
export function QuickSheet({ active }: { active: boolean }) {
  const t = useT();
  const ref = useRef<HTMLDialogElement>(null);
  const close = () => ref.current?.close();
  const row = "flex items-center justify-between gap-3 py-3.5 text-left";
  const title = "font-display text-lg font-semibold uppercase tracking-wide";
  return (
    <>
      <button
        type="button"
        aria-label={t("nav.log")}
        aria-current={active ? "page" : undefined}
        onClick={() => ref.current?.showModal()}
        className="my-1.5 flex size-12 items-center justify-center rounded-full bg-primary font-display text-3xl font-bold leading-none text-primary-foreground"
      >
        +
      </button>
      <dialog
        ref={ref}
        onClick={(e) => e.target === ref.current && close()}
        className="m-0 mt-auto w-full max-w-none border-t border-line bg-surface p-0 text-foreground backdrop:bg-black/60"
      >
        <div className="mx-auto flex max-w-lg flex-col px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-4">
          <div className="flex items-center justify-between pb-2">
            <p className="eyebrow">{t("log.title")}</p>
            <button type="button" onClick={close} aria-label={t("common.close")} className="text-muted hover:text-foreground">
              ✕
            </button>
          </div>
          <nav className="flex flex-col divide-y divide-line border-y border-line">
            <Link href="/checkin" onClick={close} className={row}>
              <span className={title}>{t("log.morning")}</span>
              <span aria-hidden className="text-muted">→</span>
            </Link>
            <Link href="/log" onClick={close} className={row}>
              <span className={title}>{t("log.feedbackShort")}</span>
              <span aria-hidden className="text-muted">→</span>
            </Link>
            <form action={startGymSession} onSubmit={close}>
              <button className={`${row} w-full`}>
                <span className={title}>{t("log.gym")}</span>
                <span aria-hidden className="text-muted">→</span>
              </button>
            </form>
            <Link href="/sessions/new" onClick={close} className={row}>
              <span className="flex flex-col">
                <span className={title}>{t("log.plan")}</span>
                <span className="text-xs text-muted">{t("log.planHint")}</span>
              </span>
              <span aria-hidden className="text-muted">→</span>
            </Link>
            <Link href="/log#body" onClick={close} className={row}>
              <span className={title}>{t("log.body")}</span>
              <span aria-hidden className="text-muted">→</span>
            </Link>
          </nav>
        </div>
      </dialog>
    </>
  );
}
