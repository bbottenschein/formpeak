/** Öffnet den KI-Chat (Tab „Coach“ und Stellen in der App, z. B. „Frag den Coach“). */
export const COACH_EVENT = "formpeak:coach-open";

export function openCoach(prefill?: string) {
  window.dispatchEvent(new CustomEvent(COACH_EVENT, { detail: typeof prefill === "string" ? prefill : undefined }));
}
