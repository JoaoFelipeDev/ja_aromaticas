import { redirect } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { createServerSupabase } from "@/lib/supabase/server";

export function isAdminUser(user: { app_metadata?: Record<string, unknown> } | null | undefined) {
  return user?.app_metadata?.["role"] === "admin";
}

export async function requireAdmin() {
  const supabase = createServerSupabase();
  const { data } = await supabase.auth.getUser();
  if (!data.user) {
    throw redirect({ to: "/admin/acesso" });
  }
  if (!isAdminUser(data.user)) {
    throw redirect({ to: "/admin/acesso" });
  }
  return { supabase, user: data.user };
}

export const ensureAdmin = createServerFn({ method: "GET" }).handler(async () => {
  const { user } = await requireAdmin();
  return { id: user.id };
});

export const claimAdmin = createServerFn({ method: "POST" }).handler(async () => {
  const supabase = createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Entre na sua conta para reivindicar o painel.");
  const { data, error } = await supabase.rpc("claim_admin");
  if (error) throw new Error(error.message);
  return Boolean(data);
});
