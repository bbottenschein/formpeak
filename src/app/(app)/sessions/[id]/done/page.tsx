import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/features/auth/session";
import { DoneSummary } from "@/features/training/done-summary";
import { userToday } from "@/lib/date";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Geschafft" };

/** Abschluss nach dem Training (docs/MASSNAHMEN.md 2.5). */
export default async function DonePage({ params }: PageProps<"/sessions/[id]/done">) {
  const { id } = await params;
  const user = await getCurrentUser();
  const summary = await DoneSummary({ supabase: await createClient(), userId: user.id, sessionId: id, today: userToday(user.timezone), t: getT(user.locale) });
  if (!summary) notFound();
  return summary;
}
