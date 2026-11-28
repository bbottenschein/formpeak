import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { logout } from "@/features/auth/actions";
import { getCurrentUser } from "@/features/auth/session";
import { PushToggle } from "@/features/notifications/push-toggle";
import { DeleteAccountForm } from "@/features/privacy/delete-account-form";
import { SettingsForm } from "@/features/settings/settings-form";
import { HealthConnect } from "@/features/health/health-connect";
import { Info } from "@/features/ui/info";
import { vapidConfig } from "@/lib/env.server";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Profil" };

const rowClass = "flex items-center justify-between gap-3 px-4 py-3.5 transition hover:bg-surface-raised";

function Row({ href, label, external = false }: { href: string; label: string; external?: boolean }) {
  const content = (
    <>
      <span>{label}</span>
      <span aria-hidden className="text-muted">→</span>
    </>
  );
  return external ? (
    <a href={href} className={rowClass}>
      {content}
    </a>
  ) : (
    <Link href={href} className={rowClass}>
      {content}
    </Link>
  );
}

/** Profil: gruppierte Listen statt Textblöcke, Erklärungen hinter Info-Symbolen. */
export default async function SettingsPage() {
  const user = await getCurrentUser();
  const t = getT(user.locale);
  const supabase = await createClient();
  const { data: p } = await supabase
    .from("profiles")
    .select("display_name, timezone, morning_reminder, push_morning, push_feedback, push_briefing")
    .eq("id", user.id)
    .single();

  const { data: token } = await supabase
    .from("api_tokens")
    .select("last_used_at")
    .eq("user_id", user.id)
    .is("revoked_at", null)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");

  return (
    <section className="flex flex-col gap-7">
      <h1 className="text-4xl font-bold">{t("profile.title")}</h1>

      <nav className="card flex flex-col divide-y divide-line overflow-hidden p-0">
        <Row href="/goals" label={t("profile.goal")} />
        <Row href="/calendar" label={t("profile.fixtures")} />
      </nav>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="eyebrow">{t("settings.notifications")}</h2>
          <Info title={t("settings.notifications")}>
            <p>{t("settings.notificationsIntro")}</p>
          </Info>
        </div>
        <PushToggle publicKey={vapidConfig()?.publicKey ?? null} />
        {p && (
          <SettingsForm
            initial={{
              displayName: p.display_name,
              timezone: p.timezone,
              morningReminder: p.morning_reminder,
              pushMorning: p.push_morning,
              pushBriefing: p.push_briefing ?? true,
              pushFeedback: p.push_feedback,
            }}
          />
        )}
      </div>

      <HealthConnect connected={!!token} lastUsed={token?.last_used_at ?? null} apiUrl={`${proto}://${host}/api/health`} />

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="eyebrow">{t("privacy.title")}</h2>
          <Info title={t("privacy.title")}>
            <p>{t("privacy.intro")}</p>
          </Info>
        </div>
        <div className="card flex flex-col divide-y divide-line overflow-hidden p-0">
          <Row href="/api/export" label={t("privacy.export")} external />
          <DeleteAccountForm />
        </div>
      </div>

      <div className="card flex flex-col divide-y divide-line overflow-hidden p-0">
        <Row href="/sources" label={t("sources.title")} />
        <div className={rowClass}>
          <span>{t("settings.install")}</span>
          <Info title={t("settings.install")}>
            <p>{t("settings.installHint")}</p>
          </Info>
        </div>
        {user.role === "admin" && <Row href="/admin" label={t("profile.admin")} />}
      </div>

      <form action={logout}>
        <button className="btn-secondary w-full">{t("profile.logout")}</button>
      </form>
    </section>
  );
}
