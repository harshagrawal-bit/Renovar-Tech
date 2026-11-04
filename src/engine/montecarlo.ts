import { hashSeed, mulberry32, quantileSorted } from "./stats.ts";
import type { BacktestSettings, Bars, Trade } from "./types.ts";

export interface Percentiles {
  p5: number;
  p25: number;
  p50: number;
  p75: number;
  p95: number;
}

export interface MonteCarloResult {
  sims: number;
  trades: number;
  /** Compounded return over all trades, % */
  finalReturn: Percentiles;
  /** Max drawdown measured trade-to-trade, % (positive) */
  maxDrawdown: Percentiles;
  probLoss: number; // %
  probDrawdownWorse: number; // % of sims with a deeper drawdown than observed
  observed: { finalReturn: number; maxDrawdown: number };
  /** Equity (start = 100) percentiles by trade number. */
  fan: Array<{ step: number } & Percentiles>;
}

function pct(sorted: Float64Array): Percentiles {
  return {
    p5: quantileSorted(sorted, 0.05),
    p25: quantileSorted(sorted, 0.25),
    p50: quantileSorted(sorted, 0.5),
    p75: quantileSorted(sorted, 0.75),
    p95: quantileSorted(sorted, 0.95),
  };
}

/** Growth factor of one trade. A loss beyond −100% (a short through a big rally) wipes the account out; it can't go negative. */
const grow = (r: number) => Math.max(0, 1 + r);

function pathStats(rets: ArrayLike<number>): { final: number; dd: number } {
  let eq = 1;
  let peak = 1;
  let dd = 0;
  for (let i = 0; i < rets.length; i++) {
    eq *= grow(rets[i]);
    if (eq > peak) peak = eq;
    dd = Math.max(dd, 1 - eq / peak);
  }
  return { final: (eq - 1) * 100, dd: dd * 100 };
}

/**
 * Bootstrap: resample the realised trades (their effect on account equity) with replacement
 * to see the range of outcomes the same edge could have produced in a different order/mix.
 */
export function monteCarlo(trades: Trade[], sims = 1000, seed = 7): MonteCarloResult | null {
  const m = trades.length;
  if (m < 5) return null;
  const rets = Float64Array.from(trades, (t) => t.equityReturn);
  const rand = mulberry32(hashSeed(seed, m, Math.round(rets[0] * 1e9)));
  const steps = Math.min(m, 120);
  const stepIdx = Array.from({ length: steps + 1 }, (_, k) => Math.round((k * m) / steps));
  const fanVals = Array.from({ length: stepIdx.length }, () => new Float64Array(sims));
  const finals = new Float64Array(sims);
  const dds = new Float64Array(sims);
  const observed = pathStats(rets);
  let losses = 0;
  let worse = 0;

  for (let s = 0; s < sims; s++) {
    let eq = 1;
    let peak = 1;
    let dd = 0;
    let k = 1;
    fanVals[0][s] = 100;
    for (let j = 1; j <= m; j++) {
      eq *= grow(rets[Math.floor(rand() * m)]);
      if (eq > peak) peak = eq;
      dd = Math.max(dd, 1 - eq / peak);
      while (k < stepIdx.length && stepIdx[k] === j) fanVals[k++][s] = eq * 100;
    }
    finals[s] = (eq - 1) * 100;
    dds[s] = dd * 100;
    if (eq < 1) losses++;
    if (dd * 100 > observed.dd + 1e-9) worse++;
  }

  finals.sort();
  dds.sort();
  return {
    sims,
    trades: m,
    finalReturn: pct(finals),
    maxDrawdown: pct(dds),
    probLoss: (losses / sims) * 100,
    probDrawdownWorse: (worse / sims) * 100,
    observed: { finalReturn: observed.final, maxDrawdown: observed.dd },
    fan: stepIdx.map((step, k) => ({ step, ...pct(fanVals[k].sort()) })),
  };
}

export interface MonkeyResult {
  sims: number;
  strategyReturn: number; // % compounded per-trade return at full size
  distribution: Percentiles;
  /** % of random strategies the real strategy beat. */
  percentile: number;
  histogram: Array<{ from: number; to: number; count: number }>;
}

/**
 * Random-entry benchmark: same number of trades, same holding periods, same long/short mix and costs,
 * but entries placed at random (non-overlapping) bars inside the window.
 */
export function monkeyTest(
  bars: Bars,
  trades: Trade[],
  startIndex: number,
  endIndex: number,
  settings: Pick<BacktestSettings, "commissionPct" | "slippageBps">,
  sims = 300,
  seed = 11,
): MonkeyResult | null {
  const n = trades.length;
  if (n < 5) return null;
  const len = endIndex - startIndex;
  const holds = trades.map((t) => Math.max(1, t.barsHeld));
  const totalHold = holds.reduce((a, b) => a + b, 0);
  if (totalHold >= len) return null;
  const longShare = trades.filter((t) => t.side === "long").length / n;
  const slip = settings.slippageBps / 10000;
  const comm = settings.commissionPct / 100;
  const rand = mulberry32(hashSeed(seed, n, startIndex, endIndex));
  const o = bars.o;

  const tradeReturn = (entry: number, exit: number, long: boolean) => {
    const buy = long ? entry * (1 + slip) : exit * (1 + slip);
    const sell = long ? exit * (1 - slip) : entry * (1 - slip);
    const gross = long ? sell / buy - 1 : (sell - buy) / sell;
    return gross - comm * 2;
  };

  const strategyReturn = (trades.reduce((acc, t) => acc * grow(t.returnPct / 100), 1) - 1) * 100;
  const results = new Float64Array(sims);
  const free = len - totalHold;

  for (let s = 0; s < sims; s++) {
    const order = holds.slice();
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    // Random composition of the idle bars into n + 1 gaps.
    const cuts = Array.from({ length: n }, () => rand() * free).sort((a, b) => a - b);
    let pos = startIndex;
    let prevCut = 0;
    let eq = 1;
    for (let k = 0; k < n; k++) {
      const cut = Math.floor(cuts[k]);
      pos += cut - prevCut;
      prevCut = cut;
      const entry = Math.min(pos, endIndex);
      const exit = Math.min(entry + order[k], endIndex);
      if (exit > entry) eq *= grow(tradeReturn(o[entry], o[exit], rand() < longShare));
      pos = exit;
    }
    results[s] = (eq - 1) * 100;
  }

  const sorted = Float64Array.from(results).sort();
  let below = 0;
  for (const r of sorted) if (r < strategyReturn) below++;
  // Compounded returns are heavily right-skewed, so bin on log growth (−99.9% floor) for a readable shape.
  const g = (r: number) => Math.log(Math.max(1e-3, 1 + r / 100));
  const lo = g(sorted[0]);
  const hi = Math.max(g(sorted[sorted.length - 1]), lo + 1e-9);
  const bins = 24;
  const w = (hi - lo) / bins;
  const toPct = (x: number) => (Math.exp(x) - 1) * 100;
  const hist = Array.from({ length: bins }, (_, k) => ({ from: toPct(lo + k * w), to: toPct(lo + (k + 1) * w), count: 0 }));
  for (const r of sorted) hist[Math.min(bins - 1, Math.floor((g(r) - lo) / w))].count++;

  return {
    sims,
    strategyReturn,
    distribution: pct(sorted),
    percentile: (below / sims) * 100,
    histogram: hist,
  };
}
