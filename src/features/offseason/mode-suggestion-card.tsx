"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { useT } from "@/lib/i18n/client";
import { endOffseason } from "./actions";
import type { ModeSuggestion } from "./suggest";

const KEY = "formpeak:mode-suggestion";
const SNOOZE_DAYS = 14;
const EVENT = "formpeak:mode-suggestion";

function read(): string {
  try {
    return localStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}
function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT, cb);
  };
}

/** Vorschlag zum Season-Wechsel auf dem Start (4.7); „Nicht jetzt“ blendet ihn 14 Tage aus. */
export function ModeSuggestionCard({ kind }: { kind: Exclude<ModeSuggestion, null> }) {
  const t = useT();
  // Auf dem Server ausgeblendet (kein localStorage), im Browser je nach „Nicht jetzt“.
  const raw = useSyncExternalStore(subscribe, read, () => null);
  if (raw === null) return null;
  let saved: { kind: string; until: string } | null = null;
  try {
    saved = raw ? (JSON.parse(raw) as { kind: string; until: string }) : null;
  } catch {}
  if (saved && saved.kind === kind && saved.until > new Date().toISOString()) return null;
  const snooze = () => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ kind, until: new Date(Date.now() + SNOOZE_DAYS * 86_400_000).toISOString() }));
    } catch {}
    window.dispatchEvent(new Event(EVENT));
  };
  return (
    <div className="card flex flex-col gap-2">
      <span className="eyebrow text-xs">{t(`modeSuggestion.${kind}.title`)}</span>
      <p className="text-sm">{t(`modeSuggestion.${kind}.text`)}</p>
      <div className="grid grid-cols-2 gap-2">
        {kind === "start_offseason" ? (
          <Link href="/offseason" className="btn-primary text-center">
            {t("modeSuggestion.start_offseason.cta")}
          </Link>
        ) : (
          <form action={endOffseason} className="contents">
            <button className="btn-primary">{t("modeSuggestion.end_offseason.cta")}</button>
          </form>
        )}
        <button type="button" onClick={snooze} className="btn-secondary">
          {t("modeSuggestion.later")}
        </button>
      </div>
    </div>
  );
}
