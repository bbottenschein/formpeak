#!/usr/bin/env node
// Gibt einem Konto Zugang zu FormPeak – oder legt es neu an.
//
// FormPeak teilt sich das Supabase-Projekt (und die Konten) mit NinAI. Ein Konto gehört zu
// FormPeak, wenn app_metadata.apps "formpeak" enthält; dann legt ein Trigger das Profil an.
// Gibt es die E-Mail schon (z. B. ein NinAI-Konto), bekommt sie FormPeak dazu: gleiches
// Passwort, NinAI bleibt unverändert. Sonst wird ein neues Konto angelegt.
//
//   node --env-file=.env.live scripts/add-user.mjs <email> [--admin] [--name "Name"] [--password "…"]
//
// Neue Kontakte sonst lieber per Einladung (Admin-Bereich) aufnehmen.

import { createClient } from "@supabase/supabase-js";

const args = process.argv.slice(2);
const email = args.find((a) => !a.startsWith("--") && a.includes("@"));
const flag = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const admin = args.includes("--admin");

if (!email) {
  console.error('Aufruf: node scripts/add-user.mjs <email> [--admin] [--name "Name"] [--password "…"]');
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
if (!url || !secret) {
  console.error("NEXT_PUBLIC_SUPABASE_URL und SUPABASE_SECRET_KEY müssen gesetzt sein.");
  process.exit(1);
}

const supabase = createClient(url, secret, {
  auth: { autoRefreshToken: false, persistSession: false },
});

// Gleiche Logik wie src/features/auth/apps.ts (withFormPeak).
function withFormPeak(meta) {
  const apps = Array.isArray(meta?.apps) ? meta.apps.filter((a) => typeof a === "string") : [];
  return { apps: apps.includes("formpeak") ? apps : [...apps, "formpeak"], formpeak_role: admin ? "admin" : "user" };
}

async function findUser(address) {
  for (let page = 1; ; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === address.toLowerCase());
    if (hit || data.users.length < 200) return hit ?? null;
  }
}

const existing = await findUser(email);
if (existing) {
  const { error } = await supabase.auth.admin.updateUserById(existing.id, {
    app_metadata: withFormPeak(existing.app_metadata),
  });
  if (error) {
    console.error("Fehler:", error.message);
    process.exit(1);
  }
  console.log(`FormPeak freigeschaltet für bestehendes Konto ${email} (${admin ? "admin" : "user"}).`);
} else {
  const password = flag("password");
  if (!password || password.length < 8) {
    console.error("Neues Konto: --password mit mindestens 8 Zeichen angeben.");
    process.exit(1);
  }
  const { data, error } = await supabase.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { name: flag("name") ?? email.split("@")[0] },
    app_metadata: withFormPeak(null),
  });
  if (error) {
    console.error("Fehler:", error.message);
    process.exit(1);
  }
  console.log(`Konto angelegt: ${data.user.email} (${admin ? "admin" : "user"}), id ${data.user.id}`);
}
