import { deflatedSharpe, seriesMetrics, type SeriesMetrics } from "./metrics.ts";
import { describeIndicator, INDICATOR_MAP } from "./registry.ts";
import { mean } from "./stats.ts";
import type { BacktestRun, Bars, Operand, Signal, VisualStrategy } from "./types.ts";

export function sliceBars(b: Bars, end: number): Bars {
  return { t: b.t.slice(0, end), o: b.o.slice(0, end), h: b.h.slice(0, end), l: b.l.slice(0, end), c: b.c.slice(0, end), v: b.v.slice(0, end) };
}

// ---------------------------------------------------------------------------
// In-sample / out-of-sample split of a single run

export interface SplitSide extends SeriesMetrics {
  trades: number;
}

export interface SplitResult {
  fraction: number;
  splitTime: number;
  is: SplitSide;
  oos: SplitSide;
}

export function inOutSplit(run: BacktestRun, riskFreePct: number, fraction = 0.7): SplitResult | null {
  const pts = run.equity;
  if (pts.length < 40) return null;
  const k = Math.floor((pts.length - 1) * fraction);
  const splitTime = pts[k].t;
  const side = (a: number, b: number, inSide: (t: number) => boolean): SplitSide => ({
    ...seriesMetrics(
      pts.slice(a, b + 1).map((p) => p.equity),
      pts.slice(a, b + 1).map((p) => p.t),
      riskFreePct,
    ),
    trades: run.trades.filter((t) => inSide(t.entryTime)).length,
  });
  return {
    fraction,
    splitTime,
    is: side(0, k, (t) => t < splitTime),
    oos: side(k, pts.length - 1, (t) => t >= splitTime),
  };
}

// ---------------------------------------------------------------------------
// Tunable parameters

export interface TunableParam {
  key: string;
  label: string;
  value: number;
  min: number;
  max: number;
  integer: boolean;
}

const GROUPS = [
  ["longEntry", "Long entry"],
  ["longExit", "Long exit"],
  ["shortEntry", "Short entry"],
  ["shortExit", "Short exit"],
] as const;

const indicatorKey = (op: Extract<Operand, { kind: "indicator" }>, param: string) =>
  `ind:${op.id}|${op.source ?? "close"}|${JSON.stringify(Object.entries(op.params).sort())}|${param}`;

export function visualParams(vs: VisualStrategy): TunableParam[] {
  const out = new Map<string, TunableParam>();
  GROUPS.forEach(([g, label]) => {
    vs[g]?.conditions.forEach((c, ci) => {
      for (const side of ["left", "right"] as const) {
        const op = c[side];
        if (op.kind === "indicator") {
          const spec = INDICATOR_MAP[op.id];
          spec?.params.forEach((p) => {
            const key = indicatorKey(op, p.key);
            if (out.has(key)) return;
            const value = op.params[p.key] ?? p.default;
            out.set(key, {
              key,
              label: `${describeIndicator(op.id, op.params, undefined, op.source)} · ${p.label}`,
              value,
              min: p.min,
              max: p.max,
              integer: p.step >= 1,
            });
          });
        } else if (op.kind === "value" && side === "right") {
          const lookback = c.op === "rising" || c.op === "falling";
          out.set(`val:${g}:${ci}`, {
            key: `val:${g}:${ci}`,
            label: `${label} #${ci + 1} · ${lookback ? "lookback" : "threshold"}`,
            value: op.value,
            min: lookback ? 1 : -1e9,
            max: lookback ? 500 : 1e9,
            integer: lookback || Number.isInteger(op.value),
          });
        }
      }
    });
  });
  const r = vs.risk ?? {};
  const add = (key: string, label: string, value: number | undefined, integer = false) => {
    if (value != null && value > 0) out.set(key, { key, label, value, min: integer ? 1 : 0.1, max: 1000, integer });
  };
  add("risk:stopLoss", `Stop loss (${r.stopLoss?.type === "atr" ? "× ATR" : "%"})`, r.stopLoss?.value);
  add("risk:takeProfit", `Take profit (${r.takeProfit?.type === "atr" ? "× ATR" : r.takeProfit?.type === "rr" ? "R multiple" : "%"})`, r.takeProfit?.value);
  add("risk:trailingStop", `Trailing stop (${r.trailingStop?.type === "atr" ? "× ATR" : "%"})`, r.trailingStop?.value);
  add("risk:maxBarsInTrade", "Max bars in trade", r.maxBarsInTrade, true);
  return [...out.values()];
}

export function applyVisualParams(vs: VisualStrategy, overrides: Record<string, number>): VisualStrategy {
  const next: VisualStrategy = JSON.parse(JSON.stringify(vs));
  // Resolve indicator keys against the ORIGINAL operands so shared indicators change together.
  GROUPS.forEach(([g]) => {
    vs[g]?.conditions.forEach((c, ci) => {
      for (const side of ["left", "right"] as const) {
        const op = c[side];
        const target = next[g].conditions[ci][side];
        if (op.kind === "indicator" && target.kind === "indicator") {
          for (const p of INDICATOR_MAP[op.id]?.params ?? []) {
            const v = overrides[indicatorKey(op, p.key)];
            if (v != null) target.params = { ...target.params, [p.key]: v };
          }
        } else if (target.kind === "value" && side === "right") {
          const v = overrides[`val:${g}:${ci}`];
          if (v != null) target.value = v;
        }
      }
    });
  });
  const r = next.risk ?? (next.risk = {});
  if (overrides["risk:stopLoss"] != null && r.stopLoss) r.stopLoss.value = overrides["risk:stopLoss"];
  if (overrides["risk:takeProfit"] != null && r.takeProfit) r.takeProfit.value = overrides["risk:takeProfit"];
  if (overrides["risk:trailingStop"] != null && r.trailingStop) r.trailingStop.value = overrides["risk:trailingStop"];
  if (overrides["risk:maxBarsInTrade"] != null) r.maxBarsInTrade = overrides["risk:maxBarsInTrade"];
  return next;
}

export function codeParams(defaults: Record<string, number>): TunableParam[] {
  return Object.entries(defaults)
    .filter(([, v]) => typeof v === "number" && Number.isFinite(v))
    .map(([k, v]) => ({ key: k, label: k, value: v, min: -1e9, max: 1e9, integer: Number.isInteger(v) }));
}

/** A sensible default sweep range: ±50% around the current value. */
export function defaultRange(p: TunableParam, steps = 9): number[] {
  const v = p.value;
  let lo = v === 0 ? -1 : v * 0.5;
  let hi = v === 0 ? 1 : v * 1.5;
  if (lo > hi) [lo, hi] = [hi, lo];
  lo = Math.max(p.min, lo);
  hi = Math.min(p.max, hi);
  return rangeValues(lo, hi, steps, p.integer);
}

export function rangeValues(lo: number, hi: number, steps: number, integer: boolean): number[] {
  const out: number[] = [];
  steps = Math.max(2, Math.min(25, Math.floor(steps)));
  for (let k = 0; k < steps; k++) {
    const x = lo + ((hi - lo) * k) / (steps - 1);
    const v = integer ? Math.round(x) : Math.round(x * 1e4) / 1e4;
    if (!out.includes(v)) out.push(v);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Parameter sweep analysis

export interface Variant {
  values: Record<string, number>;
  equity: number[];
  sharpe: number;
  cagr: number;
  totalReturn: number;
  maxDrawdown: number;
  trades: number;
  profitFactor: number | null;
  srPeriod: number;
}

export interface SweepSummary {
  params: string[];
  axes: number[][];
  variants: Variant[];
  trials: number;
  profitableShare: number; // %
  best: Variant;
  medianSharpe: number;
  /** Deflated Sharpe of the base strategy given how many variants were tried. */
  dsr: number;
}

export function summariseSweep(
  params: string[],
  axes: number[][],
  variants: Variant[],
  base: SeriesMetrics,
): SweepSummary {
  const srs = variants.map((v) => v.srPeriod).filter(Number.isFinite);
  const m = mean(srs);
  const variance = srs.length > 1 ? srs.reduce((s, x) => s + (x - m) ** 2, 0) / (srs.length - 1) : 0;
  const sorted = variants.map((v) => v.sharpe).sort((a, b) => a - b);
  const best = variants.reduce((a, b) => (b.sharpe > a.sharpe ? b : a), variants[0]);
  return {
    params,
    axes,
    variants,
    trials: variants.length,
    profitableShare: (variants.filter((v) => v.totalReturn > 0).length / variants.length) * 100,
    best,
    medianSharpe: sorted[Math.floor(sorted.length / 2)],
    dsr: deflatedSharpe(base.srPeriod, base.n, base.skew, base.kurtosis, variants.length, variance),
  };
}

// ---------------------------------------------------------------------------
// Anchored walk-forward analysis over the sweep variants

export interface WalkForwardFold {
  fold: number;
  isStart: number;
  isEnd: number;
  oosEnd: number;
  chosen: Record<string, number>;
  isSharpe: number;
  isCagr: number;
  oosReturn: number;
  oosSharpe: number;
}

export interface WalkForwardResult {
  folds: WalkForwardFold[];
  equity: { t: number; v: number }[];
  oosCagr: number;
  oosSharpe: number;
  oosMaxDrawdown: number;
  isCagrAvg: number;
  efficiency: number | null;
}

export function walkForward(variants: Variant[], times: number[], riskFreePct: number, folds = 5): WalkForwardResult | null {
  const L = times.length;
  if (L < (folds + 1) * 20 || !variants.length) return null;
  const b = Array.from({ length: folds + 2 }, (_, j) => Math.round((j * (L - 1)) / (folds + 1)));
  const result: WalkForwardFold[] = [];
  const curve: { t: number; v: number }[] = [{ t: times[b[1]], v: 100 }];
  let v = 100;

  for (let k = 1; k <= folds; k++) {
    const isT = times.slice(b[0], b[k] + 1);
    let bestIdx = 0;
    let bestSharpe = -Infinity;
    let bestCagr = 0;
    variants.forEach((variant, idx) => {
      const m = seriesMetrics(variant.equity.slice(b[0], b[k] + 1), isT, riskFreePct);
      if (m.sharpe > bestSharpe) {
        bestSharpe = m.sharpe;
        bestIdx = idx;
        bestCagr = m.cagr;
      }
    });
    const chosen = variants[bestIdx];
    const seg = chosen.equity.slice(b[k], b[k + 1] + 1);
    const segT = times.slice(b[k], b[k + 1] + 1);
    for (let j = 1; j < seg.length; j++) {
      v *= seg[j - 1] > 0 ? seg[j] / seg[j - 1] : 1;
      curve.push({ t: segT[j], v });
    }
    const oos = seriesMetrics(seg, segT, riskFreePct);
    result.push({
      fold: k,
      isStart: times[b[0]],
      isEnd: times[b[k]],
      oosEnd: times[b[k + 1]],
      chosen: chosen.values,
      isSharpe: bestSharpe,
      isCagr: bestCagr,
      oosReturn: oos.totalReturn,
      oosSharpe: oos.sharpe,
    });
  }

  const total = seriesMetrics(
    curve.map((p) => p.v),
    curve.map((p) => p.t),
    riskFreePct,
  );
  const isCagrAvg = mean(result.map((f) => f.isCagr));
  return {
    folds: result,
    equity: curve,
    oosCagr: total.cagr,
    oosSharpe: total.sharpe,
    oosMaxDrawdown: total.maxDrawdown,
    isCagrAvg,
    efficiency: isCagrAvg > 0 ? total.cagr / isCagrAvg : null,
  };
}

// ---------------------------------------------------------------------------
// Lookahead integrity test

export interface LookaheadCheck {
  cutoffIndex: number;
  cutoffTime: number;
  compared: number;
  mismatch?: { i: number; time: number; full: string; truncated: string };
}

export interface LookaheadResult {
  passed: boolean;
  checks: LookaheadCheck[];
}

const sigText = (s?: Signal) =>
  s ? [s.action, s.size, s.stopLoss, s.takeProfit].map((x) => (typeof x === "number" ? +x.toPrecision(10) : (x ?? ""))).join("|") : "none";

export function compareDecisions(
  full: Array<[number, Signal]>,
  truncated: Array<[number, Signal]>,
  cutoffIndex: number,
  times: number[],
): LookaheadCheck {
  const a = new Map(full.filter(([i]) => i <= cutoffIndex));
  const b = new Map(truncated.filter(([i]) => i <= cutoffIndex));
  const all = [...new Set([...a.keys(), ...b.keys()])].sort((x, y) => x - y);
  for (const i of all) {
    const fa = sigText(a.get(i));
    const fb = sigText(b.get(i));
    if (fa !== fb) {
      return { cutoffIndex, cutoffTime: times[cutoffIndex], compared: all.length, mismatch: { i, time: times[i], full: fa, truncated: fb } };
    }
  }
  return { cutoffIndex, cutoffTime: times[cutoffIndex], compared: all.length };
}

/**
 * Cut points (bar indices) for the lookahead test. A strategy that peeks k bars ahead can only change
 * decisions in the k bars before a cut, so many cuts are needed to catch even one-bar peeking reliably.
 */
export function lookaheadCutoffs(startIndex: number, endIndex: number, count = 12): number[] {
  const out = new Set<number>();
  for (let k = 0; k < count; k++) {
    const i = Math.floor(startIndex + (endIndex - startIndex) * (0.3 + (0.65 * k) / (count - 1)));
    if (i > startIndex + 1 && i < endIndex) out.add(i);
  }
  return [...out];
}
