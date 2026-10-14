import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { deleteCookie, getCookies, setCookie } from "@tanstack/react-start/server";
import { assertSupabaseEnv, supabaseKey, supabaseUrl } from "@/lib/env";

export function createServerSupabase() {
  assertSupabaseEnv();
  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        return Object.entries(getCookies()).map(([name, value]) => ({ name, value }));
      },
      setAll(cookiesToSet) {
        for (const cookie of cookiesToSet) {
          const options = cookie.options as CookieOptions | undefined;
          if (cookie.value) setCookie(cookie.name, cookie.value, options);
          else deleteCookie(cookie.name, options);
        }
      },
    },
  });
}
