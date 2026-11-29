# FormPeak

Trainings- und Belastungssteuerung für Amateurfußballer: Check-ins, Feedback und Gym-Log
werden zu Ampel, Hinweisen und (ab Phase 2) einem Wochenplan um das feste Teamtraining.

- Spezifikation: [`SPEC.md`](SPEC.md)
- Projektregeln: [`CLAUDE.md`](CLAUDE.md)

## Lokal starten

```bash
npm install
cp .env.example .env.local   # Werte eintragen
npx supabase start           # lokale Datenbank (Docker), wendet die Migrationen an
npm run dev
```

## Prüfen

```bash
npm test && npm run typecheck && npm run lint && npm run build
```

Die Belastungslogik liegt in `src/core/load/` (reines TypeScript, vollständig getestet).

## Gemeinsames Supabase-Projekt (mit NinAI)

Live teilt sich FormPeak ein Supabase-Projekt mit NinAI (Free-Tarif: höchstens 2 aktive
Projekte). Vercel bleibt getrennt: zwei Projekte, zwei Adressen.

- **Eigenes Schema:** Alles von FormPeak liegt in `formpeak`, NinAI in `public`. Die
  Supabase-Clients fragen per `db: { schema: "formpeak" }` ab (`src/lib/supabase/schema.ts`).
- **Gemeinsame Konten:** `auth.users` gibt es nur einmal. Ein Konto gehört zu FormPeak, wenn
  `app_metadata.apps` `"formpeak"` enthält; nur dann legt ein Trigger das FormPeak-Profil an,
  und ohne Profil kommt niemand in die App. Die FormPeak-Rolle steht in
  `app_metadata.formpeak_role` (`role` gehört NinAI). Ein Konto kann zu beiden Apps gehören –
  dann gilt dasselbe Passwort in beiden.
- **Konto löschen** entfernt bei einem gemeinsamen Konto nur FormPeak (Profil samt Daten und
  App-Eintrag); das NinAI-Konto bleibt (`src/features/auth/apps.ts`).
- **Migrationen** nie mit `supabase db push` einspielen – die CLI führt pro Projekt nur eine
  Migrationsliste, und die gehört NinAI. Stattdessen:

  ```bash
  SUPABASE_DB_URL='postgresql://…' node scripts/db-push.mjs --dry-run   # offene anzeigen
  SUPABASE_DB_URL='postgresql://…' node scripts/db-push.mjs             # einspielen
  ```

  `SUPABASE_DB_URL`: Supabase → *Connect* → *Session pooler*. Das Skript merkt sich den Stand
  in `formpeak.schema_migrations`. Lokal bleibt alles bei `npx supabase start`.
- **Konto freischalten / anlegen:** `node --env-file=.env.live scripts/add-user.mjs <email> [--admin]`
  – bei einer vorhandenen E-Mail (z. B. NinAI-Konto) kommt nur FormPeak dazu, sonst mit
  `--password` und `--name` ein neues Konto. Alle anderen über Einladungen.

### Einrichtung im gemeinsamen Projekt (einmalig)

1. Im NinAI-Projekt unter *Project Settings → Data API → Exposed schemas* `formpeak` ergänzen.
2. Migrationen mit `scripts/db-push.mjs` einspielen (siehe oben).
3. Vault-Secrets für die Jobs anlegen (SQL-Editor), wie bisher, nur im neuen Projekt:
   `select vault.create_secret('https://<formpeak-domain>', 'formpeak_app_url');` und
   `select vault.create_secret('<JOBS_SECRET>', 'formpeak_jobs_secret');`
4. *Authentication → URL Configuration → Redirect URLs*: `https://<formpeak-domain>/**`
   ergänzen (für Magic Links; die Site URL bleibt die von NinAI).
5. Admin-Zugang: `scripts/add-user.mjs <deine-email> --admin`.
6. In Vercel (FormPeak-Projekt) `NEXT_PUBLIC_SUPABASE_URL`,
   `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` und `SUPABASE_SECRET_KEY` auf das gemeinsame Projekt
   umstellen und neu deployen. Die übrigen Variablen bleiben.
