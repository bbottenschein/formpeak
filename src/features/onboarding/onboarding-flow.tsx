"use client";

import { useActionState, useState } from "react";
import { PushToggle } from "@/features/notifications/push-toggle";
import { Wizard, WizardQuestion } from "@/features/shell/wizard";
import { useT } from "@/lib/i18n/client";
import { completeOnboarding, type OnboardingState } from "./actions";
import { EMPTY_ONBOARDING, type OnboardingInput } from "./schema";

const STEPS = ["training", "match", "baseline", "push"] as const;
/** Mo … So (0 = Sonntag). */
const WEEK = [1, 2, 3, 4, 5, 6, 0] as const;
const INTENSITY = [4, 6, 8] as const;

const chip = (active: boolean) =>
  `h-12 rounded-lg border font-display text-lg font-semibold uppercase transition ${
    active ? "border-primary bg-primary text-primary-foreground" : "border-line bg-surface"
  }`;

/**
 * Geführter Einstieg (docs/MASSNAHMEN.md 4.6) in vier Schritten: Teamtraining, Spiele (oder
 * Off-Season), Startwert gegen den Kaltstart, Push. Danach geht es zum Ziel-Assistenten.
 */
export function OnboardingFlow({ publicKey }: { publicKey: string | null }) {
  const t = useT();
  const [v, setV] = useState<OnboardingInput>(EMPTY_ONBOARDING);
  const [index, setIndex] = useState(0);
  const [state, action, pending] = useActionState<OnboardingState, FormData>(completeOnboarding, {});
  const step = STEPS[index];
  const day = (d: number) => t(`weekdays.short.${d as 0 | 1 | 2 | 3 | 4 | 5 | 6}`);

  return (
    <Wizard
      step={index}
      total={STEPS.length}
      onBack={index > 0 ? () => setIndex((i) => i - 1) : undefined}
      onNext={() => setIndex((i) => i + 1)}
      hideNext={step === "push"}
      nextLabel={step === "baseline" && v.perWeek == null ? t("onboarding.skip") : undefined}
      nextVariant={step === "baseline" && v.perWeek == null ? "secondary" : "primary"}
    >
      {step === "training" && (
        <>
          <WizardQuestion title={t("onboarding.trainingTitle")} note={t("onboarding.trainingNote")} />
          <div className="grid grid-cols-7 gap-1">
            {WEEK.map((d) => {
              const active = v.trainingDays.includes(d);
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setV({ ...v, trainingDays: active ? v.trainingDays.filter((x) => x !== d) : [...v.trainingDays, d] })}
                  className={chip(active)}
                >
                  {day(d)}
                </button>
              );
            })}
          </div>
          {v.trainingDays.length > 0 && (
            <label className="flex items-center justify-between gap-3">
              <span className="text-sm text-muted">{t("onboarding.time")}</span>
              <input type="time" value={v.trainingTime} onChange={(e) => setV({ ...v, trainingTime: e.target.value || "19:00" })} className="input w-32" />
            </label>
          )}
        </>
      )}

      {step === "match" && (
        <>
          <WizardQuestion title={t("onboarding.matchTitle")} />
          <div className={`grid grid-cols-7 gap-1 ${v.offseason ? "opacity-40" : ""}`}>
            {WEEK.map((d) => (
              <button
                key={d}
                type="button"
                disabled={v.offseason}
                aria-pressed={v.matchDay === d}
                onClick={() => setV({ ...v, matchDay: v.matchDay === d ? null : d })}
                className={chip(v.matchDay === d)}
              >
                {day(d)}
              </button>
            ))}
          </div>
          {!v.offseason && v.matchDay != null && (
            <label className="flex items-center justify-between gap-3">
              <span className="text-sm text-muted">{t("onboarding.kickoff")}</span>
              <input type="time" value={v.matchTime} onChange={(e) => setV({ ...v, matchTime: e.target.value || "15:00" })} className="input w-32" />
            </label>
          )}
          <button type="button" aria-pressed={v.offseason} onClick={() => setV({ ...v, offseason: !v.offseason })} className={chip(v.offseason)}>
            {t("onboarding.offseason")}
          </button>
          {!v.offseason && (
            <label className="flex flex-col gap-1">
              <span className="text-sm text-muted">{t("onboarding.ical")}</span>
              <input type="url" inputMode="url" value={v.icalUrl} onChange={(e) => setV({ ...v, icalUrl: e.target.value })} placeholder="https://…" className="input" />
            </label>
          )}
        </>
      )}

      {step === "baseline" && (
        <>
          <WizardQuestion title={t("onboarding.baselineTitle")} hint={t("onboarding.baselineInfo")} />
          <div className="grid grid-cols-7 gap-1">
            {[0, 1, 2, 3, 4, 5, 6].map((n) => (
              <button key={n} type="button" aria-pressed={v.perWeek === n} onClick={() => setV({ ...v, perWeek: n })} className={chip(v.perWeek === n)}>
                {n === 6 ? "6+" : n}
              </button>
            ))}
          </div>
          {v.perWeek != null && v.perWeek > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-sm text-muted">{t("onboarding.intensityTitle")}</span>
              <div className="grid grid-cols-3 gap-2">
                {INTENSITY.map((r) => (
                  <button key={r} type="button" aria-pressed={v.rpe === r} onClick={() => setV({ ...v, rpe: r })} className={chip(v.rpe === r)}>
                    {t(`onboarding.intensity.${r}`)}
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {step === "push" && (
        <form action={action} className="flex flex-col gap-5">
          <input type="hidden" name="payload" value={JSON.stringify(v)} />
          <WizardQuestion title={t("onboarding.pushTitle")} note={t("onboarding.pushNote")} />
          <PushToggle publicKey={publicKey} />
          {state.error && (
            <p role="alert" className="text-sm text-danger">
              {state.error}
            </p>
          )}
          <button disabled={pending} className="btn-primary">
            {pending ? t("onboarding.saving") : v.offseason ? t("onboarding.toOffseason") : t("onboarding.toGoal")}
          </button>
        </form>
      )}
    </Wizard>
  );
}
