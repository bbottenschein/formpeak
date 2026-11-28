"use client";

import { useActionState, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { saveSeasonPlan, type SeasonState } from "./actions";

/** Saisonplan mit drei Daten: Vorbereitung ab, erstes Pflichtspiel, Season bis. */
export function SeasonForm({ preseasonStart, firstMatch, seasonEnd }: { preseasonStart: string; firstMatch: string; seasonEnd: string }) {
  const t = useT();
  const [open, setOpen] = useState(!firstMatch);
  const [state, action, pending] = useActionState<SeasonState, FormData>(saveSeasonPlan, {});
  if (!open && !state.error) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="self-start text-sm text-muted underline underline-offset-4">
        {t("season.edit")}
      </button>
    );
  }
  const field = (name: string, label: string, value: string, required = false) => (
    <label className="flex items-center justify-between gap-3">
      <span className="text-sm text-muted">{label}</span>
      <input type="date" name={name} defaultValue={value} required={required} className="input w-44 py-1.5" />
    </label>
  );
  return (
    <form action={action} className="flex flex-col gap-3" onSubmit={() => setOpen(false)}>
      {field("preseasonStart", t("season.preseasonStart"), preseasonStart)}
      {field("firstMatch", t("season.firstMatch"), firstMatch, true)}
      {field("seasonEnd", t("season.seasonEnd"), seasonEnd)}
      {state.error && (
        <p role="alert" className="text-sm text-danger">
          {state.error}
        </p>
      )}
      <button disabled={pending} className="btn-secondary">
        {pending ? t("season.saving") : t("season.save")}
      </button>
    </form>
  );
}
