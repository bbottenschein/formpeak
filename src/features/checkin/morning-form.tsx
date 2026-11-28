"use client";

import { useActionState, useState } from "react";
import { PainPicker } from "@/features/bodymap/pain-picker";
import { Wizard, WizardQuestion } from "@/features/shell/wizard";
import { useT } from "@/lib/i18n/client";
import type { MessageKey } from "@/lib/i18n/translate";
import { saveMorningCheckin, type CheckinState } from "./actions";
import { PulseTimer } from "./pulse-timer";
import { ADVANCE_DELAY_MS, ScaleChoice } from "./scale-choice";
import type { MorningCheckinInput } from "./schema";

type Scale = "sleepQuality" | "energy" | "soreness" | "stress";
type Step = "sleep" | "energy" | "soreness" | "stress" | "restingHr" | "pain";

const SCALE_LABELS: Record<Scale, [MessageKey, MessageKey]> = {
  sleepQuality: ["checkin.scaleSleepQualityLow", "checkin.scaleSleepQualityHigh"],
  energy: ["checkin.scaleEnergyLow", "checkin.scaleEnergyHigh"],
  soreness: ["checkin.scaleSorenessLow", "checkin.scaleSorenessHigh"],
  stress: ["checkin.scaleStressLow", "checkin.scaleStressHigh"],
};

/**
 * Morgen-Check-in in 5 Tipps (docs/MASSNAHMEN.md 4.2): Schlaf (Dauer vorbelegt, Qualität antippen),
 * Energie, Muskelkater, Stress, Schmerz. „Nein, alles gut“ speichert direkt – keine Zusammenfassung.
 * Erholungssignal für die Readiness: HRV aus Apple Health, wenn heute vorhanden – sonst der klassische
 * 10-Sekunden-Ruhepuls (überspringbar). Kam der Ruhepuls schon aus Apple Health, entfällt der Schritt.
 */
export function MorningForm({
  initial,
  pulseFromHealth = null,
  hrvFromHealth = null,
}: {
  initial: MorningCheckinInput;
  pulseFromHealth?: number | null;
  hrvFromHealth?: number | null;
}) {
  const t = useT();
  const [v, setV] = useState<MorningCheckinInput>(initial);
  const [withPulse, setWithPulse] = useState(pulseFromHealth == null && (hrvFromHealth == null || initial.restingHr != null));
  const steps: Step[] = ["sleep", "energy", "soreness", "stress", ...(withPulse ? (["restingHr"] as const) : []), "pain"];
  const [index, setIndex] = useState(0);
  const [startedAt] = useState(() => Date.now());
  const [painOpen, setPainOpen] = useState(initial.pains.length > 0);
  const [state, action, pending] = useActionState<CheckinState, FormData>(saveMorningCheckin, {});
  const step = steps[Math.min(index, steps.length - 1)];
  const next = () => setIndex((i) => Math.min(i + 1, steps.length - 1));

  function pickScale(key: Scale, value: number) {
    setV((prev) => ({ ...prev, [key]: value }));
    setTimeout(next, ADVANCE_DELAY_MS);
  }

  return (
    <Wizard
      step={index}
      total={steps.length}
      onBack={index > 0 ? () => setIndex((i) => i - 1) : undefined}
      onNext={next}
      hideNext={step !== "restingHr"}
      nextLabel={step === "restingHr" && v.restingHr == null ? t("checkin.restingHrSkip") : undefined}
      nextVariant={step === "restingHr" && v.restingHr == null ? "secondary" : "primary"}
    >
      {step === "sleep" && (
        <>
          <WizardQuestion title={t("checkin.q.sleepQuality")} />
          <div className="flex flex-col gap-1">
            <div className="flex items-baseline justify-between">
              <span className="text-sm text-muted">{t("checkin.sleepHours")}</span>
              <output className="font-display text-3xl font-bold tabular-nums">
                {t("checkin.hoursValue", { hours: v.sleepHours.toLocaleString("de-DE") })}
              </output>
            </div>
            <input
              type="range"
              min={3}
              max={12}
              step={0.5}
              value={v.sleepHours}
              onChange={(e) => setV({ ...v, sleepHours: Number(e.target.value) })}
              className="w-full accent-primary"
              aria-label={t("checkin.sleepHours")}
            />
          </div>
          <ScaleChoice
            value={v.sleepQuality}
            onPick={(n) => pickScale("sleepQuality", n)}
            lowLabel={t(SCALE_LABELS.sleepQuality[0])}
            highLabel={t(SCALE_LABELS.sleepQuality[1])}
          />
          {!withPulse && (pulseFromHealth != null || hrvFromHealth != null) && (
            <p className="text-xs text-muted">
              {hrvFromHealth != null ? t("health.hrvFromHealth", { value: hrvFromHealth }) : t("health.fromHealth", { value: pulseFromHealth! })}
            </p>
          )}
        </>
      )}

      {(step === "energy" || step === "soreness" || step === "stress") && (
        <>
          <WizardQuestion title={t(`checkin.q.${step}`)} />
          <ScaleChoice value={v[step]} onPick={(n) => pickScale(step, n)} lowLabel={t(SCALE_LABELS[step][0])} highLabel={t(SCALE_LABELS[step][1])} />
        </>
      )}

      {step === "restingHr" && (
        <>
          <WizardQuestion title={t("checkin.q.restingHr")} hint={t("checkin.restingHrHint")} />
          <PulseTimer compact value={v.restingHr} onChange={(restingHr) => setV({ ...v, restingHr })} />
        </>
      )}

      {step === "pain" && (
        <form action={action} className="flex flex-col gap-4">
          <input type="hidden" name="payload" value={JSON.stringify(v)} />
          <input type="hidden" name="startedAt" value={String(startedAt)} />
          <WizardQuestion title={t("checkin.q.pain")} />
          {painOpen ? (
            <>
              <PainPicker value={v.pains} onChange={(pains) => setV({ ...v, pains })} />
              <button type="submit" disabled={pending} className="btn-primary">
                {pending ? t("checkin.pending") : t("checkin.submit")}
              </button>
            </>
          ) : (
            <div className="flex flex-col gap-2">
              <button type="submit" name="noPain" value="1" disabled={pending} className="btn-primary">
                {pending ? t("checkin.pending") : t("checkin.painNoneButton")}
              </button>
              <button type="button" onClick={() => setPainOpen(true)} disabled={pending} className="btn-secondary">
                {t("checkin.painYes")}
              </button>
            </div>
          )}
          {state.error && (
            <p role="alert" className="text-sm text-danger">
              {state.error}
            </p>
          )}
          {!withPulse && pulseFromHealth == null && hrvFromHealth == null && (
            <button
              type="button"
              onClick={() => {
                setWithPulse(true);
                setIndex(steps.indexOf("pain"));
              }}
              className="self-center text-sm text-muted underline underline-offset-4"
            >
              {t("checkin.addPulse")}
            </button>
          )}
        </form>
      )}
    </Wizard>
  );
}
