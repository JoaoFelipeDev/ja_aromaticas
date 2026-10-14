export const supabaseUrl = import.meta.env["VITE_SUPABASE_URL"];
export const supabaseKey = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"];

export function assertSupabaseEnv() {
  if (!supabaseUrl || !supabaseKey) {
    throw new Error("Defina VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY em .env.local");
  }
}
