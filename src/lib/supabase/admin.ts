import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { supabaseUrl } from "@/lib/env";
import { supabaseSecretKey } from "@/lib/env.server";
import { DB_SCHEMA } from "./schema";

/**
 * Supabase-Client mit dem Secret Key. Umgeht Row Level Security –
 * nur für Jobs und Skripte, nie mit Nutzereingaben direkt.
 */
export function createAdminClient() {
  return createSupabaseClient(supabaseUrl(), supabaseSecretKey(), {
    db: { schema: DB_SCHEMA },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
