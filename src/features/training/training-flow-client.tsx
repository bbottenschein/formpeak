"use client";

import dynamic from "next/dynamic";

/**
 * Das Training liest seinen gespeicherten Stand aus dem Gerät (localStorage) – deshalb nur im
 * Browser rendern, nicht auf dem Server.
 */
export const TrainingFlowClient = dynamic(() => import("./training-flow").then((m) => m.TrainingFlow), {
  ssr: false,
  // Kurzer Platzhalter statt leerer Seite, bis der gespeicherte Stand geladen ist.
  loading: () => (
    <div className="flex flex-col gap-6" aria-busy="true">
      <div className="h-1 w-full rounded-full bg-line" />
      <div className="h-10 w-2/3 rounded-md bg-surface" />
      <div className="h-40 w-full rounded-xl bg-surface" />
    </div>
  ),
});
