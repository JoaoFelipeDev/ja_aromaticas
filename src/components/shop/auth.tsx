import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import type { User } from "@supabase/supabase-js";
import { getBrowserSupabase } from "@/lib/supabase/browser";

type AuthValue = {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: string | null; confirmEmail: boolean }>;
  resetPassword: (email: string) => Promise<string | null>;
  updatePassword: (password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);
const LOGIN_LOCK_KEY = "js-aromas-login-lock";
const LOGIN_FAIL_LIMIT = 5;
const LOGIN_LOCK_MS = 60_000;

function readLoginLock() {
  if (typeof sessionStorage === "undefined") return { fails: 0, until: 0 };
  try {
    const parsed = JSON.parse(sessionStorage.getItem(LOGIN_LOCK_KEY) ?? "") as { fails?: number; until?: number };
    return { fails: parsed.fails ?? 0, until: parsed.until ?? 0 };
  } catch {
    return { fails: 0, until: 0 };
  }
}

function writeLoginLock(fails: number) {
  const until = fails >= LOGIN_FAIL_LIMIT ? Date.now() + LOGIN_LOCK_MS : 0;
  sessionStorage.setItem(LOGIN_LOCK_KEY, JSON.stringify({ fails, until }));
}

function clearLoginLock() {
  sessionStorage.removeItem(LOGIN_LOCK_KEY);
}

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
      const lock = readLoginLock();
      if (lock.until > Date.now()) {
        const seconds = Math.ceil((lock.until - Date.now()) / 1000);
        return `Muitas tentativas. Aguarde ${seconds}s e tente de novo.`;
      }
      const { error } = await getBrowserSupabase().auth.signInWithPassword({ email, password });
      if (error) {
        writeLoginLock(lock.fails + 1);
        return authErrorMessage(error.message);
      }
      clearLoginLock();
      return null;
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
    async resetPassword(email) {
      const { error } = await getBrowserSupabase().auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/redefinir`,
      });
      return error ? authErrorMessage(error.message) : null;
    },
    async updatePassword(password) {
      const { error } = await getBrowserSupabase().auth.updateUser({ password });
      return error ? authErrorMessage(error.message) : null;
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
