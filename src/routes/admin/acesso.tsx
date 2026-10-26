import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Field, fieldClass } from "@/components/admin/ui";
import { useAuth } from "@/components/shop/auth";
import { Logo } from "@/components/shop/common";
import { claimAdmin, isAdminUser } from "@/lib/admin/auth";
import { getBrowserSupabase } from "@/lib/supabase/browser";

export const Route = createFileRoute("/admin/acesso")({
  head: () => ({ meta: [{ title: "Acesso ao painel — JS Aromas" }] }),
  component: Acesso,
});

async function enterPanel() {
  const claimed = await claimAdmin().catch(() => false);
  if (claimed) await getBrowserSupabase().auth.refreshSession();
}

function Acesso() {
  const { user, loading, signIn, signOut } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isAdmin = isAdminUser(user);

  useEffect(() => {
    if (!loading && isAdmin) void navigate({ to: "/admin" });
  }, [isAdmin, loading, navigate]);

  const goAdmin = async () => {
    await enterPanel();
    const { data } = await getBrowserSupabase().auth.getUser();
    if (isAdminUser(data.user) || isAdmin) {
      void navigate({ to: "/admin" });
      return;
    }
    setError("Esta conta ainda não é administradora. Peça para quem já opera a loja marcar o seu acesso.");
    setPending(false);
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6">
      <Link to="/" aria-label="JS Aromas"><Logo className="h-16" /></Link>
      <p className="eyebrow mt-8">Painel</p>
      <h1 className="mt-3 font-serif text-4xl">Entrar como admin</h1>
      {loading || isAdmin ? (
        <p className="mt-6 text-sm">Abrindo o painel…</p>
      ) : !user ? (
        <form
          className="mt-8 space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            setPending(true);
            setError(null);
            void signIn(email.trim(), password).then((message) => {
              if (message) {
                setPending(false);
                setError(message);
                return;
              }
              void goAdmin();
            });
          }}
        >
          <Field label="E-mail">
            <input className={fieldClass} type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
          </Field>
          <Field label="Senha">
            <input className={fieldClass} type="password" required minLength={6} autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} />
          </Field>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <button className="btn-gold w-full py-4 disabled:opacity-50" disabled={pending}>
            {pending ? "Entrando…" : "Entrar no painel"}
          </button>
        </form>
      ) : (
        <div className="mt-8 space-y-4">
          <p className="text-sm">Você está como {user.email}.</p>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <button
            type="button"
            className="btn-gold px-8 py-3 disabled:opacity-50"
            disabled={pending}
            onClick={() => {
              setPending(true);
              setError(null);
              void goAdmin();
            }}
          >
            {pending ? "Abrindo…" : "Entrar no painel"}
          </button>
          <button type="button" className="block text-sm text-muted-foreground" onClick={() => void signOut()}>Sair</button>
        </div>
      )}
    </div>
  );
}
