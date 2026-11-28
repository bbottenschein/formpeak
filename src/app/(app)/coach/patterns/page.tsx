import type { Metadata } from "next";
import { getCurrentUser } from "@/features/auth/session";
import { PatternsCard } from "@/features/value/patterns-card";
import { getRatedMatches } from "@/features/value/queries";
import { userToday } from "@/lib/date";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Muster" };

/** Coach › Muster: Was vor deinen guten Spielen anders war (docs/MASSNAHMEN.md B2). */
export default async function PatternsPage() {
  const user = await getCurrentUser();
  const t = getT(user.locale);
  const supabase = await createClient();
  const rated = await getRatedMatches(supabase, user.id, userToday(user.timezone));
  return (
    <section className="flex flex-col gap-4">
      <h1 className="text-4xl font-bold">{t("nav.subs.patterns")}</h1>
      <PatternsCard matches={rated} t={t} />
    </section>
  );
}
