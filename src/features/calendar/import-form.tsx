"use client";

import { useActionState } from "react";
import { Info } from "@/features/ui/info";
import { useT } from "@/lib/i18n/client";
import { importCalendar, removeCalendarUrl, type ImportState } from "./actions";

/** Spielplan-Import: Kalender-Link (täglich abgeglichen) oder .ics-Datei. */
export function ImportForm({ url, syncedAt }: { url: string | null; syncedAt: string | null }) {
  const t = useT();
  const [state, action, pending] = useActionState<ImportState, FormData>(importCalendar, {});
  return (
    <div className="card flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="font-display text-lg font-semibold uppercase tracking-wide">{t("calendar.import.title")}</h2>
        <Info title={t("calendar.import.title")}>
          <p>{t("calendar.import.info")}</p>
          <p>{t("calendar.import.infoTypes")}</p>
        </Info>
      </div>
      {url && (
        <div className="flex items-center justify-between gap-2 text-sm">
          <span className="min-w-0 truncate text-muted">
            {t("calendar.import.subscribed")}
            {syncedAt && ` · ${new Date(syncedAt).toLocaleDateString("de-DE")}`}
          </span>
          <form action={removeCalendarUrl}>
            <button className="text-muted underline underline-offset-4">{t("calendar.import.remove")}</button>
          </form>
        </div>
      )}
      <form action={action} className="flex flex-col gap-2">
        <input name="url" type="url" inputMode="url" defaultValue={url ?? ""} placeholder={t("calendar.import.urlPlaceholder")} className="input" />
        <label className="text-xs text-muted">
          {t("calendar.import.orFile")} <input name="file" type="file" accept=".ics,text/calendar" className="mt-1 block w-full text-sm" />
        </label>
        <button disabled={pending} className="btn-secondary">
          {pending ? t("calendar.import.pending") : url ? t("calendar.import.refresh") : t("calendar.import.submit")}
        </button>
      </form>
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      {state.result && <p className="text-sm text-muted">{t("calendar.import.result", state.result)}</p>}
    </div>
  );
}
