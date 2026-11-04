import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  BookOpen,
  Bot,
  Code2,
  Dices,
  FlaskConical,
  GitFork,
  LibraryBig,
  Map,
  ScanSearch,
  ShieldCheck,
  Shuffle,
  Sparkles,
  Target,
  TrendingUp,
  Workflow,
} from "lucide-react";
import { CommunityTeaser } from "@/components/site/community-teaser";
import { SiteFooter } from "@/components/site/header";
import { HeroVisual } from "@/components/site/landing-visual";
import { Badge, ButtonLink } from "@/components/ui";
import { INDICATORS } from "@/engine/registry";
import { TEMPLATES } from "@/engine/templates";
import { BRAND } from "@/lib/brand";
import { LIBRARY, shortCite } from "@/lib/library";
import { getCourses } from "@/lib/server/content";

export default function Home() {
  const courses = getCourses();
  const lessons = courses.reduce((n, c) => n + c.lessons.length, 0);

  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="bg-grid pointer-events-none absolute inset-0 [mask-image:radial-gradient(70%_60%_at_50%_0%,black,transparent)]" />
        <div className="glow pointer-events-none absolute -top-56 left-1/2 h-[560px] w-[1100px] -translate-x-1/2" />
        <div className="relative mx-auto grid max-w-[1280px] items-center gap-16 px-4 pb-24 pt-16 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-24">
          <div className="animate-fade-up">
            <Badge tone="accent">
              <Sparkles className="size-3" /> Free market data · no API keys · no credit card
            </Badge>
            <h1 className="mt-6 text-[44px] font-semibold leading-[1.04] tracking-[-0.03em] text-ink sm:text-[60px]">
              Turn trading ideas into <span className="text-gradient">tested algorithms.</span>
            </h1>
            <p className="mt-6 max-w-xl text-[18px] leading-relaxed text-ink-2">
              Learn the craft in a structured academy, build strategies visually, in code or in plain English, and get a professional backtest report that tells you the truth — before the market does.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <ButtonLink href="/lab" variant="primary" size="lg">
                Open the Strategy Lab <ArrowRight className="size-4" />
              </ButtonLink>
              <ButtonLink href="/roadmap" variant="secondary" size="lg">
                <Map className="size-4" /> Get my roadmap
              </ButtonLink>
            </div>
            <div className="num mt-10 grid max-w-lg grid-cols-3 gap-6 border-t border-line pt-6">
              {[
                [String(lessons), "lessons & labs"],
                [String(INDICATORS.length), "indicators"],
                ["40+", "report metrics"],
              ].map(([v, l]) => (
                <div key={l}>
                  <div className="text-[26px] font-semibold tracking-tight text-ink">{v}</div>
                  <div className="text-[12.5px] text-ink-3">{l}</div>
                </div>
              ))}
            </div>
          </div>
          <HeroVisual />
        </div>
      </section>

      {/* Markets strip */}
      <section className="border-y border-line bg-bg-elev/60">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-center gap-x-10 gap-y-3 px-4 py-5 text-[13px] text-ink-3 sm:px-6">
          <span className="font-medium text-ink-2">Test on real history:</span>
          {["US stocks & ETFs", "NSE / BSE India", "Crypto (Binance)", "Forex", "Gold & oil futures", "Global indices"].map((m) => (
            <span key={m}>{m}</span>
          ))}
        </div>
      </section>

      {/* Three pillars */}
      <section className="mx-auto max-w-[1280px] px-4 py-24 sm:px-6">
        <div className="max-w-2xl">
          <div className="text-[13px] font-semibold uppercase tracking-[0.14em] text-accent">One platform, the whole journey</div>
          <h2 className="mt-3 text-[36px] font-semibold leading-tight tracking-tight text-ink">Learn it. Build it. Prove it.</h2>
          <p className="mt-4 text-[16.5px] leading-relaxed text-ink-2">Most traders learn from videos, build in a spreadsheet and test with wishful thinking. Here every step connects to the next.</p>
        </div>
        <div className="mt-12 grid gap-5 lg:grid-cols-3">
          {[
            {
              icon: BookOpen,
              title: "Academy & roadmap",
              body: `${courses.length} courses, ${lessons} lessons. Answer five questions and get a personal path. Every lesson ends with a lab that opens the strategy on real data.`,
              href: "/learn",
              cta: "Browse the Academy",
            },
            {
              icon: FlaskConical,
              title: "Strategy Lab",
              body: `Stack rules visually, write JavaScript, or describe the idea in plain English. ${INDICATORS.length} indicators, stops, targets, trailing exits and ${TEMPLATES.length} templates.`,
              href: "/lab",
              cta: "Build a strategy",
            },
            {
              icon: BarChart3,
              title: "Professional reports",
              body: "Equity, drawdowns, 40+ metrics, Monte Carlo, random-entry tests, parameter sweeps, walk-forward and a lookahead check — with a plain-English verdict.",
              href: "/lab?template=sma-crossover",
              cta: "See a live report",
            },
          ].map((f) => (
            <Link key={f.title} href={f.href} className="group relative overflow-hidden rounded-3xl border border-line bg-surface/50 p-7 transition-all hover:-translate-y-1 hover:border-accent/35">
              <div className="absolute -right-16 -top-16 size-48 rounded-full bg-accent/10 blur-3xl transition-opacity group-hover:opacity-100 sm:opacity-60" />
              <span className="relative grid size-12 place-items-center rounded-2xl border border-line-strong bg-bg-elev text-accent">
                <f.icon className="size-6" />
              </span>
              <h3 className="relative mt-6 text-[20px] font-semibold text-ink">{f.title}</h3>
              <p className="relative mt-2.5 text-[14.5px] leading-relaxed text-ink-2">{f.body}</p>
              <span className="relative mt-6 inline-flex items-center gap-1.5 text-[14px] font-medium text-accent">
                {f.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Three ways to build */}
      <section className="border-y border-line bg-bg-elev/50">
        <div className="mx-auto max-w-[1280px] px-4 py-24 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-[36px] font-semibold leading-tight tracking-tight text-ink">Three ways to build. One honest engine.</h2>
            <p className="mt-4 text-[16.5px] text-ink-2">Switch between them at any time. Whatever you build runs through the same fills, costs and analysis.</p>
          </div>
          <div className="mt-14 grid gap-5 lg:grid-cols-3">
            <div className="rounded-3xl border border-line bg-surface/60 p-6">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                <Sparkles className="size-4 text-accent" /> Plain English
              </div>
              <div className="mt-5 rounded-2xl border border-accent/20 bg-bg/60 p-4 text-[13.5px] leading-relaxed text-ink-2">
                “Buy when RSI 14 drops below 30 while price is above the 200 SMA, sell when RSI goes above 70, 5% stop loss”
              </div>
              <div className="mt-3 space-y-1.5 text-[12.5px] text-ink-2">
                {["Long entry: RSI(14) below 30 AND Close above SMA(200)", "Long exit: RSI(14) above 70", "Stop-loss 5%"].map((l) => (
                  <div key={l} className="flex gap-2">
                    <BadgeCheck className="mt-0.5 size-3.5 shrink-0 text-good" /> {l}
                  </div>
                ))}
              </div>
              <p className="mt-5 text-[13px] text-ink-3">Built-in offline parser, or plug in any free local LLM (Ollama) for richer drafts.</p>
            </div>
            <div className="rounded-3xl border border-line bg-surface/60 p-6">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                <Workflow className="size-4 text-accent-2" /> Visual rules
              </div>
              <div className="mt-5 space-y-2">
                {[
                  ["EMA(20)", "crosses above", "EMA(50)"],
                  ["ADX(14)", "is above", "25"],
                  ["Close", "is above", "SMA(200)"],
                ].map(([a, op, b], k) => (
                  <div key={k}>
                    {k > 0 && <div className="pl-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-3">and</div>}
                    <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-bg/50 p-2 text-[12px]">
                      <span className="num rounded-lg border border-line-strong bg-bg-elev px-2 py-0.5 text-ink">{a}</span>
                      <span className="text-ink-3">{op}</span>
                      <span className="num rounded-lg border border-line-strong bg-bg-elev px-2 py-0.5 text-[#c4bbff]">{b}</span>
                    </div>
                  </div>
                ))}
              </div>
              <p className="mt-5 text-[13px] text-ink-3">No code. Every operand is editable — any indicator, any price, any lookback, with stops, targets and trailing exits.</p>
            </div>
            <div className="rounded-3xl border border-line bg-surface/60 p-6">
              <div className="flex items-center gap-2 text-[13px] font-semibold text-ink">
                <Code2 className="size-4 text-[#6fb8ff]" /> JavaScript
              </div>
              <pre className="mt-5 overflow-x-auto rounded-2xl border border-line bg-[#070a12] p-4 font-mono text-[11.5px] leading-relaxed text-ink-2">
                <span className="text-[#b9a8ff]">function</span> <span className="text-[#6fb8ff]">onBar</span>({"{ ind, position, buy, exit }"}) {"{\n"}
                {"  "}<span className="text-[#b9a8ff]">if</span> (position.side === <span className="text-[#7fe0b5]">&quot;flat&quot;</span> &&{"\n"}
                {"      "}crossover(ind.fast, ind.slow)){"\n"}
                {"    "}buy({"{ stopLoss: bar.close - 2 * last(ind.atr) }"});{"\n"}
                {"  "}<span className="text-[#b9a8ff]">if</span> (crossunder(ind.fast, ind.slow)) exit();{"\n"}
                {"}"}
              </pre>
              <p className="mt-5 text-[13px] text-ink-3">Runs in an isolated browser sandbox with a full indicator library, custom sizing and per-trade stops.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Honesty */}
      <section className="mx-auto max-w-[1280px] px-4 py-24 sm:px-6">
        <div className="grid gap-14 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <div className="text-[13px] font-semibold uppercase tracking-[0.14em] text-accent-2">Built not to fool you</div>
            <h2 className="mt-3 text-[36px] font-semibold leading-tight tracking-tight text-ink">A backtest that looks too good usually is.</h2>
            <p className="mt-4 text-[16.5px] leading-relaxed text-ink-2">
              The engine is event-driven and conservative by default, and the report actively hunts for the usual ways a strategy fools its author. Every indicator is unit-tested against an independent reference implementation.
            </p>
            <ButtonLink href="/learn/backtesting-pro" variant="secondary" className="mt-8">
              How the engine works <ArrowRight className="size-4" />
            </ButtonLink>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              { icon: TrendingUp, t: "Realistic fills", d: "Signals at the close fill at the next open. Commission, slippage, gaps through stops — all modelled." },
              { icon: ScanSearch, t: "Lookahead detector", d: "Re-runs your strategy on truncated history and flags any decision that peeked at the future." },
              { icon: Dices, t: "Monte Carlo & random entries", d: "1,000 trade resamples and 300 random-entry strategies show whether your edge beats luck." },
              { icon: Shuffle, t: "Sweeps & walk-forward", d: "Parameter heatmaps, anchored walk-forward and the Deflated Sharpe Ratio expose curve fitting." },
              { icon: Target, t: "Graded verdict", d: "A 0–100 score built on risk-adjusted return, drawdown, confidence and robustness, explained in plain English." },
              { icon: ShieldCheck, t: "Verified community stats", d: "No-code bots are re-run on our server when published, so the numbers on a card can be trusted." },
            ].map((x) => (
              <div key={x.t} className="rounded-2xl border border-line bg-surface/40 p-5">
                <x.icon className="size-5 text-accent-2" />
                <div className="mt-3 text-[15px] font-semibold text-ink">{x.t}</div>
                <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-3">{x.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Research Library */}
      <section className="border-t border-line">
        <div className="mx-auto max-w-[1280px] px-4 py-24 sm:px-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl flex-1">
              <div className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.14em] text-accent-2">
                <LibraryBig className="size-4" /> Research Library
              </div>
              <h2 className="mt-3 text-[36px] font-semibold leading-tight tracking-tight text-ink">Ideas from the research, ready to run.</h2>
              <p className="mt-4 text-[16.5px] leading-relaxed text-ink-2">
                Strategies from finance journals and trading classics — each with its rationale, sources and failure modes, labelled peer-reviewed or practitioner, and backtested live on free data with one click.
              </p>
            </div>
            <ButtonLink href="/library" variant="secondary">
              Browse the library <ArrowRight className="size-4" />
            </ButtonLink>
          </div>
          <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {["turn-of-month", "time-series-momentum", "halloween", "turtle-breakout"].map((id) => {
              const e = LIBRARY.find((x) => x.id === id)!;
              return (
                <Link key={id} href={`/library/${id}`} className="group rounded-2xl border border-line bg-surface/40 p-5 transition-colors hover:border-line-strong hover:bg-surface/70">
                  <div className="text-[11.5px] font-medium uppercase tracking-[0.08em] text-ink-3">{e.category}</div>
                  <div className="mt-2 text-[15px] font-semibold text-ink group-hover:text-white">{e.name}</div>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-ink-3">{e.tagline}</p>
                  <div className="mt-4 border-t border-line pt-3 text-[12px] text-ink-3">
                    {shortCite(e.sources[0])}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      {/* Community */}
      <section className="border-t border-line bg-bg-elev/50">
        <div className="mx-auto max-w-[1280px] px-4 py-24 sm:px-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-end">
            <div className="max-w-2xl flex-1">
              <div className="flex items-center gap-2 text-[13px] font-semibold uppercase tracking-[0.14em] text-accent">
                <Bot className="size-4" /> Community
              </div>
              <h2 className="mt-3 text-[36px] font-semibold leading-tight tracking-tight text-ink">Publish your bots. Fork the best ones.</h2>
              <p className="mt-4 text-[16.5px] leading-relaxed text-ink-2">Share strategies with their full report. Anyone can re-run a public bot on today&apos;s data, test it on another market, or fork it and improve it.</p>
            </div>
            <ButtonLink href="/community" variant="secondary">
              <GitFork className="size-4" /> Explore public bots
            </ButtonLink>
          </div>
          <CommunityTeaser />
        </div>
      </section>

      {/* CTA */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -bottom-40 left-1/2 h-[520px] w-[1000px] -translate-x-1/2 bg-[radial-gradient(closest-side,rgb(139_124_255/0.2),transparent)]" />
        <div className="relative mx-auto max-w-3xl px-4 py-28 text-center sm:px-6">
          <h2 className="text-[40px] font-semibold leading-tight tracking-tight text-ink">Your first backtest is one click away.</h2>
          <p className="mx-auto mt-4 max-w-xl text-[17px] text-ink-2">{BRAND.description}</p>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <ButtonLink href="/lab?template=sma-crossover" variant="primary" size="lg">
              Run the Golden Cross on SPY <ArrowRight className="size-4" />
            </ButtonLink>
            <ButtonLink href="/signup" variant="secondary" size="lg">
              Create free account
            </ButtonLink>
          </div>
        </div>
      </section>
      <SiteFooter />
    </>
  );
}
