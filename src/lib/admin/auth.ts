import { createServerFn } from "@tanstack/react-start";

export { isAdminUser } from "@/lib/admin/role";

export const ensureAdmin = createServerFn({ method: "GET" }).handler(async () => {
  const { requireAdmin } = await import("./auth.server");
  const { user } = await requireAdmin();
  return { id: user.id };
});

export const claimAdmin = createServerFn({ method: "POST" }).handler(async () => {
  const { createServerSupabase } = await import("@/lib/supabase/server");
  const supabase = createServerSupabase();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) throw new Error("Entre na sua conta para reivindicar o painel.");
  const { data, error } = await supabase.rpc("claim_admin");
  if (error) throw new Error(error.message);
  return Boolean(data);
});
