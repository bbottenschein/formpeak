import type { Metadata } from "next";
import { getCurrentUser } from "@/features/auth/session";
import { FrameCard } from "@/features/goals/frame-card";
import { getGoal } from "@/features/goals/queries";
import { ModeToggle } from "@/features/offseason/mode-toggle";
import { getOffseason } from "@/features/offseason/queries";
import { SeasonCard } from "@/features/season/season-card";
import { getSeasonPhases } from "@/features/season/queries";
import { Info } from "@/features/ui/info";
import { userToday } from "@/lib/date";
import { getT } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Saison" };

/** Plan › Saison: Season oder Off-Season, Trainingsrahmen und Saisonphasen (Taper, Deload, Pause). */
export default async function SeasonPage() {
  const user = await getCurrentUser();
  const t = getT(user.locale);
  const today = userToday(user.timezone);
  const supabase = await createClient();
  const [{ frame }, off, phases, { data: lastBreak }] = await Promise.all([
    getGoal(user.id),
    getOffseason(supabase, user.id, today),
    getSeasonPhases(supabase, user.id),
    supabase.from("season_phases").select("ends_on").eq("user_id", user.id).eq("kind", "break").order("starts_on", { ascending: false }).limit(1).maybeSingle(),
  ]);

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-4xl font-bold">{t("nav.subs.season")}</h1>
        <Info title={t("offseason.toggleLabel")}>
          <p>{t("goalView.modeInfo")}</p>
        </Info>
      </div>
      <ModeToggle offseason={Boolean(off)} />
      <FrameCard frame={frame} off={off} today={today} t={t} />
      <SeasonCard phases={phases} today={today} breakEnd={lastBreak?.ends_on ?? null} t={t} />
    </section>
  );
}
