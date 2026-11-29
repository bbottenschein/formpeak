/**
 * Demo-Spieler mit 12 Wochen realistischer Daten für Dry Testing – NUR lokal.
 *   npx supabase start && node scripts/seed-demo.mjs [YYYY-MM-DD als „heute“]
 * Legt demo@test.local (Passwort demo-pass-1) neu an: feste Termine (Training Di/Do, Spiel Sa),
 * Check-ins, Feedback, Gym-Sätze mit Steigerung, eine Schmerzphase, Ziel mit Referenztests.
 * Keine echten Personen, keine echten Daten.
 */
import { execSync } from "node:child_process";
import { createClient } from "@supabase/supabase-js";

// Zugangsdaten der lokalen Supabase aus `supabase status` (nie aus .env der Produktion).
const status = JSON.parse(execSync("npx supabase status -o json", { encoding: "utf8" }));
const URL = status.API_URL;
const KEY = status.SECRET_KEY;
if (!/127\.0\.0\.1|localhost/.test(URL)) {
  console.error("Abbruch: Demo-Daten nur in die lokale Datenbank.");
  process.exit(1);
}
const db = createClient(URL, KEY, { db: { schema: "formpeak" }, auth: { persistSession: false } });
const today = process.argv[2] ?? new Date().toISOString().slice(0, 10);
const day = (n) => new Date(Date.parse(`${today}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const dow = (d) => new Date(`${d}T00:00:00Z`).getUTCDay();
// Deterministischer Zufall, damit jeder Lauf gleich aussieht.
let seed = 42;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const must = ({ error, data }) => {
  if (error) throw new Error(error.message);
  return data;
};

// Zusätzlich ein frisches Konto ohne Daten für den Einstieg (Onboarding): neu@test.local / demo-pass-1.
{
  const { data: all } = await db.auth.admin.listUsers();
  const fresh = all.users.find((u) => u.email === "neu@test.local");
  if (fresh) await db.auth.admin.deleteUser(fresh.id);
  const { user: n } = must(
    await db.auth.admin.createUser({ email: "neu@test.local", password: "demo-pass-1", email_confirm: true, user_metadata: { name: "Lena" }, app_metadata: { apps: ["formpeak"] } }),
  );
  must(await db.from("consents").insert({ user_id: n.id, kind: "health_data", version: process.env.CONSENT_VERSION ?? "2026-11-26" }));
}

const EMAIL = "demo@test.local";
const { data: list } = await db.auth.admin.listUsers();
const old = list.users.find((u) => u.email === EMAIL);
if (old) await db.auth.admin.deleteUser(old.id);
const { user } = must(
  await db.auth.admin.createUser({ email: EMAIL, password: "demo-pass-1", email_confirm: true, user_metadata: { name: "Jonas" }, app_metadata: { apps: ["formpeak"] } }),
);
const uid = user.id;

must(await db.from("consents").insert({ user_id: uid, kind: "health_data", version: process.env.CONSENT_VERSION ?? "2026-11-26" }));
must(
  await db
    .from("profiles")
    .update({ extra_sessions_per_week: 2, time_budget_min: 60, available_weekdays: [1, 3], equipment: ["gym", "outdoor", "pitch"], onboarded_at: new Date().toISOString() })
    .eq("id", uid),
);

const series = must(
  await db
    .from("fixture_series")
    .insert([
      { user_id: uid, kind: "training", title: "Training", weekdays: [2], start_time: "19:00", duration_min: 90, expected_intensity: "medium", default_rpe: 6, valid_from: day(-90) },
      { user_id: uid, kind: "training", title: "Training", weekdays: [4], start_time: "19:00", duration_min: 90, expected_intensity: "high", default_rpe: 7, valid_from: day(-90) },
      { user_id: uid, kind: "match", title: "Spiel", weekdays: [6], start_time: "15:00", duration_min: 90, expected_intensity: "high", default_rpe: 8, valid_from: day(-90) },
    ])
    .select("id, weekdays, kind"),
);
const seriesFor = (d) => series.find((s) => s.weekdays.includes(dow(d)));

const { data: exRows } = await db.from("exercises").select("id, name").is("user_id", null);
const ex = Object.fromEntries(exRows.map((e) => [e.name, e.id]));

// Ziel vor 6 Wochen: Schnelligkeit + Muskelaufbau.
const goal = must(
  await db
    .from("goals")
    .insert({
      user_id: uid,
      type: "speed",
      focuses: ["speed", "muscle_gain"],
      test_keys: ["sprint10", "squat_5rm"],
      test_key: "sprint10",
      targets: { sprint10: 1.85, squat_5rm: 100 },
      description: "Im Antritt schneller sein und in den Zweikämpfen stabiler stehen",
      target_date: day(120),
      starts_on: day(-42),
      active: true,
      priority: 1,
    })
    .select("id")
    .single(),
);
must(
  await db.from("goal_tests").insert([
    { user_id: uid, goal_id: goal.id, test_key: "sprint10", status: "done", date: day(-42), value: 1.96 },
    { user_id: uid, goal_id: goal.id, test_key: "sprint10", status: "done", date: day(-7), value: 1.91 },
    { user_id: uid, goal_id: goal.id, test_key: "sprint10", status: "planned", scheduled_for: day(28) },
    { user_id: uid, goal_id: goal.id, test_key: "squat_5rm", status: "done", date: day(-41), value: 80 },
    { user_id: uid, goal_id: goal.id, test_key: "squat_5rm", status: "planned", scheduled_for: day(2) },
  ]),
);

let checkins = 0;
let sessions = 0;
for (let i = -84; i < 0; i++) {
  const d = day(i);
  const w = dow(d);
  // Morgen-Check-in an ca. 85 % der Tage; Montag nach dem Spiel etwas müder.
  let energy = null;
  if (rnd() < 0.85) {
    const tired = w === 0 || w === 1;
    const c = must(
      await db
        .from("checkins")
        .insert({
          user_id: uid,
          date: d,
          kind: "morning",
          sleep_hours: tired ? 6.5 : 7 + pick(0, 3) / 2,
          // Am Matchday streuen Schlaf und Energie stärker (Demo für „Deine Muster“).
          sleep_quality: pick(tired || w === 6 ? 2 : 3, 5),
          energy: (energy = pick(tired || w === 6 ? 2 : 3, 5)),
          soreness: tired ? pick(3, 4) : pick(1, 3),
          stress: pick(1, i > -10 ? 4 : 3),
          resting_hr: rnd() < 0.5 ? 54 + pick(0, 8) : null,
        })
        .select("id")
        .single(),
    );
    checkins++;
    // Leiste links vor 9–7 Tagen gemeldet.
    if (i >= -9 && i <= -7) {
      must(await db.from("pain_entries").insert({ user_id: uid, date: d, checkin_id: c.id, region: "groin", side: "left", intensity: i === -8 ? 4 : 3, kind: "muscle" }));
    }
  }
  // Fußball mit Feedback (ca. 80 %), Rest bleibt offen.
  const s = seriesFor(d);
  if (s) {
    const isMatch = s.kind === "match";
    // Spiele immer mit Feedback (Spielnote für „Deine Muster“), Training zu ca. 80 %.
    const fb = isMatch || rnd() < 0.8;
    must(
      await db.from("sessions").insert({
        user_id: uid, date: d, type: s.kind, status: fb ? "done" : "planned", series_id: s.id, series_date: d, is_fixture: true,
        start_time: isMatch ? "15:00" : "19:00", duration_min: 90, default_rpe: isMatch ? 8 : 6,
        expected_intensity: isMatch || w === 4 ? "high" : "medium",
        rpe: fb ? pick(isMatch ? 7 : 5, isMatch ? 9 : 7) : null, fatigue: fb ? pick(2, 4) : null,
        match_minutes: isMatch && fb ? pick(60, 90) : null, planned_by: "user",
        // Spielnote folgt grob der Energie am Morgen (Demo für „Deine Muster“).
        match_rating: isMatch && fb ? Math.max(1, Math.min(5, (energy ?? 3) - 1 + pick(0, 1))) : null,
      }),
    );
    sessions++;
  }
  // Gym Mo + Mi mit langsam steigenden Gewichten (eine Woche ausgelassen).
  if (i >= -42 && (w === 1 || w === 3) && !(i >= -16 && i <= -12)) {
    const progress = Math.floor((i + 42) / 7) * 2.5;
    const g = must(
      await db
        .from("sessions")
        .insert({ user_id: uid, date: d, type: "gym", status: "done", is_fixture: false, duration_min: 55, default_rpe: 7, target_rpe: 7, rpe: pick(6, 8), fatigue: 3, gym_focus: "full", planned_by: "rules", title: "Kraft Ganzkörper" })
        .select("id")
        .single(),
    );
    sessions++;
    const plan = [
      ["Kniebeuge (Back Squat)", 70 + progress, 5, 4],
      ["Rumänisches Kreuzheben (RDL)", 60 + progress, 6, 3],
      ["Bankdrücken", 55 + progress / 2, 8, 3],
      ["Nordic Curl", 0, 5, 3],
    ];
    for (const [pos, [name, kg, reps, sets]] of plan.entries()) {
      const se = must(
        await db.from("session_exercises").insert({ user_id: uid, session_id: g.id, exercise_id: ex[name], position: pos }).select("id").single(),
      );
      must(
        await db.from("exercise_sets").insert(
          Array.from({ length: sets }, (_, k) => ({ user_id: uid, session_exercise_id: se.id, position: k, weight_kg: Math.round(kg * 2) / 2, reps: reps - (k === sets - 1 && rnd() < 0.3 ? 1 : 0), set_type: "working" })),
        ),
      );
    }
  }
  if (i >= -42 && w === 1) must(await db.from("body_measurements").insert({ user_id: uid, date: d, weight_kg: Math.round((78 + (i + 42) / 42) * 10) / 10, waist_cm: 82 }));
}

console.log(`Demo-Spieler angelegt: ${EMAIL} / demo-pass-1 · ${checkins} Check-ins · ${sessions} Einheiten · heute = ${today}`);
