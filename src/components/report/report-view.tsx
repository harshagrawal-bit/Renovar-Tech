"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, BookOpen, CheckCircle2, Download, Info, ShieldAlert, ShieldCheck, XCircle } from "lucide-react";
import type { Insight } from "@/engine/analysis";
import type { Report } from "@/engine/report";
import type { BacktestSettings, StrategyDoc, Bars } from "@/engine/types";
import { cn, fmtDate, fmtMoney, fmtNum, fmtPct, fmtPrice, tone } from "@/lib/format";
import { AnnualBars, Histogram, MonteCarloFan, MonthlyHeatmap } from "../charts/svg";
import { EquityChart, TimeSeriesChart } from "../charts/tv";
import { Badge, Card, CardHeader, Segmented, Stat, Tabs, Toggle } from "../ui";
import { RobustnessPanel } from "./robustness";

export type ReportTab = "overview" | "returns" | "trades" | "risk" | "robustness" | "verdict";

export const GRADE_STYLE: Record<string, string> = {
  "A+": "from-[#3ee6c4] to-[#26c281] text-[#04130d]",
  A: "from-[#5fe3cf] to-[#3ee6c4] text-[#04130d]",
  B: "from-[#8b7cff] to-[#6aa8ff] text-[#0b0820]",
  C: "from-[#f5d36a] to-[#f5b84a] text-[#1a1203]",
  D: "from-[#ffae73] to-[#ff8a65] text-[#1a0a03]",
  F: "from-[#ff8a8a] to-[#f0616d] text-[#1a0306]",
};

export function GradeBadge({ grade, size = "md" }: { grade: string; size?: "sm" | "md" | "lg" }) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center rounded-xl bg-gradient-to-br font-bold tracking-tight shadow-lg",
        GRADE_STYLE[grade] ?? GRADE_STYLE.F,
        size === "lg" ? "size-16 text-2xl" : size === "md" ? "size-11 text-lg" : "size-8 rounded-lg text-sm",
      )}
    >
      {grade}
    </span>
  );
}

const ICON: Record<Insight["level"], ReactNode> = {
  good: <CheckCircle2 className="size-4 text-good" />,
  warn: <AlertTriangle className="size-4 text-warn" />,
  bad: <XCircle className="size-4 text-bad" />,
  info: <Info className="size-4 text-info" />,
};

export function InsightRow({ i }: { i: Insight }) {
  return (
    <div className="flex gap-3 rounded-xl border border-line bg-surface/50 p-3.5">
      <div className="mt-0.5 shrink-0">{ICON[i.level]}</div>
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] font-medium text-ink">{i.title}</div>
        <p className="mt-0.5 text-[13px] leading-relaxed text-ink-2">{i.detail}</p>
        {i.lesson && (
          <Link href={`/learn/${i.lesson}`} className="mt-1.5 inline-flex items-center gap-1 text-[12px] font-medium text-accent hover:underline">
            <BookOpen className="size-3.5" /> Learn why
          </Link>
        )}
      </div>
    </div>
  );
}

function Section({ title, subtitle, children, action, className }: { title: ReactNode; subtitle?: ReactNode; children: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader title={title} subtitle={subtitle} action={action} />
      <div className="p-5 pt-4">{children}</div>
    </Card>
  );
}

function Row({ label, value, tone: t, hint }: { label: ReactNode; value: ReactNode; tone?: string; hint?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line py-2 text-[13px] last:border-0" title={hint}>
      <span className="text-ink-3">{label}</span>
      <span className={cn("num font-medium text-ink", t)}>{value}</span>
    </div>
  );
}

const EXIT_LABEL: Record<string, string> = { signal: "Exit rule", stop: "Stop-loss", target: "Take-profit", trail: "Trailing stop", time: "Time stop", end: "End of test", reverse: "Reversed" };

export function ReportView({
  report,
  currency,
  bars,
  settings,
  doc,
  codeParams,
  tab,
  onTab,
  onEvent,
}: {
  report: Report;
  currency: string;
  bars?: Bars;
  settings?: BacktestSettings;
  doc?: StrategyDoc;
  codeParams?: Record<string, number>;
  tab: ReportTab;
  onTab: (t: ReportTab) => void;
  onEvent?: (key: string) => void;
}) {
  const m = report.metrics;
  const v = report.verdict;
  return (
    <div className="animate-fade-up">
      <Tabs
        value={tab}
        onChange={onTab}
        tabs={[
          { value: "overview", label: "Overview" },
          { value: "returns", label: "Returns" },
          { value: "trades", label: `Trades · ${m.trades}` },
          { value: "risk", label: "Risk & Monte Carlo" },
          { value: "robustness", label: "Robustness" },
          {
            value: "verdict",
            label: (
              <span className="flex items-center gap-1.5">
                Verdict <GradeBadge grade={v.grade} size="sm" />
              </span>
            ),
          },
        ]}
      />
      <div className="mt-5 space-y-5">
        {tab === "overview" && <Overview report={report} currency={currency} onTab={onTab} />}
        {tab === "returns" && <Returns report={report} />}
        {tab === "trades" && <Trades report={report} currency={currency} />}
        {tab === "risk" && <Risk report={report} />}
        {tab === "robustness" &&
          (bars && settings && doc ? (
            <RobustnessPanel report={report} bars={bars} settings={settings} doc={doc} codeParams={codeParams} onEvent={onEvent} />
          ) : (
            <RobustSummary report={report} />
          ))}
        {tab === "verdict" && <VerdictTab report={report} />}
      </div>
    </div>
  );
}

function Overview({ report, currency, onTab }: { report: Report; currency: string; onTab: (t: ReportTab) => void }) {
  const m = report.metrics;
  const v = report.verdict;
  const [log, setLog] = useState(false);
  const vs = (a: number, b: number, fmt: (x: number) => string, higherIsBetter = true) => (
    <span className={cn((higherIsBetter ? a >= b : a <= b) ? "text-good/90" : "text-bad/90")}>
      {higherIsBetter ? (a >= b ? <ArrowUpRight className="inline size-3" /> : <ArrowDownRight className="inline size-3" />) : a <= b ? <ArrowUpRight className="inline size-3" /> : <ArrowDownRight className="inline size-3" />} B&H {fmt(b)}
    </span>
  );
  return (
    <>
      <Card className="overflow-hidden">
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center">
          <GradeBadge grade={v.grade} size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px] font-medium text-ink-3">Strategy score</span>
              <span className="num text-[13px] font-semibold text-ink">{v.score}/100</span>
              {report.lookahead && (
                <Badge tone={report.lookahead.passed ? "good" : "bad"}>
                  {report.lookahead.passed ? <ShieldCheck className="size-3" /> : <ShieldAlert className="size-3" />}
                  {report.lookahead.passed ? "No lookahead" : "Lookahead detected"}
                </Badge>
              )}
              {report.meta.fillAt === "close" && <Badge tone="warn">Optimistic fills</Badge>}
            </div>
            <p className="mt-1.5 text-[15px] font-medium leading-snug text-ink">{v.headline}</p>
            <p className="mt-1 text-[13px] text-ink-3">{v.profile}</p>
          </div>
          <button onClick={() => onTab("verdict")} className="shrink-0 self-start rounded-xl border border-line px-3.5 py-2 text-[13px] font-medium text-ink-2 hover:bg-white/5 sm:self-center">
            Full verdict →
          </button>
        </div>
        <div className="h-1 bg-surface-3">
          <div className="h-full bg-gradient-to-r from-accent to-accent-2" style={{ width: `${v.score}%` }} />
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Stat label="Net profit" value={<span className={tone(m.netProfit)}>{fmtMoney(m.netProfit, currency)}</span>} sub={fmtPct(m.totalReturn, 1, true)} />
        <Stat label="CAGR" value={<span className={tone(m.cagr)}>{fmtPct(m.cagr, 1)}</span>} sub={vs(m.cagr, m.bench.cagr, (x) => fmtPct(x, 1))} />
        <Stat label="Sharpe" value={fmtNum(m.sharpe)} sub={vs(m.sharpe, m.bench.sharpe, (x) => fmtNum(x))} hint="Annualised excess return per unit of volatility" />
        <Stat label="Max drawdown" value={<span className="text-bad">{fmtPct(-m.maxDrawdown, 1)}</span>} sub={vs(m.maxDrawdown, m.bench.maxDrawdown, (x) => fmtPct(-x, 1), false)} />
        <Stat label="Win rate" value={fmtPct(m.winRate, 1)} sub={`${m.wins}W · ${m.losses}L`} />
        <Stat label="Profit factor" value={m.profitFactor == null ? (m.trades ? "∞" : "—") : fmtNum(m.profitFactor)} sub={`${m.trades} trades`} />
        <Stat label="Sortino" value={fmtNum(m.sortino)} sub="downside-risk adjusted" />
        <Stat label="Calmar" value={fmtNum(m.calmar)} sub="CAGR / max DD" />
        <Stat label="Expectancy" value={<span className={tone(m.expectancy)}>{fmtMoney(m.expectancy, currency, 2)}</span>} sub={`${fmtPct(m.avgTradePct, 2, true)} avg trade`} />
        <Stat label="Exposure" value={fmtPct(m.exposure, 0)} sub="time in market" />
        <Stat label="PSR" value={Number.isFinite(m.psr) ? fmtPct(m.psr * 100, 0) : "—"} sub="P(true Sharpe > 0)" hint="Probabilistic Sharpe Ratio" />
        <Stat label="Costs paid" value={fmtMoney(m.totalCommission, currency)} sub="commission (excl. slippage)" />
      </div>

      <Section
        title="Equity curve vs buy & hold"
        subtitle={`${fmtDate(report.meta.startTime)} → ${fmtDate(report.meta.endTime)} · ${report.meta.bars.toLocaleString()} bars · drawdown pane below`}
        action={<Toggle checked={log} onChange={setLog} label="Log scale" />}
      >
        <EquityChart equity={report.equity} drawdown={report.drawdown} currency={currency} log={log} className="h-[420px]" />
      </Section>

      {report.warnings.length > 0 && (
        <Card className="border-warn/25 p-4">
          {report.warnings.map((w) => (
            <div key={w} className="flex gap-2.5 py-1 text-[13px] text-ink-2">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" /> {w}
            </div>
          ))}
        </Card>
      )}

      <div className="grid gap-3 md:grid-cols-2">
        {v.insights.slice(0, 4).map((i) => (
          <InsightRow key={i.title} i={i} />
        ))}
      </div>
    </>
  );
}

function Returns({ report }: { report: Report }) {
  const m = report.metrics;
  return (
    <>
      <Section title="Monthly returns" subtitle="Calendar-month returns of the strategy (%). Year column compounds the months; B&H = buy & hold.">
        <MonthlyHeatmap monthly={report.monthly} yearly={report.yearly} />
      </Section>
      <div className="grid gap-5 xl:grid-cols-2">
        <Section title="Annual returns" subtitle="Strategy vs buy & hold by calendar year">
          <AnnualBars rows={report.yearly} />
        </Section>
        <Section title="Distribution of period returns" subtitle={`Per-bar returns while active (%) · skew ${fmtNum(m.skew)} · excess kurtosis ${fmtNum(m.kurtosis)}`}>
          <Histogram bins={report.returnHist} height={262} marker={0} />
        </Section>
      </div>
      <Section title="Rolling Sharpe ratio" subtitle="Six-month rolling window, annualised. Stability matters more than the peak.">
        <TimeSeriesChart className="h-[260px]" series={[{ name: "Rolling Sharpe", data: report.rolling, color: "#3987e5" }]} zeroLine />
      </Section>
    </>
  );
}

function Trades({ report, currency }: { report: Report; currency: string }) {
  const m = report.metrics;
  const [sort, setSort] = useState<{ k: "id" | "returnPct" | "pnl" | "barsHeld"; dir: 1 | -1 }>({ k: "id", dir: -1 });
  const [page, setPage] = useState(0);
  const per = 25;
  const rows = useMemo(() => [...report.trades].sort((a, b) => (a[sort.k] - b[sort.k]) * sort.dir), [report.trades, sort]);
  const pages = Math.max(1, Math.ceil(rows.length / per));
  const reasons = Object.entries(m.exitReasons).sort((a, b) => b[1] - a[1]);

  const exportCsv = () => {
    const head = "id,side,entry_time,entry_price,exit_time,exit_price,qty,pnl,return_pct,bars_held,exit_reason,mae_pct,mfe_pct";
    const lines = report.trades.map((t) =>
      [t.id, t.side, new Date(t.entryTime * 1000).toISOString(), t.entryPrice, new Date(t.exitTime * 1000).toISOString(), t.exitPrice, t.qty, t.pnl.toFixed(2), t.returnPct.toFixed(4), t.barsHeld, t.exitReason, t.mae.toFixed(3), t.mfe.toFixed(3)].join(","),
    );
    const blob = new Blob([[head, ...lines].join("\n")], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "trades.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const th = (k: typeof sort.k, label: string) => (
    <th className="cursor-pointer px-3 py-2.5 text-right font-medium hover:text-ink" onClick={() => setSort((s) => ({ k, dir: s.k === k ? ((-s.dir) as 1 | -1) : -1 }))}>
      {label} {sort.k === k ? (sort.dir === 1 ? "↑" : "↓") : ""}
    </th>
  );

  return (
    <>
      <div className="grid gap-5 lg:grid-cols-3">
        <Section title="Trade statistics">
          <Row label="Average win" value={fmtPct(m.avgWinPct, 2, true)} tone="text-good" />
          <Row label="Average loss" value={fmtPct(m.avgLossPct, 2)} tone="text-bad" />
          <Row label="Payoff ratio" value={m.payoffRatio == null ? "—" : fmtNum(m.payoffRatio)} hint="Average win ÷ average loss" />
          <Row label="Largest win / loss" value={`${fmtPct(m.largestWinPct, 1, true)} / ${fmtPct(m.largestLossPct, 1)}`} />
          <Row label="Max consecutive wins / losses" value={`${m.maxConsecWins} / ${m.maxConsecLosses}`} />
          <Row label="SQN" value={fmtNum(m.sqn)} hint="System Quality Number (Van Tharp)" />
          <Row label="Kelly fraction" value={m.kelly == null ? "—" : fmtPct(m.kelly, 1)} />
        </Section>
        <Section title="Holding & excursion">
          <Row label="Avg bars held" value={fmtNum(m.avgBarsHeld, 1)} />
          <Row label="Avg bars (wins / losses)" value={`${fmtNum(m.avgBarsWin, 1)} / ${fmtNum(m.avgBarsLoss, 1)}`} />
          <Row label="Avg MAE" value={fmtPct(-m.avgMae, 2)} tone="text-bad" hint="Maximum adverse excursion — how far trades went against you" />
          <Row label="Avg MFE" value={fmtPct(m.avgMfe, 2, true)} tone="text-good" hint="Maximum favourable excursion — how far trades went for you" />
          <Row label="Long trades (win rate)" value={`${m.longTrades} (${fmtPct(m.longWinRate, 0)})`} />
          <Row label="Short trades (win rate)" value={`${m.shortTrades} (${fmtPct(m.shortWinRate, 0)})`} />
          <Row label="Gross profit / loss" value={`${fmtMoney(m.grossProfit, currency)} / ${fmtMoney(-m.grossLoss, currency)}`} />
        </Section>
        <Section title="How trades ended">
          <div className="space-y-2.5">
            {reasons.length === 0 && <p className="text-sm text-ink-3">No trades.</p>}
            {reasons.map(([k, n]) => (
              <div key={k}>
                <div className="flex justify-between text-[12.5px]">
                  <span className="text-ink-2">{EXIT_LABEL[k] ?? k}</span>
                  <span className="num text-ink">
                    {n} · {fmtPct((n / m.trades) * 100, 0)}
                  </span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-surface-3">
                  <div className="h-full rounded-full bg-[var(--series-1)]" style={{ width: `${(n / m.trades) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Section>
      </div>
      {report.trades.length > 0 && (
        <Section title="Distribution of trade returns" subtitle="Net of commission and slippage, % of position">
          <Histogram bins={report.tradeHist} height={220} marker={m.avgTradePct} markerLabel={`avg ${fmtPct(m.avgTradePct, 2)}`} />
        </Section>
      )}
      <Section
        title="Trade list"
        subtitle="Entries fill at the stated price including slippage; P&L is net of all costs."
        action={
          <button onClick={exportCsv} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-[12px] text-ink-2 hover:bg-white/5">
            <Download className="size-3.5" /> CSV
          </button>
        }
      >
        <div className="-mx-5 overflow-x-auto">
          <table className="num w-full min-w-[860px] text-[12.5px]">
            <thead className="border-b border-line text-ink-3">
              <tr>
                <th className="cursor-pointer px-3 py-2.5 text-left font-medium" onClick={() => setSort((s) => ({ k: "id", dir: s.k === "id" ? ((-s.dir) as 1 | -1) : -1 }))}>
                  #
                </th>
                <th className="px-3 py-2.5 text-left font-medium">Side</th>
                <th className="px-3 py-2.5 text-left font-medium">Entry</th>
                <th className="px-3 py-2.5 text-left font-medium">Exit</th>
                {th("pnl", "P&L")}
                {th("returnPct", "Return")}
                {th("barsHeld", "Bars")}
                <th className="px-3 py-2.5 text-left font-medium">Exit reason</th>
                <th className="px-3 py-2.5 text-right font-medium">MAE / MFE</th>
              </tr>
            </thead>
            <tbody>
              {rows.slice(page * per, page * per + per).map((t) => (
                <tr key={t.id} className="border-b border-line/60 hover:bg-white/[0.02]">
                  <td className="px-3 py-2 text-ink-3">{t.id}</td>
                  <td className="px-3 py-2">
                    <Badge tone={t.side === "long" ? "good" : "bad"}>{t.side}</Badge>
                  </td>
                  <td className="px-3 py-2 text-ink-2">
                    {fmtDate(t.entryTime, report.meta.periodsPerYear > 400)} <span className="text-ink-3">@ {fmtPrice(t.entryPrice)}</span>
                  </td>
                  <td className="px-3 py-2 text-ink-2">
                    {fmtDate(t.exitTime, report.meta.periodsPerYear > 400)} <span className="text-ink-3">@ {fmtPrice(t.exitPrice)}</span>
                  </td>
                  <td className={cn("px-3 py-2 text-right", tone(t.pnl))}>{fmtMoney(t.pnl, currency, 2)}</td>
                  <td className={cn("px-3 py-2 text-right font-medium", tone(t.returnPct))}>{fmtPct(t.returnPct, 2, true)}</td>
                  <td className="px-3 py-2 text-right text-ink-2">{t.barsHeld}</td>
                  <td className="px-3 py-2 text-ink-2">{EXIT_LABEL[t.exitReason] ?? t.exitReason}</td>
                  <td className="px-3 py-2 text-right text-ink-3">
                    <span className="text-bad/80">−{fmtNum(t.mae, 1)}</span> / <span className="text-good/80">+{fmtNum(t.mfe, 1)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {pages > 1 && (
          <div className="mt-4 flex items-center justify-between text-[12.5px] text-ink-3">
            <span>
              Page {page + 1} of {pages}
            </span>
            <div className="flex gap-2">
              <button disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="rounded-lg border border-line px-3 py-1.5 hover:bg-white/5 disabled:opacity-40">
                Previous
              </button>
              <button disabled={page >= pages - 1} onClick={() => setPage((p) => p + 1)} className="rounded-lg border border-line px-3 py-1.5 hover:bg-white/5 disabled:opacity-40">
                Next
              </button>
            </div>
          </div>
        )}
      </Section>
    </>
  );
}

function Risk({ report }: { report: Report }) {
  const m = report.metrics;
  const mc = report.mc;
  const mk = report.monkey;
  return (
    <>
      <div className="grid gap-5 lg:grid-cols-2">
        <Section title="Risk profile" subtitle="Per-period figures use the bar interval of the test">
          <Row label="Annualised volatility" value={fmtPct(m.volatility, 1)} hint={`Buy & hold ${fmtPct(m.bench.volatility, 1)}`} />
          <Row label="Value at Risk (95%, 1 bar)" value={fmtPct(-m.var95, 2)} tone="text-bad" hint="Historical: the 5th percentile of per-bar returns" />
          <Row label="Expected shortfall (CVaR 95%)" value={fmtPct(-m.cvar95, 2)} tone="text-bad" hint="Average of the worst 5% of bars" />
          <Row label="Worst / best bar" value={`${fmtPct(m.worstPeriod, 2)} / ${fmtPct(m.bestPeriod, 2, true)}`} />
          <Row label="Skew / excess kurtosis" value={`${fmtNum(m.skew)} / ${fmtNum(m.kurtosis)}`} hint="Negative skew and high kurtosis mean fat left tails" />
          <Row label="Ulcer index" value={fmtNum(m.ulcerIndex)} hint="RMS of drawdowns — depth × duration of pain" />
          <Row label="Longest drawdown" value={`${fmtNum(m.maxDrawdownDays, 0)} days`} />
          <Row label="Recovery factor" value={m.recoveryFactor == null ? "—" : fmtNum(m.recoveryFactor)} hint="Net profit ÷ max drawdown in cash" />
        </Section>
        <Section title="Versus buy & hold" subtitle="Regression of strategy returns on the instrument's returns">
          <Row label="Beta" value={fmtNum(m.beta)} hint="1.0 = moves one-for-one with the market" />
          <Row
            label="Alpha (annualised)"
            value={fmtPct(m.alpha, 1, true)}
            tone={tone(m.alpha)}
            hint="Jensen's alpha: the regression intercept of per-bar excess returns, annualised arithmetically. For volatile strategies it can exceed CAGR, because compounding drags the geometric return below the arithmetic one."
          />
          <Row label="Correlation" value={fmtNum(m.correlation)} />
          <Row label="Return (strategy / B&H)" value={`${fmtPct(m.totalReturn, 0)} / ${fmtPct(m.bench.totalReturn, 0)}`} />
          <Row label="Sharpe (strategy / B&H)" value={`${fmtNum(m.sharpe)} / ${fmtNum(m.bench.sharpe)}`} />
          <Row label="Max DD (strategy / B&H)" value={`${fmtPct(-m.maxDrawdown, 1)} / ${fmtPct(-m.bench.maxDrawdown, 1)}`} />
          <Row label="Volatility (strategy / B&H)" value={`${fmtPct(m.volatility, 1)} / ${fmtPct(m.bench.volatility, 1)}`} />
        </Section>
      </div>

      <Section
        title="Monte Carlo simulation"
        subtitle={mc ? `${mc.sims.toLocaleString()} bootstrap resamples of the ${mc.trades} trades — the range of results the same edge could have produced.` : "Needs at least 5 trades."}
      >
        {mc ? (
          <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
            <MonteCarloFan mc={mc} />
            <div>
              <Row label="Median final return" value={fmtPct(mc.finalReturn.p50, 1, true)} tone={tone(mc.finalReturn.p50)} />
              <Row label="5th percentile return" value={fmtPct(mc.finalReturn.p5, 1, true)} tone={tone(mc.finalReturn.p5)} />
              <Row label="95th percentile return" value={fmtPct(mc.finalReturn.p95, 1, true)} tone={tone(mc.finalReturn.p95)} />
              <Row label="Median max drawdown" value={fmtPct(-mc.maxDrawdown.p50, 1)} tone="text-bad" />
              <Row label="95th pct max drawdown" value={fmtPct(-mc.maxDrawdown.p95, 1)} tone="text-bad" hint="Plan your risk around this, not the observed drawdown" />
              <Row label="Probability of loss" value={fmtPct(mc.probLoss, 1)} />
              <Row label="Sims with worse drawdown than observed" value={fmtPct(mc.probDrawdownWorse, 0)} />
            </div>
          </div>
        ) : (
          <p className="text-sm text-ink-3">Not enough trades for a meaningful simulation.</p>
        )}
      </Section>

      <Section
        title="Random-entry test"
        subtitle={mk ? `${mk.sims} strategies with random entries, the same number of trades, holding periods, long/short mix and costs. Where does yours rank?` : "Needs at least 5 trades."}
      >
        {mk ? (
          <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
            <Histogram bins={mk.histogram} colorBySign={false} logReturns marker={mk.strategyReturn} markerLabel="your strategy" height={240} />
            <div>
              <div className="rounded-xl border border-line bg-surface/60 p-4 text-center">
                <div className="text-[11.5px] uppercase tracking-[0.08em] text-ink-3">Beats random entries</div>
                <div className={cn("num mt-1 text-3xl font-semibold", mk.percentile >= 90 ? "text-good" : mk.percentile >= 70 ? "text-warn" : "text-bad")}>{fmtPct(mk.percentile, 0)}</div>
              </div>
              <div className="mt-3">
                <Row label="Your compounded trade return" value={fmtPct(mk.strategyReturn, 1, true)} />
                <Row label="Random median" value={fmtPct(mk.distribution.p50, 1, true)} />
                <Row label="Random 95th pct" value={fmtPct(mk.distribution.p95, 1, true)} />
              </div>
            </div>
          </div>
        ) : (
          <p className="text-sm text-ink-3">Not enough trades.</p>
        )}
      </Section>
    </>
  );
}

export function RobustSummary({ report }: { report: Report }) {
  const s = report.split;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <LookaheadCard report={report} />
      {s && <SplitCard report={report} />}
    </div>
  );
}

export function LookaheadCard({ report }: { report: Report }) {
  const la = report.lookahead;
  return (
    <Section title="Lookahead integrity test" subtitle="Re-runs the strategy on truncated history and checks that no past decision changes.">
      {la ? (
        <div>
          <div className={cn("flex items-center gap-3 rounded-xl border p-4", la.passed ? "border-good/25 bg-good/5" : "border-bad/30 bg-bad/5")}>
            {la.passed ? <ShieldCheck className="size-6 text-good" /> : <ShieldAlert className="size-6 text-bad" />}
            <div>
              <div className="font-medium text-ink">{la.passed ? "Passed" : "Failed — the strategy uses future data"}</div>
              <div className="text-[12.5px] text-ink-3">{la.checks.length} cut points checked across the test window</div>
            </div>
          </div>
          {la.checks
            .filter((c) => c.mismatch)
            .slice(0, 3)
            .map((c) => (
              <p key={c.cutoffIndex} className="mt-3 text-[12.5px] text-ink-2">
                Cut at {fmtDate(c.cutoffTime)}: on {fmtDate(c.mismatch!.time)} the full-history run decided <code className="text-bad">{c.mismatch!.full}</code> but the truncated run decided{" "}
                <code className="text-good">{c.mismatch!.truncated}</code>.
              </p>
            ))}
        </div>
      ) : (
        <p className="text-sm text-ink-3">Not run.</p>
      )}
    </Section>
  );
}

export function SplitCard({ report }: { report: Report }) {
  const s = report.split!;
  const r = (label: string, a: number, b: number, f: (x: number) => string) => (
    <tr className="border-b border-line last:border-0">
      <td className="py-2 text-ink-3">{label}</td>
      <td className="num py-2 text-right text-ink">{f(a)}</td>
      <td className="num py-2 text-right text-ink">{f(b)}</td>
    </tr>
  );
  return (
    <Section title="In-sample vs out-of-sample" subtitle={`First ${Math.round(s.fraction * 100)}% of the window vs the last ${Math.round((1 - s.fraction) * 100)}% (split ${fmtDate(s.splitTime)}).`}>
      <table className="w-full text-[13px]">
        <thead>
          <tr className="text-ink-3">
            <th />
            <th className="pb-2 text-right font-medium">In-sample</th>
            <th className="pb-2 text-right font-medium">Out-of-sample</th>
          </tr>
        </thead>
        <tbody>
          {r("CAGR", s.is.cagr, s.oos.cagr, (x) => fmtPct(x, 1))}
          {r("Sharpe", s.is.sharpe, s.oos.sharpe, (x) => fmtNum(x))}
          {r("Max drawdown", s.is.maxDrawdown, s.oos.maxDrawdown, (x) => fmtPct(-x, 1))}
          {r("Volatility", s.is.volatility, s.oos.volatility, (x) => fmtPct(x, 1))}
          {r("Trades", s.is.trades, s.oos.trades, (x) => String(x))}
        </tbody>
      </table>
    </Section>
  );
}

function VerdictTab({ report }: { report: Report }) {
  const v = report.verdict;
  const [filter, setFilter] = useState<"all" | "issues" | "strengths">("all");
  const list = v.insights.filter((i) => filter === "all" || (filter === "issues" ? i.level === "bad" || i.level === "warn" : i.level === "good"));
  return (
    <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
      <Card className="h-fit p-5">
        <div className="flex items-center gap-4">
          <GradeBadge grade={v.grade} size="lg" />
          <div>
            <div className="num text-3xl font-semibold tracking-tight">
              {v.score}
              <span className="text-base text-ink-3">/100</span>
            </div>
            <div className="text-[13px] text-ink-3">Strategy score</div>
          </div>
        </div>
        <p className="mt-4 text-[14px] leading-relaxed text-ink">{v.headline}</p>
        <div className="mt-5 space-y-3.5">
          {v.components.map((c) => (
            <div key={c.key}>
              <div className="flex justify-between text-[12.5px]">
                <span className="text-ink-2">
                  {c.label} <span className="text-ink-3">· {Math.round(c.weight * 100)}%</span>
                </span>
                <span className="num font-medium text-ink">{Math.round(c.score)}</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-surface-3">
                <div className="h-full rounded-full bg-gradient-to-r from-accent to-accent-2" style={{ width: `${c.score}%` }} />
              </div>
              <div className="mt-0.5 text-[11.5px] text-ink-3">{c.note}</div>
            </div>
          ))}
        </div>
        <p className="mt-5 border-t border-line pt-4 text-[11.5px] leading-relaxed text-ink-3">
          The score rewards risk-adjusted return, controlled drawdowns, statistical confidence and robustness — not raw profit. A high score on past data is evidence, not a promise.
        </p>
      </Card>
      <div>
        <Segmented
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: `All (${v.insights.length})` },
            { value: "issues", label: "Issues" },
            { value: "strengths", label: "Strengths" },
          ]}
        />
        <div className="mt-4 space-y-3">
          {list.map((i) => (
            <InsightRow key={i.title} i={i} />
          ))}
        </div>
      </div>
    </div>
  );
}
