"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { BookOpen, ChevronDown, FlaskConical, LayoutDashboard, Library, LibraryBig, LogOut, Map, Menu, Users, X } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { useSession } from "@/lib/client/session";
import { cn } from "@/lib/format";
import { ButtonLink } from "../ui";

export function Logo({ className }: { className?: string }) {
  return (
    <Link href="/" className={cn("flex items-center gap-2.5 font-semibold tracking-tight text-ink", className)}>
      <span className="relative grid size-8 place-items-center overflow-hidden rounded-[10px] bg-[linear-gradient(135deg,#a99cff,#6f5cff_50%,#3ee6c4)] shadow-[0_6px_24px_-6px_rgb(139_124_255/0.8)]">
        <svg viewBox="0 0 24 24" className="size-[18px] text-[#0b0820]" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
          <path d="M3 17l5-5 4 3 8-9" />
          <path d="M15 6h5v5" />
        </svg>
      </span>
      <span className="text-[15px]">{BRAND.name}</span>
    </Link>
  );
}

const NAV = [
  { href: "/learn", label: "Academy", icon: BookOpen },
  { href: "/roadmap", label: "Roadmap", icon: Map },
  { href: "/library", label: "Library", icon: LibraryBig },
  { href: "/lab", label: "Strategy Lab", icon: FlaskConical },
  { href: "/community", label: "Community", icon: Users },
];

// usePathname() is runtime data on dynamic routes, so the path-aware header streams in behind
// an identical fallback (minus the active-link highlight).
export function SiteHeader() {
  return (
    <Suspense fallback={<HeaderView pathname="" />}>
      <PathHeader />
    </Suspense>
  );
}

function PathHeader() {
  return <HeaderView pathname={usePathname()} />;
}

function HeaderView({ pathname }: { pathname: string }) {
  const router = useRouter();
  const { user, loading, logout } = useSession();
  const [open, setOpen] = useState(false);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: MouseEvent) => menuRef.current && !menuRef.current.contains(e.target as Node) && setMenu(false);
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const active = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-bg/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-6 px-4 sm:px-6">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={cn("rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors", active(n.href) ? "bg-white/[0.06] text-ink" : "text-ink-2 hover:text-ink")}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {loading ? (
            <div className="h-9 w-28" />
          ) : user ? (
            <>
              <ButtonLink href="/dashboard" variant="ghost" size="sm" className="hidden sm:inline-flex">
                <LayoutDashboard className="size-4" /> Dashboard
              </ButtonLink>
              <div className="relative" ref={menuRef}>
                <button onClick={() => setMenu((v) => !v)} className="flex items-center gap-2 rounded-xl border border-line px-2 py-1.5 hover:bg-white/5">
                  <span className="grid size-7 place-items-center rounded-lg bg-gradient-to-br from-accent/70 to-accent-2/60 text-[12px] font-semibold uppercase text-[#0b0820]">
                    {user.name.slice(0, 1)}
                  </span>
                  <ChevronDown className="size-3.5 text-ink-3" />
                </button>
                {menu && (
                  <div className="animate-fade-up absolute right-0 top-12 w-56 rounded-xl border border-line-strong bg-surface-2 p-1.5 shadow-2xl">
                    <div className="px-3 py-2">
                      <div className="truncate text-sm font-medium">{user.name}</div>
                      <div className="truncate text-xs text-ink-3">@{user.username}</div>
                    </div>
                    <div className="my-1 h-px bg-line" />
                    {[
                      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
                      { href: "/strategies", label: "My strategies", icon: Library },
                      { href: `/u/${user.username}`, label: "Public profile", icon: Users },
                    ].map((i) => (
                      <Link key={i.href} href={i.href} onClick={() => setMenu(false)} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-2 hover:bg-white/5 hover:text-ink">
                        <i.icon className="size-4" /> {i.label}
                      </Link>
                    ))}
                    <button
                      onClick={async () => {
                        setMenu(false);
                        await logout();
                        router.push("/");
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-ink-2 hover:bg-white/5 hover:text-ink"
                    >
                      <LogOut className="size-4" /> Sign out
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              <ButtonLink href="/login" variant="ghost" size="sm">
                Sign in
              </ButtonLink>
              <ButtonLink href="/signup" variant="primary" size="sm">
                Start free
              </ButtonLink>
            </>
          )}
          <button className="rounded-lg p-2 text-ink-2 hover:bg-white/5 md:hidden" onClick={() => setOpen((v) => !v)} aria-label="Menu">
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {open && (
        <nav className="border-t border-line px-4 py-3 md:hidden">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-ink-2 hover:bg-white/5">
              <n.icon className="size-4" /> {n.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line">
      <div className="mx-auto grid max-w-[1440px] gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Logo />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-3">{BRAND.tagline}</p>
          <p className="mt-6 max-w-sm text-[12px] leading-relaxed text-ink-3">
            Educational software. Backtests are simulations on historical data and are not a guarantee of future results. Nothing here is financial advice.
          </p>
        </div>
        {[
          { title: "Learn", links: [["Academy", "/learn"], ["Roadmap", "/roadmap"], ["Backtesting course", "/learn/backtesting-pro"], ["Code & AI course", "/learn/code-and-ai"]] },
          { title: "Build", links: [["Strategy Lab", "/lab"], ["Research Library", "/library"], ["Templates", "/lab?templates=1"], ["My strategies", "/strategies"]] },
          { title: "Community", links: [["Public bots", "/community"], ["Top rated", "/community?sort=top"], ["Newest", "/community?sort=new"]] },
        ].map((col) => (
          <div key={col.title}>
            <div className="text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-3">{col.title}</div>
            <ul className="mt-4 space-y-2.5">
              {col.links.map(([label, href]) => (
                <li key={href}>
                  <Link href={href} className="text-sm text-ink-2 hover:text-ink">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line py-5 text-center text-[12px] text-ink-3">
        Market data: Yahoo Finance & Binance public endpoints · © {BRAND.name}
      </div>
    </footer>
  );
}
