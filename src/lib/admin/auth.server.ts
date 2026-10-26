import { redirect } from "@tanstack/react-router";
import { isAdminUser } from "@/lib/admin/role";
import { createServerSupabase } from "@/lib/supabase/server";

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
