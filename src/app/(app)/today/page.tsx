import { redirect } from "next/navigation";

/** „Heute“ ist jetzt der Startbildschirm (docs/MASSNAHMEN.md 4.1). */
export default function TodayPage() {
  redirect("/");
}
