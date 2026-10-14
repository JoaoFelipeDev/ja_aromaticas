import { createBrowserClient } from "@supabase/ssr";
import { assertSupabaseEnv, supabaseKey, supabaseUrl } from "@/lib/env";

export function getBrowserSupabase() {
  assertSupabaseEnv();
  return createBrowserClient(supabaseUrl, supabaseKey);
}
