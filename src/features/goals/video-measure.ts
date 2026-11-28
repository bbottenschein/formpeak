/**
 * Messen mit dem Handy (docs/MASSNAHMEN.md B1). Reine Logik, getestet in video-measure.test.ts.
 *
 * - Sprint: Zeit zwischen dem Bild der ersten Bewegung und dem Bild, in dem der Oberkörper die
 *   Ziellinie kreuzt (Verfahren wie MySprint).
 * - Sprung (CMJ): Höhe aus der Flugzeit zwischen Absprung und Landung, h = g · t² / 8
 *   (Verfahren wie My Jump; per Meta-Analyse valide und reliabel).
 * Genauigkeit hängt an der Bildrate: Zeitlupe (120/240 Bilder/s) ist deutlich genauer als 30.
 */
export type VideoTest = "sprint10" | "sprint20" | "cmj";
export const VIDEO_TESTS: readonly VideoTest[] = ["sprint10", "sprint20", "cmj"];
export const isVideoTest = (k: string): k is VideoTest => (VIDEO_TESTS as readonly string[]).includes(k);

const G = 9.81;

/** Sprunghöhe in cm aus der Flugzeit in Sekunden (eine Nachkommastelle). */
export function flightHeightCm(flightSeconds: number): number {
  if (!(flightSeconds > 0)) return 0;
  return Math.round(((G * flightSeconds ** 2) / 8) * 1000) / 10;
}

/** Ergebnis aus zwei markierten Zeitpunkten: Sprintzeit (s, 2 Stellen) bzw. Sprunghöhe (cm). */
export function measureResult(test: VideoTest, start: number, end: number): number | null {
  const d = end - start;
  if (!(d > 0)) return null;
  return test === "cmj" ? flightHeightCm(d) : Math.round(d * 100) / 100;
}

/** Plausible Werte für Amateurfußballer – außerhalb davon ist vermutlich falsch markiert. */
export const PLAUSIBLE: Record<VideoTest, [number, number]> = {
  sprint10: [1.4, 2.8],
  sprint20: [2.6, 4.5],
  cmj: [15, 75],
};
export const isPlausible = (test: VideoTest, value: number) => value >= PLAUSIBLE[test][0] && value <= PLAUSIBLE[test][1];

/** Bester Versuch: Sprint die kleinste Zeit, Sprung die größte Höhe. */
export function bestAttempt(test: VideoTest, values: number[]): number | null {
  if (values.length === 0) return null;
  return test === "cmj" ? Math.max(...values) : Math.min(...values);
}

const COMMON_FPS = [24, 25, 30, 48, 50, 60, 120, 240] as const;

/** Bildrate aus den Zeitstempeln abgespielter Bilder (Median der Abstände, auf übliche Werte gerundet). */
export function estimateFps(frameTimes: number[]): number | null {
  const deltas = frameTimes
    .slice(1)
    .map((t, i) => t - frameTimes[i])
    .filter((d) => d > 0.001 && d < 0.1)
    .sort((a, b) => a - b);
  if (deltas.length < 3) return null;
  const fps = 1 / deltas[Math.floor(deltas.length / 2)];
  return COMMON_FPS.reduce((best, f) => (Math.abs(f - fps) < Math.abs(best - fps) ? f : best), COMMON_FPS[0]);
}

/** Messunsicherheit durch die Bildrate (± ein Bild an jedem der zwei Punkte). */
export const frameUncertainty = (fps: number) => Math.round((2 / fps) * 1000) / 1000;
