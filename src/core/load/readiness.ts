import { LOAD_CONFIG, type LoadConfig } from "./config";
import type { MorningCheckin } from "./types";

export type ReadinessFactor = keyof LoadConfig["readiness"]["weights"];

export interface ReadinessResult {
  /** 0–100, gerundet. */
  score: number;
  /** Normierte Teilwerte 0–100 (null = nicht verfügbar). */
  factors: Record<ReadinessFactor, number | null>;
  /** Ruhepuls-Basis (Mittel der letzten Messungen), null ohne genug Messungen. */
  restingHrBaseline: number | null;
  /** HRV-Basis in ms (aus dem ln-Mittel), null ohne genug Werte. */
  hrvBaseline: number | null;
}

/** HRV des Tages und frühere Werte (ms, chronologisch, ohne heute) – aus Apple Health. */
export interface HrvInput {
  today: number | null;
  previous: number[];
}

export interface HrvBaseline {
  /** Mittel der ln-Werte. */
  mean: number;
  /** Streuung der ln-Werte (mit Untergrenze). */
  sd: number;
}

/** HRV-Basis: ln-Mittel der letzten 7 Werte, SD aus bis zu 30 Werten; erst ab 4 Werten. */
export function hrvBaseline(previous: number[], config: LoadConfig = LOAD_CONFIG): HrvBaseline | null {
  const { baselineSize, minMeasurements, sdWindow, minSd } = config.readiness.hrv;
  const logs = previous.filter((v) => v > 0).map(Math.log);
  if (logs.length < minMeasurements) return null;
  const recent = logs.slice(-baselineSize);
  const mean = recent.reduce((a, b) => a + b, 0) / recent.length;
  const window = logs.slice(-sdWindow);
  const m = window.reduce((a, b) => a + b, 0) / window.length;
  const sd = Math.sqrt(window.reduce((a, x) => a + (x - m) ** 2, 0) / Math.max(1, window.length - 1));
  return { mean, sd: Math.max(sd, minSd) };
}

/**
 * Teilwert HRV: bis 0,5 SD unter der Basis kein Abzug (normale Schwankung), ab 2 SD darunter null
 * Punkte, linear dazwischen. Höhere HRV ist kein Abzug.
 */
export function hrvScore(hrvMs: number, baseline: HrvBaseline, config: LoadConfig = LOAD_CONFIG): number {
  const { swcSd, zeroAtSd } = config.readiness.hrv;
  const z = (Math.log(hrvMs) - baseline.mean) / baseline.sd;
  if (z >= -swcSd) return 100;
  if (z <= -zeroAtSd) return 0;
  return ((z + zeroAtSd) / (zeroAtSd - swcSd)) * 100;
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** 1–5 → 0–100, 5 = gut. */
const scale = (v: number) => clamp01((v - 1) / 4) * 100;
/** 1–5 → 0–100, 1 = gut (Muskelkater, Stress). */
const scaleInverse = (v: number) => clamp01((5 - v) / 4) * 100;

/** Teilwert Schlafdauer: ≤ 5 h = 0, ≥ 8 h = 100, linear dazwischen. */
export function sleepDurationScore(hours: number, config: LoadConfig = LOAD_CONFIG): number {
  const { sleepZeroHours, sleepFullHours } = config.readiness;
  return clamp01((hours - sleepZeroHours) / (sleepFullHours - sleepZeroHours)) * 100;
}

/** Teilwert Ruhepuls: erst ab +8 Abweichung Abzug, ab +20 null Punkte. Niedriger ist kein Abzug. */
export function restingHrScore(
  restingHr: number,
  baseline: number,
  config: LoadConfig = LOAD_CONFIG,
): number {
  const { toleranceBpm, zeroAtBpm } = config.readiness.restingHr;
  const delta = restingHr - baseline;
  if (delta < toleranceBpm) return 100;
  if (delta >= zeroAtBpm) return 0;
  return ((zeroAtBpm - delta) / (zeroAtBpm - toleranceBpm)) * 100;
}

/** Basis = Mittel der letzten 7 Messungen vor heute, erst ab 3 Messungen. */
export function restingHrBaseline(
  previous: number[],
  config: LoadConfig = LOAD_CONFIG,
): number | null {
  const { baselineSize, minMeasurements } = config.readiness.restingHr;
  const recent = previous.slice(-baselineSize);
  if (recent.length < minMeasurements) return null;
  return recent.reduce((a, b) => a + b, 0) / recent.length;
}

/**
 * Readiness-Score aus dem Morgen-Check-in (SPEC 4.3).
 * `previousRestingHr`: frühere Ruhepuls-Messungen, chronologisch, ohne heute.
 * `hrv`: HRV aus Apple Health. Ist sie heute da, ersetzt sie den Ruhepuls (genaueres Signal);
 * sonst zählt der 10-Sekunden-Ruhepuls.
 * Fehlt ein Wert oder dessen Basis, werden die übrigen Gewichte anteilig hochskaliert.
 */
export function computeReadiness(
  checkin: MorningCheckin,
  previousRestingHr: number[],
  config: LoadConfig = LOAD_CONFIG,
  hrv: HrvInput = { today: null, previous: [] },
): ReadinessResult {
  const baseline = restingHrBaseline(previousRestingHr, config);
  const hrvBase = hrvBaseline(hrv.previous, config);
  const hrvValue = hrv.today != null && hrv.today > 0 && hrvBase ? hrvScore(hrv.today, hrvBase, config) : null;
  const factors: Record<ReadinessFactor, number | null> = {
    sleepDuration: sleepDurationScore(checkin.sleepHours, config),
    sleepQuality: scale(checkin.sleepQuality),
    energy: scale(checkin.energy),
    soreness: scaleInverse(checkin.soreness),
    stress: scaleInverse(checkin.stress),
    restingHr:
      hrvValue == null && checkin.restingHr != null && baseline != null
        ? restingHrScore(checkin.restingHr, baseline, config)
        : null,
    hrv: hrvValue,
  };

  let weighted = 0;
  let totalWeight = 0;
  for (const key of Object.keys(factors) as ReadinessFactor[]) {
    const value = factors[key];
    if (value == null) continue;
    const weight = config.readiness.weights[key];
    weighted += value * weight;
    totalWeight += weight;
  }

  return {
    score: Math.round(weighted / totalWeight),
    factors,
    restingHrBaseline: baseline,
    hrvBaseline: hrvBase ? Math.round(Math.exp(hrvBase.mean)) : null,
  };
}

/** Ruhepuls aus der 10-Sekunden-Zählung. */
export function restingHrFromCount(countIn10s: number): number {
  return countIn10s * 6;
}
