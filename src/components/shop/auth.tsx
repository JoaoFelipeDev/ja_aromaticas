import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { getBrowserSupabase } from "@/lib/supabase/browser";

type AuthValue = {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: string | null; confirmEmail: boolean }>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

function authErrorMessage(message: string) {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login") || lower.includes("invalid credentials")) return "E-mail ou senha incorretos.";
  if (lower.includes("already registered") || lower.includes("already been registered")) return "Este e-mail já está cadastrado.";
  if (lower.includes("password")) return "A senha precisa ter pelo menos 6 caracteres.";
  if (lower.includes("email")) return "Informe um e-mail válido.";
  return "Não foi possível concluir. Tente de novo.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const supabase = getBrowserSupabase();
    void supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const value = useMemo<AuthValue>(() => ({
    user,
    loading,
    async signIn(email, password) {
      const { error } = await getBrowserSupabase().auth.signInWithPassword({ email, password });
      return error ? authErrorMessage(error.message) : null;
    },
    async signUp(email, password, fullName) {
      const { data, error } = await getBrowserSupabase().auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
      });
      if (error) return { error: authErrorMessage(error.message), confirmEmail: false };
      return { error: null, confirmEmail: !data.session };
    },
    async signOut() {
      await getBrowserSupabase().auth.signOut();
    },
  }), [user, loading]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");
  return ctx;
}
