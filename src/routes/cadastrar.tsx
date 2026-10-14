import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Field, fieldClass, ShopFrame } from "@/components/shop/frame";
import { useAuth } from "@/components/shop/auth";
import { redirectSearch } from "@/lib/redirect";

export const Route = createFileRoute("/cadastrar")({
  validateSearch: redirectSearch,
  head: () => ({ meta: [{ title: "Cadastrar — JS Aromas" }] }),
  component: Cadastrar,
});

function Cadastrar() {
  const { redirect } = Route.useSearch();
  const { signUp } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  return (
    <ShopFrame title="Criar conta">
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          setPending(true);
          setError(null);
          setNotice(null);
          void signUp(email.trim(), password, name.trim()).then((result) => {
            setPending(false);
            if (result.error) {
              setError(result.error);
              return;
            }
            if (result.confirmEmail) {
              setNotice("Enviamos um link de confirmação para o seu e-mail. Depois de confirmar, você já pode entrar.");
              return;
            }
            void navigate({ to: redirect });
          });
        }}
      >
        <Field label="Nome">
          <input className={fieldClass} required autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <Field label="E-mail">
          <input className={fieldClass} type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        </Field>
        <Field label="Senha">
          <input className={fieldClass} type="password" required minLength={6} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </Field>
        {error && <p className="text-sm text-destructive">{error}</p>}
        {notice && <p className="text-sm text-muted-foreground">{notice}</p>}
        <button className="btn-gold w-full py-4 disabled:opacity-50" disabled={pending}>{pending ? "Criando…" : "Criar conta"}</button>
      </form>
      <p className="mt-6 text-sm text-muted-foreground">
        Já tem conta?{" "}
        <Link to="/entrar" search={{ redirect }} className="text-gold-deep underline-offset-4 hover:underline">Entrar</Link>
      </p>
    </ShopFrame>
  );
}
