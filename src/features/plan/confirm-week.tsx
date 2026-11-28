"use client";

import { useTransition } from "react";
import { useT } from "@/lib/i18n/client";
import { confirmWeek } from "./actions";

/** „Passt so“ im Sonntags-Briefing. */
export function ConfirmWeekButton({ weekStart }: { weekStart: string }) {
  const t = useT();
  const [pending, startTransition] = useTransition();
  return (
    <button type="button" className="btn-primary flex-1" disabled={pending} onClick={() => startTransition(async () => void (await confirmWeek(weekStart)))}>
      {pending ? t("briefing.confirming") : t("briefing.confirm")}
    </button>
  );
}
