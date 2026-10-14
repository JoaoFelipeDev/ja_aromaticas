import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Field, fieldClass, ShopFrame } from "@/components/shop/frame";
import { useAuth } from "@/components/shop/auth";
import { redirectSearch } from "@/lib/redirect";

export const Route = createFileRoute("/entrar")({
  validateSearch: redirectSearch,
  head: () => ({ meta: [{ title: "Entrar — JS Aromas" }] }),
  component: Entrar,
});

function Entrar() {
  const { redirect } = Route.useSearch();
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <ShopFrame title="Entrar">
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          setPending(true);
          setError(null);
          void signIn(email.trim(), password).then((message) => {
            setPending(false);
            if (message) {
              setError(message);
              return;
            }
            void navigate({ to: redirect });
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
        <button className="btn-gold w-full py-4 disabled:opacity-50" disabled={pending}>{pending ? "Entrando…" : "Entrar"}</button>
      </form>
      <p className="mt-6 text-sm text-muted-foreground">
        Ainda não tem conta?{" "}
        <Link to="/cadastrar" search={{ redirect }} className="text-gold-deep underline-offset-4 hover:underline">Cadastre-se</Link>
      </p>
    </ShopFrame>
  );
}
