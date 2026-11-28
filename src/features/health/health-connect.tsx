"use client";

import { useState, useTransition } from "react";
import { Info } from "@/features/ui/info";
import { useT } from "@/lib/i18n/client";
import { createHealthToken, revokeHealthToken } from "./actions";

function Copy({ value, label }: { value: string; label: string }) {
  const t = useT();
  const [done, setDone] = useState(false);
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted">{label}</span>
      <div className="flex gap-2">
        <code className="min-w-0 flex-1 truncate rounded-md border border-line bg-surface-raised px-2 py-1.5 text-xs">{value}</code>
        <button
          type="button"
          className="btn-secondary shrink-0 px-3 py-1.5 text-sm"
          onClick={() => navigator.clipboard?.writeText(value).then(() => setDone(true), () => {})}
        >
          {done ? t("health.copied") : t("health.copy")}
        </button>
      </div>
    </div>
  );
}

/**
 * Apple Health / FitDays verbinden (docs/MASSNAHMEN.md S5): persönliches Token für einen iPhone-
 * Kurzbefehl, der morgens Ruhepuls, Schlaf und Gewicht schickt. Das Token erscheint nur einmal.
 */
export function HealthConnect({ connected, lastUsed, apiUrl }: { connected: boolean; lastUsed: string | null; apiUrl: string }) {
  const t = useT();
  const [token, setToken] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const create = () =>
    start(async () => {
      const res = await createHealthToken();
      if (res.token) setToken(res.token);
    });

  return (
    <div className="card flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <span className="font-display text-lg font-semibold uppercase tracking-wide">{t("health.title")}</span>
        <Info title={t("health.title")}>
          <p>{t("health.info")}</p>
          <p>{t("health.privacy")}</p>
        </Info>
      </div>

      {token ? (
        <>
          <p className="text-sm">{t("health.tokenOnce")}</p>
          <Copy value={apiUrl} label={t("health.url")} />
          <Copy value={`Bearer ${token}`} label={t("health.header")} />
          <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm">
            {(["fitdays", "automation", "samples", "request", "test"] as const).map((k) => (
              <li key={k}>{t(`health.steps.${k}`)}</li>
            ))}
          </ol>
          <p className="text-xs text-muted">{t("health.jsonHint")}</p>
        </>
      ) : connected ? (
        <p className="text-sm text-muted">{lastUsed ? t("health.lastUsed", { date: new Date(lastUsed).toLocaleString("de-DE", { dateStyle: "short", timeStyle: "short" }) }) : t("health.waiting")}</p>
      ) : (
        <p className="text-sm text-muted">{t("health.intro")}</p>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={pending} onClick={create} className={connected || token ? "btn-secondary" : "btn-primary"}>
          {connected || token ? t("health.reconnect") : t("health.connect")}
        </button>
        {(connected || token) && (
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                await revokeHealthToken();
                setToken(null);
              })
            }
            className="text-sm text-muted underline underline-offset-4"
          >
            {t("health.disconnect")}
          </button>
        )}
      </div>
    </div>
  );
}
