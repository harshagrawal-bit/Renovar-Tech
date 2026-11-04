import { mean, moments, normCdf, normInv, quantile, std } from "./stats.ts";
import type { BacktestRun, EquityPoint, Trade } from "./types.ts";

const YEAR = 365.25 * 86400;

export interface SeriesMetrics {
  totalReturn: number; // %
  cagr: number; // %
  volatility: number; // annualised %
  sharpe: number;
  sortino: number;
  calmar: number;
  maxDrawdown: number; // % (positive)
  maxDrawdownDays: number;
  ulcerIndex: number;
  periodsPerYear: number;
  years: number;
  skew: number;
  kurtosis: number; // excess
  var95: number; // % loss per period (positive)
  cvar95: number;
  bestPeriod: number;
  worstPeriod: number;
  /** Probability the true Sharpe is above zero. */
  psr: number;
  /** Per-period (non-annualised) Sharpe, used for PSR / DSR. */
  srPeriod: number;
  n: number;
}

export interface TradeMetrics {
  trades: number;
  wins: number;
  losses: number;
  winRate: number; // %
  avgWinPct: number;
  avgLossPct: number;
  avgTradePct: number;
  payoffRatio: number | null;
  profitFactor: number | null;
  expectancy: number; // currency per trade
  grossProfit: number;
  grossLoss: number;
  largestWinPct: number;
  largestLossPct: number;
  avgBarsHeld: number;
  avgBarsWin: number;
  avgBarsLoss: number;
  maxConsecWins: number;
  maxConsecLosses: number;
  sqn: number;
  kelly: number | null; // %
  longTrades: number;
  shortTrades: number;
  longWinRate: number;
  shortWinRate: number;
  avgMae: number;
  avgMfe: number;
  exitReasons: Record<string, number>;
}

export interface Metrics extends SeriesMetrics, TradeMetrics {
  startEquity: number;
  endEquity: number;
  netProfit: number;
  exposure: number; // %
  totalCommission: number;
  recoveryFactor: number | null;
  bench: SeriesMetrics;
  alpha: number; // annualised %
  beta: number;
  correlation: number;
}

export function periodReturns(values: ArrayLike<number>): Float64Array {
  const r = new Float64Array(Math.max(0, values.length - 1));
  for (let i = 1; i < values.length; i++) r[i - 1] = values[i - 1] > 0 ? values[i] / values[i - 1] - 1 : 0;
  return r;
}

export function drawdowns(values: ArrayLike<number>): Float64Array {
  const dd = new Float64Array(values.length);
  let peak = -Infinity;
  for (let i = 0; i < values.length; i++) {
    if (values[i] > peak) peak = values[i];
    dd[i] = peak > 0 ? values[i] / peak - 1 : 0;
  }
  return dd;
}

export function periodsPerYear(times: ArrayLike<number>): number {
  const n = times.length;
  if (n < 2) return 252;
  const years = (times[n - 1] - times[0]) / YEAR;
  return years > 0 ? (n - 1) / years : 252;
}

/** Probabilistic Sharpe Ratio (Bailey & López de Prado, 2012). */
export function probabilisticSharpe(sr: number, n: number, skew: number, exKurt: number, benchmarkSr = 0): number {
  if (!(n > 1) || !Number.isFinite(sr)) return NaN;
  const denom = 1 - skew * sr + ((exKurt + 3 - 1) / 4) * sr * sr;
  if (!(denom > 0)) return NaN;
  return normCdf(((sr - benchmarkSr) * Math.sqrt(n - 1)) / Math.sqrt(denom));
}

/**
 * Deflated Sharpe Ratio: PSR against the Sharpe you'd expect from the best of `trials`
 * unskilled strategies, given the variance of the Sharpes you observed across trials.
 */
export function deflatedSharpe(sr: number, n: number, skew: number, exKurt: number, trials: number, trialSrVariance: number): number {
  if (trials < 2 || !(trialSrVariance > 0)) return probabilisticSharpe(sr, n, skew, exKurt, 0);
  const g = 0.5772156649015329;
  const sr0 = Math.sqrt(trialSrVariance) * ((1 - g) * normInv(1 - 1 / trials) + g * normInv(1 - 1 / (trials * Math.E)));
  return probabilisticSharpe(sr, n, skew, exKurt, sr0);
}

export function seriesMetrics(values: ArrayLike<number>, times: ArrayLike<number>, riskFreePct: number, ppy?: number): SeriesMetrics {
  const n = values.length;
  const ppyr = ppy ?? periodsPerYear(times);
  const years = n > 1 ? (times[n - 1] - times[0]) / YEAR : 0;
  const r = periodReturns(values);
  const rfp = Math.pow(1 + riskFreePct / 100, 1 / ppyr) - 1;
  const excess = new Float64Array(r.length);
  for (let i = 0; i < r.length; i++) excess[i] = r[i] - rfp;
  const m = mean(excess);
  const sd = std(r);
  let downside = 0;
  for (let i = 0; i < excess.length; i++) if (excess[i] < 0) downside += excess[i] ** 2;
  downside = Math.sqrt(downside / Math.max(1, excess.length));

  const first = values[0];
  const last = values[n - 1];
  const totalReturn = first > 0 ? (last / first - 1) * 100 : 0;
  const cagr = years > 0 && first > 0 ? (last > 0 ? (Math.pow(last / first, 1 / years) - 1) * 100 : -100) : totalReturn;

  const dd = drawdowns(values);
  let maxDD = 0;
  let ulcer = 0;
  let peakT = times[0];
  let longest = 0;
  let inDD = false;
  for (let i = 0; i < n; i++) {
    if (dd[i] < maxDD) maxDD = dd[i];
    ulcer += (dd[i] * 100) ** 2;
    if (dd[i] < 0) {
      inDD = true;
      longest = Math.max(longest, times[i] - peakT);
    } else {
      if (inDD) longest = Math.max(longest, times[i] - peakT);
      inDD = false;
      peakT = times[i];
    }
  }
  const { skew, kurt } = moments(r);
  const sorted = Float64Array.from(r).sort();
  const var95 = quantile(sorted, 0.05);
  let tail = 0;
  let tailN = 0;
  for (let i = 0; i < sorted.length && sorted[i] <= var95; i++) {
    tail += sorted[i];
    tailN++;
  }
  const srPeriod = sd > 0 ? m / sd : 0;

  return {
    totalReturn,
    cagr,
    volatility: (sd || 0) * Math.sqrt(ppyr) * 100,
    sharpe: srPeriod * Math.sqrt(ppyr),
    sortino: downside > 0 ? (m / downside) * Math.sqrt(ppyr) : 0,
    calmar: maxDD < 0 ? cagr / (-maxDD * 100) : 0,
    maxDrawdown: -maxDD * 100,
    maxDrawdownDays: longest / 86400,
    ulcerIndex: n ? Math.sqrt(ulcer / n) : 0,
    periodsPerYear: ppyr,
    years,
    skew,
    kurtosis: kurt,
    var95: r.length ? -var95 * 100 : 0,
    cvar95: tailN ? (-tail / tailN) * 100 : 0,
    bestPeriod: r.length ? sorted[sorted.length - 1] * 100 : 0,
    worstPeriod: r.length ? sorted[0] * 100 : 0,
    psr: sd > 0 ? probabilisticSharpe(srPeriod, r.length, skew, kurt) : NaN,
    srPeriod,
    n: r.length,
  };
}

export function tradeMetrics(trades: Trade[]): TradeMetrics {
  const wins = trades.filter((t) => t.pnl > 0);
  const losses = trades.filter((t) => t.pnl <= 0);
  const grossProfit = wins.reduce((s, t) => s + t.pnl, 0);
  const grossLoss = -losses.reduce((s, t) => s + t.pnl, 0);
  const avgWinPct = wins.length ? mean(wins.map((t) => t.returnPct)) : 0;
  const avgLossPct = losses.length ? mean(losses.map((t) => t.returnPct)) : 0;
  const payoff = losses.length && avgLossPct !== 0 ? avgWinPct / Math.abs(avgLossPct) : null;
  const winRate = trades.length ? wins.length / trades.length : 0;

  let cw = 0;
  let cl = 0;
  let maxW = 0;
  let maxL = 0;
  const reasons: Record<string, number> = {};
  for (const t of trades) {
    if (t.pnl > 0) {
      cw++;
      cl = 0;
    } else {
      cl++;
      cw = 0;
    }
    maxW = Math.max(maxW, cw);
    maxL = Math.max(maxL, cl);
    reasons[t.exitReason] = (reasons[t.exitReason] ?? 0) + 1;
  }
  const rets = trades.map((t) => t.returnPct);
  const sdR = std(rets);
  const longs = trades.filter((t) => t.side === "long");
  const shorts = trades.filter((t) => t.side === "short");
  const rate = (xs: Trade[]) => (xs.length ? (xs.filter((t) => t.pnl > 0).length / xs.length) * 100 : 0);

  return {
    trades: trades.length,
    wins: wins.length,
    losses: losses.length,
    winRate: winRate * 100,
    avgWinPct,
    avgLossPct,
    avgTradePct: trades.length ? mean(rets) : 0,
    payoffRatio: payoff,
    profitFactor: grossLoss > 0 ? grossProfit / grossLoss : grossProfit > 0 ? null : 0,
    expectancy: trades.length ? (grossProfit - grossLoss) / trades.length : 0,
    grossProfit,
    grossLoss,
    largestWinPct: trades.length ? Math.max(...rets) : 0,
    largestLossPct: trades.length ? Math.min(...rets) : 0,
    avgBarsHeld: trades.length ? mean(trades.map((t) => t.barsHeld)) : 0,
    avgBarsWin: wins.length ? mean(wins.map((t) => t.barsHeld)) : 0,
    avgBarsLoss: losses.length ? mean(losses.map((t) => t.barsHeld)) : 0,
    maxConsecWins: maxW,
    maxConsecLosses: maxL,
    // Van Tharp's System Quality Number, sample size capped at 100.
    sqn: trades.length > 1 && sdR > 0 ? (Math.sqrt(Math.min(100, trades.length)) * mean(rets)) / sdR : 0,
    kelly: payoff != null && payoff > 0 ? (winRate - (1 - winRate) / payoff) * 100 : null,
    longTrades: longs.length,
    shortTrades: shorts.length,
    longWinRate: rate(longs),
    shortWinRate: rate(shorts),
    avgMae: trades.length ? mean(trades.map((t) => t.mae)) : 0,
    avgMfe: trades.length ? mean(trades.map((t) => t.mfe)) : 0,
    exitReasons: reasons,
  };
}

export function computeMetrics(run: BacktestRun, riskFreePct: number, initialCapital: number): Metrics {
  const eq = run.equity.map((p) => p.equity);
  const bm = run.equity.map((p) => p.benchmark);
  const times = run.equity.map((p) => p.t);
  const ppy = periodsPerYear(times);
  const s = seriesMetrics(eq, times, riskFreePct, ppy);
  const bench = seriesMetrics(bm, times, riskFreePct, ppy);
  const tm = tradeMetrics(run.trades);

  const rs = periodReturns(eq);
  const rb = periodReturns(bm);
  const ms = mean(rs);
  const mb = mean(rb);
  let cov = 0;
  let vb = 0;
  let vs = 0;
  for (let i = 0; i < rs.length; i++) {
    cov += (rs[i] - ms) * (rb[i] - mb);
    vb += (rb[i] - mb) ** 2;
    vs += (rs[i] - ms) ** 2;
  }
  const beta = vb > 0 ? cov / vb : 0;
  const rfp = Math.pow(1 + riskFreePct / 100, 1 / ppy) - 1;
  const alpha = (ms - rfp - beta * (mb - rfp)) * ppy * 100;

  const bars = run.equity.length;
  const held = run.trades.reduce((acc, t) => acc + Math.max(1, t.barsHeld), 0);
  const endEquity = eq[eq.length - 1];
  const netProfit = endEquity - initialCapital;
  const maxDDcash = maxDrawdownCash(eq);

  return {
    ...s,
    ...tm,
    startEquity: initialCapital,
    endEquity,
    netProfit,
    exposure: bars ? Math.min(100, (held / bars) * 100) : 0,
    totalCommission: run.totalCommission,
    recoveryFactor: maxDDcash > 0 ? netProfit / maxDDcash : null,
    bench,
    alpha,
    beta,
    correlation: vb > 0 && vs > 0 ? cov / Math.sqrt(vb * vs) : 0,
  };
}

function maxDrawdownCash(values: number[]): number {
  let peak = -Infinity;
  let worst = 0;
  for (const v of values) {
    peak = Math.max(peak, v);
    worst = Math.max(worst, peak - v);
  }
  return worst;
}

export interface PeriodReturn {
  key: string;
  year: number;
  month?: number;
  ret: number; // %
  bench: number; // %
}

/** Calendar-month (or year) returns, compounding from the last value of the previous period. */
export function calendarReturns(points: EquityPoint[], by: "month" | "year"): PeriodReturn[] {
  const out: PeriodReturn[] = [];
  if (!points.length) return out;
  let prevE = points[0].equity;
  let prevB = points[0].benchmark;
  let cur: { key: string; year: number; month?: number; e: number; b: number } | null = null;
  for (const p of points) {
    const d = new Date(p.t * 1000);
    const year = d.getUTCFullYear();
    const month = d.getUTCMonth();
    const key = by === "month" ? `${year}-${String(month + 1).padStart(2, "0")}` : String(year);
    if (cur && cur.key !== key) {
      out.push({ key: cur.key, year: cur.year, month: cur.month, ret: (cur.e / prevE - 1) * 100, bench: (cur.b / prevB - 1) * 100 });
      prevE = cur.e;
      prevB = cur.b;
    }
    cur = { key, year, month: by === "month" ? month : undefined, e: p.equity, b: p.benchmark };
  }
  if (cur) out.push({ key: cur.key, year: cur.year, month: cur.month, ret: (cur.e / prevE - 1) * 100, bench: (cur.b / prevB - 1) * 100 });
  return out;
}

export function rollingSharpe(points: EquityPoint[], riskFreePct: number, ppy: number): { t: number; v: number }[] {
  const w = Math.max(20, Math.round(ppy / 2));
  const eq = points.map((p) => p.equity);
  const r = periodReturns(eq);
  const rfp = Math.pow(1 + riskFreePct / 100, 1 / ppy) - 1;
  const out: { t: number; v: number }[] = [];
  let s = 0;
  let s2 = 0;
  for (let i = 0; i < r.length; i++) {
    s += r[i];
    s2 += r[i] * r[i];
    if (i >= w) {
      s -= r[i - w];
      s2 -= r[i - w] * r[i - w];
    }
    if (i >= w - 1) {
      const m = s / w;
      const v = (s2 - w * m * m) / (w - 1);
      const sd = v > 1e-18 ? Math.sqrt(v) : 0;
      out.push({ t: points[i + 1].t, v: sd > 0 ? ((m - rfp) / sd) * Math.sqrt(ppy) : 0 });
    }
  }
  return out;
}

export interface HistogramBin {
  from: number;
  to: number;
  count: number;
}

export function histogram(values: number[], bins = 30, clip = 0.01): HistogramBin[] {
  if (!values.length) return [];
  let lo = quantile(values, clip);
  let hi = quantile(values, 1 - clip);
  if (lo === hi) {
    lo -= 0.5;
    hi += 0.5;
  }
  const width = (hi - lo) / bins;
  const out: HistogramBin[] = Array.from({ length: bins }, (_, k) => ({ from: lo + k * width, to: lo + (k + 1) * width, count: 0 }));
  for (const v of values) {
    const k = Math.min(bins - 1, Math.max(0, Math.floor((v - lo) / width)));
    out[k].count++;
  }
  return out;
}
