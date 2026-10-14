import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { AnnouncementBar, Footer, Logo } from "./common";
import { useCart } from "./cart";

export function ShopFrame({ title, children }: { title: string; children: ReactNode }) {
  const { count, setOpen } = useCart();
  return (
    <div className="min-h-screen bg-background">
      <AnnouncementBar />
      <header className="border-b border-gold/30">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link to="/" aria-label="JS Aromas"><Logo className="h-16" /></Link>
          <button onClick={() => setOpen(true)} className="text-[0.68rem] uppercase tracking-[0.2em] text-gold-deep" aria-label="Sacola">
            Sacola ({count})
          </button>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-6 py-14">
        <p className="eyebrow">JS Aromas</p>
        <h1 className="mt-3 text-4xl md:text-5xl">{title}</h1>
        <div className="gold-line mt-6" />
        <div className="mt-8">{children}</div>
      </main>
      <Footer />
    </div>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block text-left">
      <span className="eyebrow">{label}</span>
      <div className="mt-2">{children}</div>
    </label>
  );
}

export const fieldClass = "w-full border border-border bg-background px-5 py-3 text-sm outline-none focus:border-gold";
