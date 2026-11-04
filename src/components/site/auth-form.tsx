"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { BookOpen, FlaskConical, ShieldCheck, Users } from "lucide-react";
import { api } from "@/lib/client/api";
import { useSession, type User } from "@/lib/client/session";
import { BRAND } from "@/lib/brand";
import { Button, Field, Input } from "../ui";
import { Logo } from "./header";

const safeNext = (n: string | null) => (n && n.startsWith("/") && !n.startsWith("//") ? n : null);

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const { setUser } = useSession();
  const next = safeNext(params.get("next"));
  const [f, setF] = useState({ name: "", username: "", email: "", login: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { user } =
        mode === "signup"
          ? await api<{ user: User }>("/api/auth/signup", { method: "POST", json: { name: f.name, username: f.username, email: f.email, password: f.password } })
          : await api<{ user: User }>("/api/auth/login", { method: "POST", json: { login: f.login, password: f.password } });
      setUser(user);
      router.push(next ?? (mode === "signup" ? "/roadmap" : "/dashboard"));
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  const other = mode === "login" ? "/signup" : "/login";
  return (
    <div className="grid flex-1 lg:grid-cols-2">
      <div className="flex items-center justify-center px-4 py-14 sm:px-6">
        <div className="w-full max-w-[400px]">
          <h1 className="text-[28px] font-semibold tracking-tight text-ink">{mode === "login" ? "Welcome back" : "Create your free account"}</h1>
          <p className="mt-2 text-[14.5px] text-ink-2">
            {mode === "login" ? "Sign in to your lab, strategies and roadmap." : "Track your learning, save strategies and publish bots. No card, no API keys."}
          </p>
          <form onSubmit={submit} className="mt-8 space-y-4">
            {mode === "signup" ? (
              <>
                <Field label="Name">
                  <Input autoComplete="name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ada Lovelace" />
                </Field>
                <Field label="Username" hint="Shown on your public bots. Letters, numbers, underscores.">
                  <Input
                    required
                    autoComplete="username"
                    pattern="[a-zA-Z0-9_]{3,20}"
                    value={f.username}
                    onChange={(e) => setF({ ...f, username: e.target.value.toLowerCase() })}
                    placeholder="ada_quant"
                  />
                </Field>
                <Field label="Email">
                  <Input required type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
                </Field>
              </>
            ) : (
              <Field label="Email or username">
                <Input required autoFocus autoComplete="username" value={f.login} onChange={(e) => setF({ ...f, login: e.target.value })} />
              </Field>
            )}
            <Field label="Password" hint={mode === "signup" ? "At least 8 characters." : undefined}>
              <Input
                required
                type="password"
                minLength={mode === "signup" ? 8 : undefined}
                autoComplete={mode === "signup" ? "new-password" : "current-password"}
                value={f.password}
                onChange={(e) => setF({ ...f, password: e.target.value })}
              />
            </Field>
            {error && <p className="rounded-xl border border-bad/30 bg-bad/5 px-3 py-2 text-[13px] text-bad">{error}</p>}
            <Button type="submit" variant="primary" size="lg" className="w-full" loading={busy}>
              {mode === "login" ? "Sign in" : "Create account"}
            </Button>
          </form>
          <p className="mt-6 text-center text-[13.5px] text-ink-3">
            {mode === "login" ? "New here? " : "Already have an account? "}
            <Link href={next ? `${other}?next=${encodeURIComponent(next)}` : other} className="font-medium text-accent hover:underline">
              {mode === "login" ? "Create an account" : "Sign in"}
            </Link>
          </p>
        </div>
      </div>
      <div className="relative hidden overflow-hidden border-l border-line bg-bg-elev lg:block">
        <div className="bg-grid absolute inset-0 opacity-70" />
        <div className="glow absolute -right-40 -top-40 h-[500px] w-[700px]" />
        <div className="relative flex h-full flex-col justify-center px-14">
          <Logo />
          <p className="mt-6 max-w-md text-[22px] font-medium leading-snug tracking-tight text-ink">{BRAND.tagline}</p>
          <ul className="mt-10 space-y-5">
            {[
              { icon: BookOpen, t: "A full academy with hands-on labs", d: "From candles to walk-forward analysis." },
              { icon: FlaskConical, t: "Build visually, in code or in plain English", d: "Backtest on free Yahoo Finance and Binance data." },
              { icon: ShieldCheck, t: "Honest reports", d: "Realistic fills, costs, Monte Carlo, lookahead checks and a graded verdict." },
              { icon: Users, t: "Publish and fork bots", d: "Every public no-code bot is re-verified on our server." },
            ].map((x) => (
              <li key={x.t} className="flex gap-4">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl border border-line-strong bg-surface text-accent">
                  <x.icon className="size-5" />
                </span>
                <div>
                  <div className="text-[14.5px] font-medium text-ink">{x.t}</div>
                  <div className="text-[13.5px] text-ink-3">{x.d}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
