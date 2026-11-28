import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Alles außer statischen Dateien, Bildern, Manifest, Icons und Service Worker.
    // /api/jobs/* schützt sich selbst über JOBS_SECRET, /api/health über das persönliche Token.
    "/((?!_next/static|_next/image|api/jobs|api/health|favicon.ico|manifest.webmanifest|sw.js|icons/|.*\\.(?:png|svg|ico|webp)$).*)",
  ],
};
