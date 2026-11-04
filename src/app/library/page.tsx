import type { Metadata } from "next";
import { BookMarked, Library, ScrollText } from "lucide-react";
import { Screener } from "@/components/library/screener";
import { SiteFooter } from "@/components/site/header";
import { Badge, ButtonLink } from "@/components/ui";
import { LIBRARY, METHOD_SOURCES, scholarUrl } from "@/lib/library";

export const metadata: Metadata = {
  title: "Research Library",
  description: "Documented trading strategies from academic research and practitioner classics, with sources, caveats and live backtests on free data.",
};

export default function LibraryPage() {
  const peer = LIBRARY.filter((e) => e.evidence === "Peer-reviewed").length;
  const sources = new Set(LIBRARY.flatMap((e) => e.sources.map((s) => s.title))).size;
  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div className="glow pointer-events-none absolute -top-48 left-1/4 h-[380px] w-[760px]" />
        <div className="relative mx-auto max-w-[1400px] px-4 py-12 sm:px-6">
          <Badge tone="accent">
            <Library className="size-3" /> Research Library
          </Badge>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight text-ink">Strategies from the research, ready to test.</h1>
          <p className="mt-3 max-w-3xl text-[16px] leading-relaxed text-ink-2">
            Each entry documents a published or widely used trading idea — what it is, why it might work, where it comes from and how it fails — and runs in the Strategy Lab on free market data. The numbers are
            computed live by our engine, not copied from the papers.
          </p>
          <div className="num mt-6 flex flex-wrap gap-x-8 gap-y-2 text-[13.5px] text-ink-3">
            <span>
              <span className="text-[20px] font-semibold text-ink">{LIBRARY.length}</span> strategies
            </span>
            <span>
              <span className="text-[20px] font-semibold text-ink">{peer}</span> backed by peer-reviewed research
            </span>
            <span>
              <span className="text-[20px] font-semibold text-ink">{sources}</span> cited papers &amp; books
            </span>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1400px] px-4 py-8 sm:px-6">
        <Screener />

        <div className="mt-10 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <div className="glass rounded-2xl p-6">
            <div className="flex items-center gap-2 text-[15px] font-semibold text-ink">
              <ScrollText className="size-4 text-accent" /> Read this before trusting any backtest
            </div>
            <ul className="mt-3 space-y-2.5 text-[13.5px] leading-relaxed text-ink-2">
              <li>
                <span className="font-medium text-ink">Published edges shrink.</span> Anomalies documented in journals tend to earn noticeably less after publication, as investors trade on them. Expect the recent
                years in the Returns tab to look weaker than the paper.
              </li>
              <li>
                <span className="font-medium text-ink">Many ideas were tried.</span> With hundreds of factors and rules tested on the same data, some look great by luck alone. That is why the Robustness tab
                reports a Deflated Sharpe Ratio and a random-entry benchmark.
              </li>
              <li>
                <span className="font-medium text-ink">“Adapted” means adapted.</span> Several findings come from portfolios of many assets; here they run on one market. Each entry says exactly how our
                version differs from the source.
              </li>
            </ul>
            <div className="mt-4 space-y-1.5 border-t border-line pt-4 text-[12.5px] text-ink-3">
              {METHOD_SOURCES.map((s) => (
                <div key={s.title}>
                  {s.authors} ({s.year}). <a href={scholarUrl(s)} target="_blank" rel="noreferrer" className="text-ink-2 hover:text-ink hover:underline">{s.title}</a>. <i>{s.venue}</i>.
                </div>
              ))}
            </div>
          </div>
          <div className="glass flex flex-col rounded-2xl p-6">
            <div className="flex items-center gap-2 text-[15px] font-semibold text-ink">
              <BookMarked className="size-4 text-accent-2" /> New to strategy research?
            </div>
            <p className="mt-3 flex-1 text-[13.5px] leading-relaxed text-ink-2">
              The Backtesting Pro course explains every number in these reports — Sharpe, drawdowns, overfitting, walk-forward tests — so you can judge a strategy instead of trusting it.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <ButtonLink href="/learn/backtesting-pro" size="sm" variant="secondary">
                Backtesting Pro
              </ButtonLink>
              <ButtonLink href="/roadmap" size="sm" variant="ghost">
                Your roadmap
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>
      <SiteFooter />
    </>
  );
}
