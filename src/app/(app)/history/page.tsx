import { redirect } from "next/navigation";

/** Die Verläufe stehen jetzt unter Ziel → Progress (docs/MASSNAHMEN.md 3.1). */
export default function HistoryPage() {
  redirect("/goals");
}
