import { redirect } from "next/navigation";
import { getCurrentUser } from "@/features/auth/session";
import { hasHealthConsent } from "@/features/privacy/consent";
import { CoachChatClient } from "@/features/coach/coach-chat-client";
import { AppHeader } from "@/features/shell/app-header";
import { SubNav } from "@/features/shell/sub-nav";
import { TabBar } from "@/features/shell/tab-bar";
import { AppOpen } from "@/features/value/app-open";
import { hasAnthropicKey } from "@/lib/env.server";

// Der KI-Chat (Server Action) darf länger antworten.
export const maxDuration = 120;

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const user = await getCurrentUser();
  // Ohne Einwilligung zur Verarbeitung von Gesundheitsdaten keine App (Art. 9 DSGVO).
  if (!(await hasHealthConsent(user.id))) redirect("/consent");
  // Neue Konten: erst der geführte Einstieg (docs/MASSNAHMEN.md 4.6).
  if (!user.onboarded) redirect("/welcome");
  return (
    <>
      <AppHeader />
      <main className="mx-auto w-full max-w-lg flex-1 px-4 py-6">
        <SubNav />
        {children}
      </main>
      {/* KI-Chat als Blatt von unten (Coach › Chat, „Frag den Coach“) – nur mit API-Schlüssel. */}
      {hasAnthropicKey() && <CoachChatClient />}
      <TabBar />
      <AppOpen />
    </>
  );
}
