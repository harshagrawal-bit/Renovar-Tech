// Event-driven execution engine. Per bar, in this order:
//   1. a signal from the previous close fills at this bar's open (fillAt = "nextOpen")
//   2. protective stops / targets are checked against this bar's open, low and high
//   3. the strategy decides at this bar's close
//   4. equity is marked to market at the close
// Nothing in a bar's decision can see that bar's future or any later bar.

import { atr } from "./indicators.ts";
import type {
  BacktestRun,
  BacktestSettings,
  Bars,
  DecideFn,
  EquityPoint,
  ExitReason,
  PositionView,
  RiskRules,
  Side,
  Signal,
  Trade,
} from "./types.ts";

export interface EngineInput {
  bars: Bars;
  settings: BacktestSettings;
  decide: DecideFn;
  risk?: RiskRules;
  /** Stop iterating after this index (used by the lookahead test). */
  lastIndex?: number;
}

export function windowIndices(bars: Bars, startTime?: number, endTime?: number): [number, number] {
  const n = bars.t.length;
  let s = 0;
  if (startTime != null) while (s < n && bars.t[s] < startTime) s++;
  let e = n - 1;
  if (endTime != null) while (e >= 0 && bars.t[e] > endTime) e--;
  return [s, e];
}

export function runBacktest({ bars, settings, decide, risk = {}, lastIndex }: EngineInput): BacktestRun {
  const { t, o, h, l, c } = bars;
  const [startIndex, windowEnd] = windowIndices(bars, settings.startTime, settings.endTime);
  const endIndex = lastIndex != null ? Math.min(lastIndex, windowEnd) : windowEnd;
  if (endIndex - startIndex < 1) throw new Error("Not enough bars in the selected date range.");

  const slip = Math.max(0, settings.slippageBps) / 10000;
  const commRate = Math.max(0, settings.commissionPct) / 100;
  const fee = Math.max(0, settings.commissionFixed);
  const allowLong = settings.direction !== "short";
  const allowShort = settings.direction !== "long";
  const initial = settings.initialCapital;

  const atrCache = new Map<number, Float64Array>();
  const atrAt = (period: number, i: number) => {
    let s = atrCache.get(period);
    if (!s) {
      s = atr({ high: h, low: l, close: c }, period);
      atrCache.set(period, s);
    }
    return s[i];
  };

  const warnings = new Set<string>();
  const trades: Trade[] = [];
  const equity: EquityPoint[] = [];
  const decisions: Array<[number, Signal]> = [];

  let cash = initial;
  let qty = 0;
  let side: Side = "flat";
  // `side` is mutated inside open()/close(); read it through this to avoid stale TS narrowing.
  const sideNow = (): Side => side;
  let entryPrice = 0;
  let entryIndex = 0;
  let entryComm = 0;
  let entryEquity = 0;
  let stopPrice = NaN;
  let targetPrice = NaN;
  let trailPct = NaN;
  let trailDist = NaN;
  let extreme = NaN;
  let maxHigh = NaN;
  let minLow = NaN;
  let totalCommission = 0;
  let pending: Signal | null = null;
  let pendingSignal: Signal | null = null;
  let bankrupt = false;

  const view = (price: number, i: number): PositionView => ({
    side,
    qty: Math.abs(qty),
    entryPrice: side === "flat" ? 0 : entryPrice,
    entryTime: side === "flat" ? 0 : t[entryIndex],
    barsHeld: side === "flat" ? 0 : i - entryIndex,
    unrealizedPct:
      side === "long"
        ? ((price - entryPrice) / entryPrice) * 100
        : side === "short"
          ? ((entryPrice - price) / entryPrice) * 100
          : 0,
  });

  function open(dir: "long" | "short", raw: number, i: number, sig: Signal, sigIdx: number) {
    const isLong = dir === "long";
    const fill = isLong ? raw * (1 + slip) : raw * (1 - slip);
    const eq = cash;
    if (!(eq > 0) || !(fill > 0)) return;

    let units: number;
    const frac = sig.size != null && sig.size > 0 ? Math.min(sig.size, 10) : null;
    if (frac != null) {
      units = (eq * frac - fee) / (fill * (1 + commRate));
    } else if (settings.sizing.mode === "fixedUnits") {
      units = settings.sizing.value;
      const maxUnits = (eq - fee) / (fill * (1 + commRate));
      if (units > maxUnits) {
        units = maxUnits;
        warnings.add("Fixed unit size exceeded available equity on some entries and was reduced.");
      }
    } else {
      const notional =
        settings.sizing.mode === "fixedCash" ? Math.min(settings.sizing.value, eq) : (eq * settings.sizing.value) / 100;
      units = (notional - fee) / (fill * (1 + commRate));
    }
    if (!settings.fractional) units = Math.floor(units + 1e-9);
    if (!(units > 0) || !Number.isFinite(units)) {
      warnings.add("Some entries were skipped because the position size rounded to zero. Enable fractional units or add capital.");
      return;
    }

    const comm = units * fill * commRate + fee;
    totalCommission += comm;
    if (isLong) {
      cash -= units * fill + comm;
      qty = units;
    } else {
      cash += units * fill - comm;
      qty = -units;
    }
    side = dir;
    entryPrice = fill;
    entryIndex = i;
    entryComm = comm;
    entryEquity = eq;
    maxHigh = fill;
    minLow = fill;
    extreme = fill;
    const sign = isLong ? 1 : -1;

    stopPrice = NaN;
    if (sig.stopLoss != null && Number.isFinite(sig.stopLoss)) stopPrice = sig.stopLoss;
    else if (risk.stopLoss && risk.stopLoss.value > 0) {
      const r = risk.stopLoss;
      stopPrice =
        r.type === "atr" ? fill - sign * r.value * atrAt(r.atrPeriod ?? 14, sigIdx) : fill * (1 - (sign * r.value) / 100);
    }
    if ((isLong && stopPrice >= fill) || (!isLong && stopPrice <= fill)) {
      warnings.add("A stop-loss was on the wrong side of the entry price, so the trade exited immediately.");
    }

    targetPrice = NaN;
    if (sig.takeProfit != null && Number.isFinite(sig.takeProfit)) targetPrice = sig.takeProfit;
    else if (risk.takeProfit && risk.takeProfit.value > 0) {
      const r = risk.takeProfit;
      if (r.type === "rr") {
        if (Number.isFinite(stopPrice)) targetPrice = fill + sign * r.value * Math.abs(fill - stopPrice);
        else warnings.add("Risk:reward take-profit needs a stop-loss; it was ignored.");
      } else if (r.type === "atr") {
        targetPrice = fill + sign * r.value * atrAt(r.atrPeriod ?? 14, sigIdx);
      } else {
        targetPrice = fill * (1 + (sign * r.value) / 100);
      }
    }

    trailPct = NaN;
    trailDist = NaN;
    if (risk.trailingStop && risk.trailingStop.value > 0) {
      const r = risk.trailingStop;
      if (r.type === "atr") trailDist = r.value * atrAt(r.atrPeriod ?? 14, sigIdx);
      else trailPct = r.value / 100;
    }
  }

  function close(raw: number, i: number, reason: ExitReason, isLimit = false) {
    const isLong = side === "long";
    const fill = isLimit ? raw : isLong ? raw * (1 - slip) : raw * (1 + slip);
    const units = Math.abs(qty);
    const comm = units * fill * commRate + fee;
    totalCommission += comm;
    if (isLong) cash += units * fill - comm;
    else cash -= units * fill + comm;

    maxHigh = Math.max(maxHigh, raw);
    minLow = Math.min(minLow, raw);
    const pnl = (isLong ? units * (fill - entryPrice) : units * (entryPrice - fill)) - entryComm - comm;
    const mae = isLong ? (entryPrice - minLow) / entryPrice : (maxHigh - entryPrice) / entryPrice;
    const mfe = isLong ? (maxHigh - entryPrice) / entryPrice : (entryPrice - minLow) / entryPrice;
    trades.push({
      id: trades.length + 1,
      side: isLong ? "long" : "short",
      entryTime: t[entryIndex],
      entryIndex,
      entryPrice,
      exitTime: t[i],
      exitIndex: i,
      exitPrice: fill,
      qty: units,
      pnl,
      returnPct: (pnl / (units * entryPrice)) * 100,
      equityReturn: pnl / entryEquity,
      commission: entryComm + comm,
      barsHeld: i - entryIndex,
      exitReason: reason,
      mae: Math.max(0, mae) * 100,
      mfe: Math.max(0, mfe) * 100,
    });
    qty = 0;
    side = "flat";
    stopPrice = targetPrice = trailPct = trailDist = extreme = NaN;
  }

  function apply(sig: Signal, raw: number, i: number, sigIdx: number) {
    let action: Signal["action"] | null = sig.action;
    // A disabled direction can still be used to close the opposite position.
    if (action === "long" && !allowLong) action = side === "short" ? "exit" : null;
    if (action === "short" && !allowShort) action = side === "long" ? "exit" : null;
    if (!action) return;
    if (action === "exit") {
      if (side !== "flat") close(raw, i, sig.reason === "time" ? "time" : "signal");
      return;
    }
    if (side === action) return;
    if (side !== "flat") close(raw, i, "reverse");
    open(action, raw, i, sig, sigIdx);
  }

  for (let i = startIndex; i <= endIndex; i++) {
    if (pending) {
      apply(pending, o[i], i, i - 1);
      pending = null;
    }

    if (side !== "flat") {
      const isLong = side === "long";
      let trail = NaN;
      if (!Number.isNaN(trailPct)) trail = isLong ? extreme * (1 - trailPct) : extreme * (1 + trailPct);
      else if (!Number.isNaN(trailDist)) trail = isLong ? extreme - trailDist : extreme + trailDist;

      let eff = stopPrice;
      let reason: ExitReason = "stop";
      if (!Number.isNaN(trail) && (Number.isNaN(eff) || (isLong ? trail > eff : trail < eff))) {
        eff = trail;
        reason = "trail";
      }
      const hasStop = !Number.isNaN(eff);
      const hasTarget = !Number.isNaN(targetPrice);
      if (isLong) {
        if (hasStop && o[i] <= eff) close(o[i], i, reason);
        else if (hasTarget && o[i] >= targetPrice) close(o[i], i, "target", true);
        else if (hasStop && l[i] <= eff) close(eff, i, reason);
        else if (hasTarget && h[i] >= targetPrice) close(targetPrice, i, "target", true);
      } else {
        if (hasStop && o[i] >= eff) close(o[i], i, reason);
        else if (hasTarget && o[i] <= targetPrice) close(o[i], i, "target", true);
        else if (hasStop && h[i] >= eff) close(eff, i, reason);
        else if (hasTarget && l[i] <= targetPrice) close(targetPrice, i, "target", true);
      }
    }

    // Excursions and the trailing anchor only learn from a bar once it is complete.
    if (side !== "flat") {
      maxHigh = Math.max(maxHigh, h[i]);
      minLow = Math.min(minLow, l[i]);
      extreme = side === "long" ? Math.max(extreme, h[i]) : Math.min(extreme, l[i]);
    }

    let sig: Signal | null = null;
    if (side !== "flat" && risk.maxBarsInTrade && risk.maxBarsInTrade > 0 && i - entryIndex >= risk.maxBarsInTrade) {
      sig = { action: "exit", reason: "time" };
    } else {
      sig = decide(i, { position: view(c[i], i), equity: cash + qty * c[i], cash });
    }
    if (sig) {
      decisions.push([i, sig]);
      if (settings.fillAt === "close") apply(sig, c[i], i, i);
      else if (i < endIndex) pending = sig;
      else pendingSignal = sig;
    }

    const eq = cash + qty * c[i];
    equity.push({
      t: t[i],
      equity: eq,
      benchmark: (initial * c[i]) / c[startIndex],
      pos: sideNow() === "long" ? 1 : sideNow() === "short" ? -1 : 0,
    });

    if (eq <= 0) {
      if (sideNow() !== "flat") close(c[i], i, "stop");
      equity[equity.length - 1].equity = Math.max(0, cash);
      bankrupt = true;
      warnings.add("The account was wiped out — equity reached zero. The backtest stopped there.");
      break;
    }
  }

  let openPosition: PositionView | null = null;
  if (side !== "flat") {
    const last = equity.length - 1;
    const li = startIndex + last;
    openPosition = view(c[li], li);
    close(c[li], li, "end");
    equity[last].equity = cash;
    equity[last].pos = 0;
  }

  return {
    equity,
    trades,
    startIndex,
    endIndex: startIndex + equity.length - 1,
    pendingSignal,
    openPosition,
    totalCommission,
    warnings: [...warnings],
    logs: [],
    decisions,
    bankrupt,
  };
}
