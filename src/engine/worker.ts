// Trusted engine worker (our code only). Built by scripts/build-engine.mjs → public/engine/worker.js.
// Produces every number the user sees. Code strategies arrive here only as recorded decisions.

import { runBacktest } from "./backtest.ts";
import { computeMetrics, seriesMetrics } from "./metrics.ts";
import { buildReport, runVisual } from "./report.ts";
import { applyVisualParams, compareDecisions, summariseSweep, walkForward, type LookaheadResult, type Variant } from "./robustness.ts";
import { compileVisual, replayDecide } from "./strategy.ts";
import type { BacktestRun, BacktestSettings, Bars, RiskRules, Signal, VisualStrategy } from "./types.ts";

export type WorkerRequest =
  | { type: "report"; id: number; bars: Bars; settings: BacktestSettings; visual: VisualStrategy }
  | {
      type: "replay";
      id: number;
      bars: Bars;
      settings: BacktestSettings;
      risk: RiskRules;
      decisions: Array<[number, Signal]>;
      truncated: Array<{ cutoff: number; decisions: Array<[number, Signal]> }>;
      logs: string[];
    }
  | {
      type: "sweep";
      id: number;
      bars: Bars;
      settings: BacktestSettings;
      params: string[];
      axes: number[][];
      visual?: VisualStrategy;
      risk?: RiskRules;
      /** Code strategies: decisions recorded by the sandbox for each combination, in grid order. */
      variants?: Array<{ values: Record<string, number>; decisions: Array<[number, Signal]> }>;
      base: { visual?: VisualStrategy; decisions?: Array<[number, Signal]> };
    };

function gridValues(params: string[], axes: number[][]): Record<string, number>[] {
  if (params.length === 1) return axes[0].map((v) => ({ [params[0]]: v }));
  const out: Record<string, number>[] = [];
  for (const a of axes[0]) for (const b of axes[1]) out.push({ [params[0]]: a, [params[1]]: b });
  return out;
}

function toVariant(values: Record<string, number>, run: BacktestRun, s: BacktestSettings, len: number): Variant {
  const m = computeMetrics(run, s.riskFreeRate, s.initialCapital);
  const equity = run.equity.map((p) => p.equity);
  while (equity.length < len) equity.push(equity[equity.length - 1] ?? s.initialCapital);
  return {
    values,
    equity,
    sharpe: m.sharpe,
    cagr: m.cagr,
    totalReturn: m.totalReturn,
    maxDrawdown: m.maxDrawdown,
    trades: m.trades,
    profitFactor: m.profitFactor,
    srPeriod: m.srPeriod,
  };
}

function handle(msg: WorkerRequest) {
  switch (msg.type) {
    case "report": {
      const { run, lookahead } = runVisual(msg.bars, msg.visual, msg.settings);
      return buildReport(msg.bars, run, msg.settings, { lookahead });
    }
    case "replay": {
      const run = runBacktest({ bars: msg.bars, settings: msg.settings, decide: replayDecide(msg.decisions), risk: msg.risk });
      const checks = msg.truncated.map((t) => compareDecisions(msg.decisions, t.decisions, t.cutoff, msg.bars.t));
      const lookahead: LookaheadResult | null = checks.length ? { passed: checks.every((c) => !c.mismatch), checks } : null;
      return buildReport(msg.bars, run, msg.settings, { lookahead, logs: msg.logs });
    }
    case "sweep": {
      const { bars, settings } = msg;
      const baseRun = msg.base.visual
        ? runBacktest({ bars, settings, decide: compileVisual(bars, msg.base.visual, settings).decide, risk: msg.base.visual.risk })
        : runBacktest({ bars, settings, decide: replayDecide(msg.base.decisions ?? []), risk: msg.risk });
      const len = baseRun.equity.length;
      const times = baseRun.equity.map((p) => p.t);
      let variants: Variant[];
      if (msg.visual) {
        const visual = msg.visual;
        variants = gridValues(msg.params, msg.axes).map((values) => {
          const vs = applyVisualParams(visual, values);
          const run = runBacktest({ bars, settings, decide: compileVisual(bars, vs, settings).decide, risk: vs.risk });
          return toVariant(values, run, settings, len);
        });
      } else {
        variants = (msg.variants ?? []).map((v) => {
          const run = runBacktest({ bars, settings, decide: replayDecide(v.decisions), risk: msg.risk });
          return toVariant(v.values, run, settings, len);
        });
      }
      const base = seriesMetrics(
        baseRun.equity.map((p) => p.equity),
        times,
        settings.riskFreeRate,
      );
      const summary = summariseSweep(msg.params, msg.axes, variants, base);
      const wf = walkForward(variants, times, settings.riskFreeRate);
      // Equity curves are only needed for walk-forward; drop them to keep the message small.
      return { ...summary, variants: summary.variants.map((v) => ({ ...v, equity: [] })), best: { ...summary.best, equity: [] }, walkForward: wf };
    }
  }
}

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const msg = e.data;
  try {
    const result = handle(msg);
    (self as unknown as Worker).postMessage({ id: msg.id, ok: true, result });
  } catch (err) {
    (self as unknown as Worker).postMessage({ id: msg.id, ok: false, error: (err as Error).message || String(err) });
  }
};
