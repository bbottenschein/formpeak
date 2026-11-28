/**
 * Spielplan-Import (docs/MASSNAHMEN.md P2): liest iCal-Kalender (z. B. Vereins- oder
 * fussball.de-Kalender) und macht daraus Fußballtermine. Reine Logik, getestet in ical.test.ts.
 */

export interface IcsEvent {
  uid: string;
  summary: string;
  /** Beginn als UTC-Zeitpunkt, bei ganztägigen Terminen null. */
  start: Date | null;
  /** Ganztägig: Datum (YYYY-MM-DD). */
  allDayDate: string | null;
  durationMin: number | null;
  cancelled: boolean;
}

/** Zeilen entfalten (RFC 5545: Fortsetzung beginnt mit Leerzeichen oder Tab). */
function unfold(text: string): string[] {
  return text.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "").split("\n");
}

function unescape(v: string): string {
  return v.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();
}

/** Versatz einer Zeitzone zu UTC in Minuten zu einem Zeitpunkt. */
function tzOffsetMin(at: number, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(at));
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - at) / 60000);
}

/** Wandzeit in einer Zeitzone → UTC-Zeitpunkt. */
export function wallTimeToUtc(y: number, mo: number, d: number, h: number, mi: number, timeZone: string): Date {
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let utc = guess - tzOffsetMin(guess, timeZone) * 60000;
  // Zweiter Schritt für Tage mit Zeitumstellung.
  utc = guess - tzOffsetMin(utc, timeZone) * 60000;
  return new Date(utc);
}

function parseDate(value: string, params: string, fallbackTz: string): { at: Date | null; allDay: string | null } {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(value.trim());
  if (!m) return { at: null, allDay: null };
  const [, y, mo, d, h, mi, , z] = m;
  if (h == null) return { at: null, allDay: `${y}-${mo}-${d}` };
  if (z) return { at: new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi)), allDay: null };
  const tz = /TZID=([^;:]+)/i.exec(params)?.[1]?.replace(/^"|"$/g, "") ?? fallbackTz;
  let zone = fallbackTz;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: tz });
    zone = tz;
  } catch {
    // Unbekannte Zeitzone (z. B. Windows-Namen) → Zeitzone des Nutzers.
  }
  return { at: wallTimeToUtc(+y, +mo, +d, +h, +mi, zone), allDay: null };
}

/** Dauer im Format PT1H45M → Minuten. */
function parseDuration(v: string): number | null {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/.exec(v.trim());
  if (!m) return null;
  return (Number(m[1] ?? 0) * 24 + Number(m[2] ?? 0)) * 60 + Number(m[3] ?? 0) || null;
}

/** Alle Termine eines iCal-Textes. Wiederholungsregeln (RRULE) werden nicht aufgelöst. */
export function parseIcs(text: string, fallbackTz = "Europe/Berlin"): IcsEvent[] {
  const events: IcsEvent[] = [];
  let cur: Record<string, { value: string; params: string }> | null = null;
  for (const line of unfold(text)) {
    if (/^BEGIN:VEVENT/i.test(line)) cur = {};
    else if (/^END:VEVENT/i.test(line) && cur) {
      const start = cur.DTSTART ? parseDate(cur.DTSTART.value, cur.DTSTART.params, fallbackTz) : null;
      const end = cur.DTEND ? parseDate(cur.DTEND.value, cur.DTEND.params, fallbackTz) : null;
      const uid = cur.UID?.value.trim();
      if (uid && start && (start.at || start.allDay)) {
        const durationMin =
          start.at && end?.at
            ? Math.round((end.at.getTime() - start.at.getTime()) / 60000)
            : cur.DURATION
              ? parseDuration(cur.DURATION.value)
              : null;
        events.push({
          uid: uid.slice(0, 200),
          summary: unescape(cur.SUMMARY?.value ?? ""),
          start: start.at,
          allDayDate: start.allDay,
          durationMin: durationMin && durationMin > 0 ? durationMin : null,
          cancelled: /CANCELLED/i.test(cur.STATUS?.value ?? "") || /abgesagt|ausgefallen/i.test(cur.SUMMARY?.value ?? ""),
        });
      }
      cur = null;
    } else if (cur) {
      const m = /^([A-Z-]+)((?:;[^:]*)?):(.*)$/i.exec(line);
      if (m) cur[m[1].toUpperCase()] = { value: m[3], params: m[2] };
    }
  }
  return events;
}

export interface FixtureCandidate {
  uid: string;
  kind: "match" | "training";
  date: string;
  /** HH:MM oder null (ganztägig). */
  time: string | null;
  durationMin: number;
  title: string;
  cancelled: boolean;
}

/** Training erkennt die App am Titel; alles andere gilt als Spiel (Liga, Pokal, Test, Turnier). */
export function fixtureKind(summary: string): "match" | "training" {
  return /training|trainingseinheit|\btr\b/i.test(summary) && !/spiel|turnier|pokal|\bvs\.?\b|\s[-–]\s/i.test(summary) ? "training" : "match";
}

/**
 * Termine im Zeitraum [from, to] als Fußballtermine in der Zeitzone des Nutzers. `toLocal` wandelt
 * einen Zeitpunkt in Datum und Uhrzeit beim Nutzer um.
 */
export function toFixtures(
  events: IcsEvent[],
  from: string,
  to: string,
  toLocal: (at: Date) => { date: string; time: string },
): FixtureCandidate[] {
  const out: FixtureCandidate[] = [];
  for (const e of events) {
    const local = e.start ? toLocal(e.start) : null;
    const date = local?.date ?? e.allDayDate;
    if (!date || date < from || date > to) continue;
    const kind = fixtureKind(e.summary);
    // Spiele zählen mit 90 Minuten Last; Training mit der Termindauer (30–150 min, sonst 90).
    const duration = kind === "match" ? 90 : e.durationMin && e.durationMin >= 30 && e.durationMin <= 150 ? e.durationMin : 90;
    out.push({
      uid: e.uid,
      kind,
      date,
      time: local ? local.time.slice(0, 5) : null,
      durationMin: duration,
      title: e.summary.slice(0, 60),
      cancelled: e.cancelled,
    });
  }
  return out.sort((a, b) => (a.date + (a.time ?? "")).localeCompare(b.date + (b.time ?? "")));
}

/** Nur öffentliche https-Adressen – keine internen Hosts oder IP-Adressen (Schutz vor SSRF). */
export function isAllowedCalendarUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) return false;
  const host = url.hostname.toLowerCase();
  if (!host.includes(".") || host.endsWith(".local") || host.endsWith(".internal") || host === "localhost") return false;
  // IPv4-/IPv6-Literale ausschließen.
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith("[")) return false;
  return true;
}
