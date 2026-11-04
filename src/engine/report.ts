import { buildVerdict, type Verdict } from "./analysis.ts";
import { runBacktest } from "./backtest.ts";
import {
  calendarReturns,
  computeMetrics,
  drawdowns,
  histogram,
  periodReturns,
  rollingSharpe,
  type HistogramBin,
  type Metrics,
  type PeriodReturn,
} from "./metrics.ts";
import { monkeyTest, monteCarlo, type MonkeyResult, type MonteCarloResult } from "./montecarlo.ts";
import { compareDecisions, inOutSplit, lookaheadCutoffs, sliceBars, type LookaheadResult, type SplitResult } from "./robustness.ts";
import { compileVisual } from "./strategy.ts";
import type { BacktestRun, BacktestSettings, Bars, EquityPoint, PositionView, Signal, Trade, VisualStrategy } from "./types.ts";

export interface Report {
  metrics: Metrics;
  equity: EquityPoint[];
  drawdown: number[];
  benchDrawdown: number[];
  trades: Trade[];
  monthly: PeriodReturn[];
  yearly: PeriodReturn[];
  rolling: { t: number; v: number }[];
  returnHist: HistogramBin[];
  tradeHist: HistogramBin[];
  mc: MonteCarloResult | null;
  monkey: MonkeyResult | null;
  split: SplitResult | null;
  lookahead: LookaheadResult | null;
  verdict: Verdict;
  warnings: string[];
  logs: string[];
  pendingSignal: Signal | null;
  openPosition: PositionView | null;
  meta: {
    startTime: number;
    endTime: number;
    bars: number;
    startIndex: number;
    endIndex: number;
    periodsPerYear: number;
    fillAt: BacktestSettings["fillAt"];
    generatedAt: number;
  };
}

export function buildReport(
  bars: Bars,
  run: BacktestRun,
  settings: BacktestSettings,
  extras: { lookahead?: LookaheadResult | null; logs?: string[]; warnings?: string[] } = {},
): Report {
  const metrics = computeMetrics(run, settings.riskFreeRate, settings.initialCapital);
  const eq = run.equity.map((p) => p.equity);
  const mc = monteCarlo(run.trades);
  const monkey = monkeyTest(bars, run.trades, run.startIndex, run.endIndex, settings);
  const split = inOutSplit(run, settings.riskFreeRate);
  const lookahead = extras.lookahead ?? null;
  const verdict = buildVerdict(metrics, settings, { mc, monkey, split, lookahead });
  const pr = Array.from(periodReturns(eq), (x) => x * 100);

  return {
    metrics,
    equity: run.equity,
    drawdown: Array.from(drawdowns(eq), (x) => x * 100),
    benchDrawdown: Array.from(drawdowns(run.equity.map((p) => p.benchmark)), (x) => x * 100),
    trades: run.trades,
    monthly: calendarReturns(run.equity, "month"),
    yearly: calendarReturns(run.equity, "year"),
    rolling: rollingSharpe(run.equity, settings.riskFreeRate, metrics.periodsPerYear),
    returnHist: histogram(pr.filter((x) => x !== 0), 40),
    tradeHist: histogram(
      run.trades.map((t) => t.returnPct),
      Math.min(30, Math.max(8, Math.round(Math.sqrt(run.trades.length) * 2))),
      0,
    ),
    mc,
    monkey,
    split,
    lookahead,
    verdict,
    warnings: [...run.warnings, ...(extras.warnings ?? [])],
    logs: extras.logs ?? run.logs,
    pendingSignal: run.pendingSignal,
    openPosition: run.openPosition,
    meta: {
      startTime: run.equity[0]?.t ?? 0,
      endTime: run.equity[run.equity.length - 1]?.t ?? 0,
      bars: run.equity.length,
      startIndex: run.startIndex,
      endIndex: run.endIndex,
      periodsPerYear: metrics.periodsPerYear,
      fillAt: settings.fillAt,
      generatedAt: Date.now(),
    },
  };
}

/** Full pipeline for a visual strategy, including the lookahead integrity test. */
export function runVisual(bars: Bars, visual: VisualStrategy, settings: BacktestSettings): { run: BacktestRun; lookahead: LookaheadResult } {
  const { decide } = compileVisual(bars, visual, settings);
  const run = runBacktest({ bars, settings, decide, risk: visual.risk });
  const checks = lookaheadCutoffs(run.startIndex, run.endIndex).map((cut) => {
    const sub = sliceBars(bars, cut + 1);
    const truncated = runBacktest({ bars: sub, settings, decide: compileVisual(sub, visual, settings).decide, risk: visual.risk });
    return compareDecisions(run.decisions, truncated.decisions, cut, bars.t);
  });
  return { run, lookahead: { passed: checks.every((c) => !c.mismatch), checks } };
}
