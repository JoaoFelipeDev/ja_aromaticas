import { createClient } from "@supabase/supabase-js";
import { supabaseUrl } from "@/lib/env";

export function createAdminSupabase() {
  const key = typeof process === "undefined" ? undefined : process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!supabaseUrl || !key) return null;
  return createClient(supabaseUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
