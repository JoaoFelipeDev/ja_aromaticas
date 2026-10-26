import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Field, fieldClass, ShopFrame } from "@/components/shop/frame";
import { useAuth } from "@/components/shop/auth";

export const Route = createFileRoute("/esqueci")({
  head: () => ({ meta: [{ title: "Esqueci a senha — JS Aromas" }] }),
  component: Esqueci,
});

function Esqueci() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <ShopFrame title="Esqueci a senha">
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          setPending(true);
          setError(null);
          void resetPassword(email.trim()).then((message) => {
            setPending(false);
            if (message) setError(message);
            else setNotice("Se esse e-mail existir, enviamos um link para redefinir a senha.");
          });
        }}
      >
        <Field label="E-mail">
          <input className={fieldClass} type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        </Field>
        {error && <p className="text-sm text-destructive">{error}</p>}
        {notice && <p className="text-sm text-muted-foreground">{notice}</p>}
        <button className="btn-gold w-full py-4 disabled:opacity-50" disabled={pending}>{pending ? "Enviando…" : "Enviar link"}</button>
      </form>
      <p className="mt-6 text-sm text-muted-foreground">
        <Link to="/entrar" search={{ redirect: "/conta" }} className="text-gold-deep underline-offset-4 hover:underline">Voltar a entrar</Link>
      </p>
    </ShopFrame>
  );
}
