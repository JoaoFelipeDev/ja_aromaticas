import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Field, fieldClass, ShopFrame } from "@/components/shop/frame";
import { useAuth } from "@/components/shop/auth";

export const Route = createFileRoute("/redefinir")({
  head: () => ({ meta: [{ title: "Nova senha — JS Aromas" }] }),
  component: Redefinir,
});

function Redefinir() {
  const { updatePassword } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <ShopFrame title="Nova senha">
      <form
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          setPending(true);
          setError(null);
          void updatePassword(password).then((message) => {
            setPending(false);
            if (message) setError(message);
            else void navigate({ to: "/conta" });
          });
        }}
      >
        <Field label="Nova senha">
          <input className={fieldClass} type="password" required minLength={6} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} />
        </Field>
        {error && <p className="text-sm text-destructive">{error}</p>}
        <button className="btn-gold w-full py-4 disabled:opacity-50" disabled={pending}>{pending ? "Salvando…" : "Salvar senha"}</button>
      </form>
    </ShopFrame>
  );
}
