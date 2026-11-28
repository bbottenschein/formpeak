"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { Info } from "@/features/ui/info";
import { useT } from "@/lib/i18n/client";
import { recordTestResult, type TestResultState } from "./actions";
import { bestAttempt, estimateFps, frameUncertainty, isPlausible, measureResult, type VideoTest } from "./video-measure";

const FPS_CHOICES = [30, 60, 120, 240] as const;
const num = (n: number, digits = 2) => n.toLocaleString("de-DE", { minimumFractionDigits: digits, maximumFractionDigits: digits });

type VideoWithFrames = HTMLVideoElement & {
  requestVideoFrameCallback?: (cb: (now: number, meta: { mediaTime: number }) => void) => number;
};

/**
 * Messen mit dem Handy (docs/MASSNAHMEN.md B1): Video wählen oder aufnehmen, Bild für Bild zu den
 * zwei Momenten springen und markieren. Das Video bleibt auf dem Gerät – hochgeladen wird nur das
 * Ergebnis. Bis zu drei Versuche, gespeichert wird der beste.
 */
export function VideoMeasureFlow({ test, testId, unit }: { test: VideoTest; testId: string | null; unit: string }) {
  const t = useT();
  const video = useRef<VideoWithFrames>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [fps, setFps] = useState(30);
  const [fpsDetected, setFpsDetected] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [start, setStart] = useState<number | null>(null);
  const [end, setEnd] = useState<number | null>(null);
  const [attempts, setAttempts] = useState<number[]>([]);
  const action = testId ? recordTestResult.bind(null, testId) : async () => ({}) as TestResultState;
  const [state, save, pending] = useActionState<TestResultState, FormData>(action, {});

  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  // Bildrate erkennen: kurz stumm abspielen und die Zeitstempel der Bilder sammeln.
  const detectFps = () => {
    const v = video.current;
    if (!v?.requestVideoFrameCallback) return;
    const times: number[] = [];
    const collect = (_: number, meta: { mediaTime: number }) => {
      times.push(meta.mediaTime);
      if (times.length < 24 && !v.paused) v.requestVideoFrameCallback!(collect);
      else {
        v.pause();
        v.currentTime = 0;
        const f = estimateFps(times);
        if (f) {
          setFps(f);
          setFpsDetected(true);
        }
      }
    };
    v.muted = true;
    v.requestVideoFrameCallback(collect);
    v.play().catch(() => {});
  };

  const seek = (to: number) => {
    const v = video.current;
    if (!v) return;
    const clamped = Math.max(0, Math.min(duration || v.duration || 0, to));
    v.currentTime = clamped;
    setTime(clamped);
  };
  const step = (frames: number) => seek(time + frames / fps);

  const result = start != null && end != null ? measureResult(test, start, end) : null;
  const best = bestAttempt(test, attempts);
  const isJump = test === "cmj";
  const fmt = (v: number) => (isJump ? num(v, 1) : num(v, 2));

  return (
    <div className="flex flex-col gap-5">
      {!url ? (
        <>
          <div className="card flex flex-col gap-2">
            <p className="font-display text-lg font-semibold uppercase tracking-wide">{t("measure.setupTitle")}</p>
            <p className="text-sm">{t(`measure.setup.${isJump ? "cmj" : "sprint"}`)}</p>
          </div>
          <label className="btn-primary cursor-pointer text-center">
            {t("measure.pick")}
            <input
              type="file"
              accept="video/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setUrl(URL.createObjectURL(f));
              }}
            />
          </label>
          <p className="text-xs text-muted">{t("measure.privacy")}</p>
        </>
      ) : (
        <>
          <video
            ref={video}
            src={url}
            playsInline
            muted
            preload="auto"
            className="w-full rounded-xl border border-line bg-black"
            onLoadedMetadata={(e) => {
              setDuration(e.currentTarget.duration);
              detectFps();
            }}
            onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
          />
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={1 / fps}
            value={time}
            onChange={(e) => seek(Number(e.target.value))}
            className="w-full accent-primary"
            aria-label={t("measure.scrub")}
          />
          <div className="grid grid-cols-4 gap-2">
            {[-10, -1, 1, 10].map((n) => (
              <button key={n} type="button" className="btn-secondary px-2 py-2 text-sm" onClick={() => step(n)}>
                {n > 0 ? `+${n}` : n}
              </button>
            ))}
          </div>
          <div className="flex items-center justify-between gap-2 text-sm">
            <span className="tabular-nums text-muted">
              {num(time, 3)} s · {fps} {t("measure.fps")}
              {fpsDetected ? ` (${t("measure.detected")})` : ""}
            </span>
            {!fpsDetected && (
              <span className="flex gap-1">
                {FPS_CHOICES.map((f) => (
                  <button key={f} type="button" aria-pressed={fps === f} onClick={() => setFps(f)} className={`rounded-md border px-2 py-1 text-xs ${fps === f ? "border-primary" : "border-line"}`}>
                    {f}
                  </button>
                ))}
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button type="button" className={start != null ? "btn-secondary" : "btn-primary"} onClick={() => setStart(time)}>
              {t(`measure.markStart.${isJump ? "cmj" : "sprint"}`)}
              {start != null && <span className="block text-xs font-normal normal-case">{num(start, 3)} s</span>}
            </button>
            <button type="button" className={start != null && end == null ? "btn-primary" : "btn-secondary"} onClick={() => setEnd(time)}>
              {t(`measure.markEnd.${isJump ? "cmj" : "sprint"}`)}
              {end != null && <span className="block text-xs font-normal normal-case">{num(end, 3)} s</span>}
            </button>
          </div>

          {result != null && (
            <div className="card flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-display text-4xl font-bold tabular-nums">
                  {fmt(result)} <span className="text-lg text-muted">{unit}</span>
                </span>
                <Info title={t("measure.accuracyTitle")}>
                  <p>{t("measure.accuracy", { value: num(frameUncertainty(fps), 3) })}</p>
                  <p>{t(`measure.method.${isJump ? "cmj" : "sprint"}`)}</p>
                </Info>
              </div>
              {!isPlausible(test, result) && <p className="text-sm text-light-yellow">{t("measure.implausible")}</p>}
              <button
                type="button"
                className="btn-secondary"
                disabled={attempts.length >= 3}
                onClick={() => {
                  setAttempts([...attempts, result]);
                  setStart(null);
                  setEnd(null);
                }}
              >
                {t("measure.addAttempt", { n: attempts.length + 1 })}
              </button>
            </div>
          )}

          {attempts.length > 0 && (
            <div className="flex flex-col gap-2">
              <p className="text-sm text-muted">
                {t("measure.attempts")}: {attempts.map(fmt).join(" · ")} {unit}
              </p>
              {testId ? (
                <form action={save} className="flex flex-col gap-2">
                  <input type="hidden" name="value" value={String(best)} />
                  <button disabled={pending || state.ok} className="btn-primary">
                    {state.ok ? t("measure.saved") : t("measure.save", { value: fmt(best!), unit })}
                  </button>
                </form>
              ) : (
                <p className="text-sm text-muted">{t("measure.noTest")}</p>
              )}
              {state.error && <p className="text-sm text-danger">{state.error}</p>}
              {state.ok && (
                <Link href="/goals" className="btn-secondary text-center">
                  {t("measure.back")}
                </Link>
              )}
            </div>
          )}

          <label className="cursor-pointer self-start text-sm text-muted underline underline-offset-4">
            {t("measure.otherVideo")}
            <input
              type="file"
              accept="video/*"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  setUrl(URL.createObjectURL(f));
                  setStart(null);
                  setEnd(null);
                  setFpsDetected(false);
                }
              }}
            />
          </label>
        </>
      )}
    </div>
  );
}
