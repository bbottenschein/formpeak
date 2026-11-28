"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { formatClock, type RunPlan } from "./prescription";

/**
 * Run-Modus (docs/MASSNAHMEN.md 2.4): ein Lauf nach dem anderen mit großer Anzeige.
 * Sprint: „Lauf geschafft“ → Pause startet. Intervall: Belastung läuft als Countdown, danach Pause.
 * Zeiten laufen über Zeitstempel, stimmen also auch nach Bildschirm aus.
 */
export function RunMode({
  plan,
  done,
  restUntil,
  onDone,
  onRest,
}: {
  plan: RunPlan;
  /** Erledigte Läufe (je Satz). */
  done: boolean[];
  /** Ende der laufenden Pause (Zeitstempel) oder null. */
  restUntil: number | null;
  onDone: (index: number) => void;
  onRest: (seconds: number) => void;
}) {
  const t = useT();
  const current = done.findIndex((d) => !d);
  const finished = current === -1;
  const [workUntil, setWorkUntil] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (workUntil == null) return;
    const tick = () => {
      const n = Date.now();
      setNow(n);
      if (n >= workUntil) {
        navigator.vibrate?.([300, 120, 300]);
        setWorkUntil(null);
        onDone(current);
        if (current < done.length - 1) onRest(plan.restSeconds);
      }
    };
    const id = setInterval(tick, 250);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [workUntil, current, done.length, onDone, onRest, plan.restSeconds]);

  // Während der Pause ist „Lauf geschafft“ gesperrt – volle Erholung zwischen den Läufen.
  useEffect(() => {
    if (restUntil == null) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [restUntil]);
  const resting = restUntil != null && now < restUntil;

  const label = plan.kind === "sprint" ? "training.run.sprint" : "training.run.interval";
  const working = workUntil != null;

  return (
    <div className="flex flex-col gap-4 rounded-xl border border-line p-4">
      <div className="flex items-baseline justify-between">
        <span className="eyebrow">{finished ? t("training.run.allDone") : t(label, { n: current + 1, total: done.length })}</span>
        <span className="text-sm text-muted">{t("training.run.rest", { time: formatClock(plan.restSeconds) })}</span>
      </div>
      <div className="flex gap-1" aria-hidden>
        {done.map((d, i) => (
          <span key={i} className={`h-2 flex-1 rounded-full ${d ? "bg-primary" : i === current ? "bg-foreground/60" : "bg-line"}`} />
        ))}
      </div>
      {working && (
        <p className="text-center font-display text-6xl font-bold tabular-nums" role="timer" aria-live="polite">
          {formatClock(Math.max(0, Math.round((workUntil - now) / 1000)))}
        </p>
      )}
      {!finished && !working && (
        <button
          type="button"
          disabled={resting}
          className="btn-primary h-16 text-xl disabled:opacity-50"
          onClick={() => {
            if (plan.kind === "interval" && plan.workSeconds) {
              setNow(Date.now());
              setWorkUntil(Date.now() + plan.workSeconds * 1000);
              return;
            }
            onDone(current);
            if (current < done.length - 1) onRest(plan.restSeconds);
          }}
        >
          {plan.kind === "sprint" ? t("training.run.sprintDone") : t("training.run.start")}
        </button>
      )}
      {working && (
        <button
          type="button"
          className="btn-secondary"
          onClick={() => {
            setWorkUntil(null);
            onDone(current);
            if (current < done.length - 1) onRest(plan.restSeconds);
          }}
        >
          {t("training.run.stopEarly")}
        </button>
      )}
    </div>
  );
}
