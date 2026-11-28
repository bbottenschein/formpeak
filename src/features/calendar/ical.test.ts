import { describe, expect, it } from "vitest";
import { fixtureKind, parseIcs, toFixtures, wallTimeToUtc } from "./ical";

const ICS = [
  "BEGIN:VCALENDAR",
  "VERSION:2.0",
  "BEGIN:VEVENT",
  "UID:spiel-1@verein",
  "DTSTART;TZID=Europe/Berlin:20261205T150000",
  "DTEND;TZID=Europe/Berlin:20261205T164500",
  "SUMMARY:SV Musterstadt - FC Beispiel",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:spiel-2@verein",
  "DTSTART:20261212T130000Z",
  "DURATION:PT1H45M",
  "SUMMARY:FC Beispiel - TSV",
  " Nachbarort",
  "STATUS:CANCELLED",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:training-1",
  "DTSTART;TZID=Europe/Berlin:20261201T190000",
  "DTEND;TZID=Europe/Berlin:20261201T203000",
  "SUMMARY:Training",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "UID:turnier",
  "DTSTART;VALUE=DATE:20261219",
  "SUMMARY:Hallenturnier",
  "END:VEVENT",
  "BEGIN:VEVENT",
  "SUMMARY:ohne UID",
  "DTSTART:20261220T100000Z",
  "END:VEVENT",
  "END:VCALENDAR",
].join("\r\n");

const berlin = (at: Date) => {
  const p = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at);
  const [date, time] = p.split(" ");
  return { date, time };
};

describe("parseIcs", () => {
  it("liest Termine mit Zeitzone, UTC, Dauer, Faltung, Status und ganztägig; ohne UID wird übersprungen", () => {
    const e = parseIcs(ICS);
    expect(e).toHaveLength(4);
    expect(e[0]).toMatchObject({ uid: "spiel-1@verein", summary: "SV Musterstadt - FC Beispiel", durationMin: 105, cancelled: false });
    expect(e[0].start?.toISOString()).toBe("2026-12-05T14:00:00.000Z");
    expect(e[1]).toMatchObject({ summary: "FC Beispiel - TSVNachbarort", durationMin: 105, cancelled: true });
    expect(e[3]).toMatchObject({ allDayDate: "2026-12-19", start: null });
  });
});

describe("wallTimeToUtc", () => {
  it("Sommer- und Winterzeit", () => {
    expect(wallTimeToUtc(2026, 7, 4, 15, 0, "Europe/Berlin").toISOString()).toBe("2026-07-04T13:00:00.000Z");
    expect(wallTimeToUtc(2026, 12, 5, 15, 0, "Europe/Berlin").toISOString()).toBe("2026-12-05T14:00:00.000Z");
  });
});

describe("fixtureKind", () => {
  it("Training am Titel, sonst Spiel", () => {
    expect(fixtureKind("Training")).toBe("training");
    expect(fixtureKind("Abschlusstraining")).toBe("training");
    expect(fixtureKind("SV A - SV B")).toBe("match");
    expect(fixtureKind("Pokalspiel")).toBe("match");
    expect(fixtureKind("Hallenturnier")).toBe("match");
  });
});

describe("toFixtures", () => {
  it("Zeitraum, Ortszeit, Dauer", () => {
    const f = toFixtures(parseIcs(ICS), "2026-12-01", "2026-12-15", berlin);
    expect(f).toEqual([
      { uid: "training-1", kind: "training", date: "2026-12-01", time: "19:00", durationMin: 90, title: "Training", cancelled: false },
      { uid: "spiel-1@verein", kind: "match", date: "2026-12-05", time: "15:00", durationMin: 90, title: "SV Musterstadt - FC Beispiel", cancelled: false },
      { uid: "spiel-2@verein", kind: "match", date: "2026-12-12", time: "14:00", durationMin: 90, title: "FC Beispiel - TSVNachbarort", cancelled: true },
    ]);
  });
  it("ganztägige Termine ohne Uhrzeit", () => {
    expect(toFixtures(parseIcs(ICS), "2026-12-19", "2026-12-19", berlin)).toEqual([
      { uid: "turnier", kind: "match", date: "2026-12-19", time: null, durationMin: 90, title: "Hallenturnier", cancelled: false },
    ]);
  });
});

describe("isAllowedCalendarUrl", () => {
  it("nur öffentliche https-Adressen", async () => {
    const { isAllowedCalendarUrl } = await import("./ical");
    expect(isAllowedCalendarUrl("https://www.fussball.de/export.ics")).toBe(true);
    expect(isAllowedCalendarUrl("http://example.com/a.ics")).toBe(false);
    expect(isAllowedCalendarUrl("https://localhost/a.ics")).toBe(false);
    expect(isAllowedCalendarUrl("https://127.0.0.1/a.ics")).toBe(false);
    expect(isAllowedCalendarUrl("https://[::1]/a.ics")).toBe(false);
    expect(isAllowedCalendarUrl("https://intranet/a.ics")).toBe(false);
    expect(isAllowedCalendarUrl("https://nas.local/a.ics")).toBe(false);
    expect(isAllowedCalendarUrl("https://user:pw@example.com/a.ics")).toBe(false);
    expect(isAllowedCalendarUrl("https://example.com:8443/a.ics")).toBe(false);
    expect(isAllowedCalendarUrl("kein link")).toBe(false);
  });
});
