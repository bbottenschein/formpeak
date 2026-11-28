"use client";

import { useFormStatus } from "react-dom";
import { useT } from "@/lib/i18n/client";

export function ReplanButton() {
  const t = useT();
  const { pending } = useFormStatus();
  return (
    <button className="text-sm text-muted underline underline-offset-4 hover:text-foreground disabled:opacity-60" disabled={pending}>
      {pending ? t("plan.replanning") : t("plan.replan")}
    </button>
  );
}
