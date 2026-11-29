#!/usr/bin/env node
// Spielt die FormPeak-Migrationen in die Live-Datenbank ein.
//
// FormPeak teilt sich das Supabase-Projekt mit NinAI. `supabase db push` geht dort nicht:
// Die CLI führt pro Projekt nur eine Migrationsliste (supabase_migrations), und die gehört
// NinAI. FormPeak merkt sich seine eingespielten Migrationen deshalb selbst in
// formpeak.schema_migrations. Lokal (`npx supabase start`) bleibt alles wie gehabt.
//
//   SUPABASE_DB_URL='postgresql://…' node scripts/db-push.mjs            # einspielen
//   SUPABASE_DB_URL='postgresql://…' node scripts/db-push.mjs --dry-run  # nur anzeigen
//
// SUPABASE_DB_URL: Supabase → Connect → Session pooler (mit Datenbank-Passwort).
// Nie committen. Jede Migration läuft in einer eigenen Transaktion.

import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import pg from "pg";

const dryRun = process.argv.includes("--dry-run");
const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("SUPABASE_DB_URL fehlt (Supabase → Connect → Session pooler).");
  process.exit(1);
}

const dir = join(import.meta.dirname, "..", "supabase", "migrations");
const files = (await readdir(dir)).filter((f) => /^\d+_.+\.sql$/.test(f)).sort();

// Der Supabase-Pooler nutzt ein Zertifikat der Supabase-eigenen CA, daher ohne CA-Prüfung.
const client = new pg.Client({ connectionString: url, ssl: process.env.PGSSLMODE === "disable" ? false : { rejectUnauthorized: false } });
await client.connect();

try {
  await client.query(`
    create schema if not exists formpeak;
    create table if not exists formpeak.schema_migrations (
      version text primary key,
      name text not null,
      applied_at timestamptz not null default now()
    );
    revoke all on formpeak.schema_migrations from anon, authenticated;
  `);
  const { rows } = await client.query("select version from formpeak.schema_migrations");
  const applied = new Set(rows.map((r) => r.version));
  const pending = files.filter((f) => !applied.has(f.split("_")[0]));

  if (pending.length === 0) {
    console.log("Alles eingespielt – keine offenen Migrationen.");
  }
  for (const file of pending) {
    const [version, ...rest] = file.replace(/\.sql$/, "").split("_");
    if (dryRun) {
      console.log(`offen: ${file}`);
      continue;
    }
    const sql = await readFile(join(dir, file), "utf8");
    try {
      await client.query("begin");
      await client.query(sql);
      await client.query("insert into formpeak.schema_migrations (version, name) values ($1, $2)", [
        version,
        rest.join("_"),
      ]);
      await client.query("commit");
      console.log(`eingespielt: ${file}`);
    } catch (error) {
      await client.query("rollback");
      console.error(`Fehler in ${file}: ${error.message}`);
      process.exitCode = 1;
      break;
    }
  }
} finally {
  await client.end();
}
