"use client";

import { useEffect } from "react";
import { trackEvent } from "./actions";

/** Zählt einen App-Start pro Browser-Sitzung (für „Zeit bis Trainingsstart“). */
export function AppOpen() {
  useEffect(() => {
    try {
      if (sessionStorage.getItem("formpeak:open")) return;
      sessionStorage.setItem("formpeak:open", "1");
    } catch {
      // Ohne Speicher: einmal pro Seitenaufruf ist auch in Ordnung.
    }
    trackEvent("app_open").catch(() => {});
  }, []);
  return null;
}
