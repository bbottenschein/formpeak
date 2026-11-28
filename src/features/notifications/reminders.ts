/** Reine Logik der Check-in-Erinnerungen (getestet in reminders.test.ts). */

/** Nur noch die Morgen-Erinnerung – den Abend-Check-in gibt es nicht mehr (docs/MASSNAHMEN.md 4.2). */
export type ReminderKind = "morning";

/** So lange nach der eingestellten Uhrzeit wird noch erinnert (falls ein Job ausfällt). */
export const REMINDER_WINDOW_MIN = 180;

export interface ReminderProfile {
  morningReminder: string; // "07:30" oder "07:30:00"
  pushMorning: boolean;
}

export interface ReminderState {
  /** Lokale Uhrzeit des Nutzers, "HH:mm". */
  localTime: string;
  morningDone: boolean;
  /** Heute schon verschickte Erinnerungen. */
  alreadySent: Set<ReminderKind>;
}

const minutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** Liegt `now` im Fenster [Erinnerungszeit, Erinnerungszeit + 3 h)? Kein Übergang über Mitternacht. */
export function inWindow(now: string, reminder: string, windowMin = REMINDER_WINDOW_MIN): boolean {
  const n = minutes(now);
  const r = minutes(reminder);
  return n >= r && n < r + windowMin;
}

/** Welche Erinnerungen jetzt fällig sind. Jede höchstens einmal pro Tag, nie wenn schon eingecheckt. */
export function dueReminders(profile: ReminderProfile, state: ReminderState): ReminderKind[] {
  const due: ReminderKind[] = [];
  if (
    profile.pushMorning &&
    !state.morningDone &&
    !state.alreadySent.has("morning") &&
    inWindow(state.localTime, profile.morningReminder)
  ) {
    due.push("morning");
  }
  return due;
}

export interface FeedbackCandidate {
  id: string;
  date: string;
  /** "HH:mm" oder "HH:mm:ss", null = ohne Uhrzeit. */
  startTime: string | null;
  durationMin: number;
  status: "planned" | "done" | "cancelled";
}

/** So lange nach dem Ende eines Termins kommt die Feedback-Erinnerung (Push-Konzept 4.4: zeitnah). */
export const FEEDBACK_DELAY_MIN = 45;

/**
 * Push-Konzept (docs/MASSNAHMEN.md 4.4): höchstens 2 Meldungen pro Tag, keine Meldungen zwischen
 * 22 und 7 Uhr (außer der Morgen-Erinnerung zur eingestellten Zeit).
 */
export const DAILY_PUSH_CAP = 2;

export function inQuietHours(localTime: string): boolean {
  const hhmm = localTime.slice(0, 5);
  return hhmm >= "22:00" || hhmm < "07:00";
}

export type PushKind = "morning" | "briefing" | "feedback";

export function pushAllowed(kind: PushKind, sentToday: number, localTime: string): boolean {
  if (sentToday >= DAILY_PUSH_CAP) return false;
  return kind === "morning" || !inQuietHours(localTime);
}
/** Einheiten ohne Uhrzeit gelten als um diese Zeit beendet. */
export const FEEDBACK_DEFAULT_END = "20:00";

/**
 * Einheiten von heute, für die jetzt eine Feedback-Erinnerung fällig ist:
 * noch geplant (kein Feedback), Ende + 2 h erreicht, noch nicht erinnert.
 */
export function dueFeedback(
  sessions: FeedbackCandidate[],
  localDate: string,
  localTime: string,
  alreadySent: Set<string>,
): FeedbackCandidate[] {
  const now = minutes(localTime);
  return sessions.filter((s) => {
    if (s.date !== localDate || s.status !== "planned" || alreadySent.has(s.id)) return false;
    const end = s.startTime ? minutes(s.startTime) + s.durationMin : minutes(FEEDBACK_DEFAULT_END);
    return now >= end + (s.startTime ? FEEDBACK_DELAY_MIN : 0);
  });
}

export interface TodayItem {
  type: string;
  /** Titel einer vorgeschlagenen Einheit, sonst null. */
  title: string | null;
  durationMin: number;
  startTime: string | null;
}

/**
 * Was heute ansteht, für den Morgen-Push: feste Termine mit Uhrzeit zuerst, dann Vorschläge.
 * Liefert höchstens `max` Einträge als { label, detail } („Kraft Unterkörper“, „50 min“ bzw. „19:00“).
 */
export function todayLine(items: TodayItem[], typeLabel: (type: string) => string, max = 2) {
  return [...items]
    .sort((a, b) => (a.startTime ?? "99").localeCompare(b.startTime ?? "99"))
    .slice(0, max)
    .map((i) => ({
      label: i.title ?? typeLabel(i.type),
      detail: i.startTime ? i.startTime.slice(0, 5) : `${i.durationMin} min`,
    }));
}
