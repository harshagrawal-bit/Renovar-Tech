import assert from "node:assert/strict";
import { test } from "node:test";
import { runBacktest } from "../backtest.ts";
import { calendarReturns, computeMetrics, probabilisticSharpe, seriesMetrics } from "../metrics.ts";
import { monkeyTest, monteCarlo } from "../montecarlo.ts";
import { compareDecisions, lookaheadCutoffs, sliceBars } from "../robustness.ts";
import { calendarSeries } from "../registry.ts";
import { runVisual } from "../report.ts";
import { compileCode, compileVisual } from "../strategy.ts";
import { TEMPLATES } from "../templates.ts";
import { DEFAULT_SETTINGS, type BacktestSettings, type Bars, type DecideFn, type Signal, type Trade } from "../types.ts";

const DAY = 86400;

function bars(rows: [number, number, number, number][]): Bars {
  return {
    t: rows.map((_, i) => 1_600_000_000 + i * DAY),
    o: rows.map((r) => r[0]),
    h: rows.map((r) => r[1]),
    l: rows.map((r) => r[2]),
    c: rows.map((r) => r[3]),
    v: rows.map(() => 1000),
  };
}

const noCosts: BacktestSettings = { ...DEFAULT_SETTINGS, commissionPct: 0, slippageBps: 0 };
const close = (a: number, b: number) => Math.abs(a - b) < 1e-9 * Math.max(1, Math.abs(b));

/** decide() that emits a fixed script of signals by bar index. */
const script = (s: Record<number, Signal>): DecideFn => (i) => s[i] ?? null;

test("signal at close fills at next open; equity marks to market", () => {
  const b = bars([
    [100, 101, 99, 100],
    [100, 102, 99, 101], // buy signal here
    [102, 104, 101, 103], // filled at open 102
    [104, 106, 103, 105], // exit signal
    [106, 107, 104, 105], // exit fills at open 106
  ]);
  const run = runBacktest({ bars: b, settings: noCosts, decide: script({ 1: { action: "long" }, 3: { action: "exit" } }) });
  assert.equal(run.trades.length, 1);
  const t = run.trades[0];
  assert.equal(t.entryPrice, 102);
  assert.equal(t.exitPrice, 106);
  assert.equal(t.entryIndex, 2);
  assert.equal(t.exitIndex, 4);
  assert.equal(t.barsHeld, 2);
  const units = 10000 / 102;
  assert.ok(close(t.pnl, units * 4));
  // bar 2 close: 103 marked to market
  assert.ok(close(run.equity[2].equity, units * 103));
  assert.ok(close(run.equity[4].equity, 10000 + units * 4));
  assert.equal(run.equity[2].pos, 1);
});

test("commission and slippage are charged on both sides", () => {
  const b = bars([
    [100, 100, 100, 100],
    [100, 100, 100, 100],
    [110, 110, 110, 110],
    [110, 110, 110, 110],
  ]);
  const s: BacktestSettings = { ...DEFAULT_SETTINGS, commissionPct: 0.1, slippageBps: 10 };
  const run = runBacktest({ bars: b, settings: s, decide: script({ 0: { action: "long" }, 1: { action: "exit" } }) });
  const t = run.trades[0];
  const buy = 100 * 1.001;
  const sell = 110 * 0.999;
  const units = 10000 / (buy * 1.001);
  const expected = units * (sell - buy) - units * buy * 0.001 - units * sell * 0.001;
  assert.ok(close(t.entryPrice, buy));
  assert.ok(close(t.exitPrice, sell));
  assert.ok(close(t.pnl, expected), `${t.pnl} vs ${expected}`);
  assert.ok(close(run.equity[run.equity.length - 1].equity, 10000 + expected));
  assert.ok(close(run.totalCommission, units * buy * 0.001 + units * sell * 0.001));
});

test("stop gapped through fills at the open, not the stop", () => {
  const b = bars([
    [100, 100, 100, 100], // signal
    [100, 101, 99, 100], // entry 100, stop 95
    [90, 92, 88, 91], // gaps below stop → fill 90
    [91, 92, 90, 91],
  ]);
  const run = runBacktest({
    bars: b,
    settings: noCosts,
    decide: script({ 0: { action: "long" } }),
    risk: { stopLoss: { type: "percent", value: 5 } },
  });
  const t = run.trades[0];
  assert.equal(t.exitReason, "stop");
  assert.equal(t.exitPrice, 90);
  assert.equal(t.exitIndex, 2);
});

test("stop and target in the same bar: stop is assumed first", () => {
  const b = bars([
    [100, 100, 100, 100],
    [100, 100, 100, 100], // entry at 100, stop 95, target 110
    [100, 112, 94, 105], // both touched
    [105, 105, 105, 105],
  ]);
  const run = runBacktest({
    bars: b,
    settings: noCosts,
    decide: script({ 0: { action: "long" } }),
    risk: { stopLoss: { type: "percent", value: 5 }, takeProfit: { type: "percent", value: 10 } },
  });
  assert.equal(run.trades[0].exitReason, "stop");
  assert.equal(run.trades[0].exitPrice, 95);
});

test("take-profit fills at the limit price without slippage; rr target uses stop distance", () => {
  const b = bars([
    [100, 100, 100, 100],
    [100, 100, 99, 100], // entry 100*(1+slip)
    [101, 120, 100, 115],
    [115, 115, 115, 115],
  ]);
  const s = { ...noCosts, slippageBps: 10 };
  const run = runBacktest({
    bars: b,
    settings: s,
    decide: script({ 0: { action: "long" } }),
    risk: { stopLoss: { type: "percent", value: 5 }, takeProfit: { type: "rr", value: 2 } },
  });
  const entry = 100 * 1.001;
  const stop = entry * 0.95;
  const target = entry + 2 * (entry - stop);
  assert.equal(run.trades[0].exitReason, "target");
  assert.ok(close(run.trades[0].exitPrice, target));
});

test("trailing stop ratchets on completed bars only", () => {
  const b = bars([
    [100, 100, 100, 100],
    [100, 100, 100, 100], // entry 100, trail 10% → 90
    [100, 120, 99, 118], // high 120 completes → next trail 108
    [118, 119, 107, 110], // low 107 < 108 → exit at 108
    [110, 110, 110, 110],
  ]);
  const run = runBacktest({ bars: b, settings: noCosts, decide: script({ 0: { action: "long" } }), risk: { trailingStop: { type: "percent", value: 10 } } });
  const t = run.trades[0];
  assert.equal(t.exitReason, "trail");
  assert.ok(close(t.exitPrice, 108));
  assert.equal(t.exitIndex, 3);
});

test("short trades profit when price falls; reversal closes then opens", () => {
  const b = bars([
    [100, 100, 100, 100],
    [100, 100, 100, 100], // short at 100
    [90, 90, 90, 90], // reverse signal at close
    [80, 80, 80, 80], // cover at 80, go long at 80
    [88, 88, 88, 88],
  ]);
  const s = { ...noCosts, direction: "both" as const };
  const run = runBacktest({ bars: b, settings: s, decide: script({ 0: { action: "short" }, 2: { action: "long" } }) });
  assert.equal(run.trades.length, 2);
  const [sh, lg] = run.trades;
  assert.equal(sh.side, "short");
  assert.equal(sh.exitReason, "reverse");
  assert.ok(close(sh.pnl, 100 * 20)); // 100 units × 20
  assert.equal(lg.side, "long");
  assert.equal(lg.exitReason, "end");
  assert.ok(close(lg.entryPrice, 80));
  // equity after short: 12000 → long 150 units at 80 → closes at 88 = 13200
  assert.ok(close(run.equity[run.equity.length - 1].equity, 13200));
});

test("long-only direction ignores short signals", () => {
  const b = bars([
    [100, 100, 100, 100],
    [100, 100, 100, 100],
    [90, 90, 90, 90],
  ]);
  const run = runBacktest({ bars: b, settings: noCosts, decide: script({ 0: { action: "short" } }) });
  assert.equal(run.trades.length, 0);
});

test("non-fractional sizing floors units", () => {
  const b = bars([
    [300, 300, 300, 300],
    [300, 300, 300, 300],
    [300, 300, 300, 300],
  ]);
  const run = runBacktest({ bars: b, settings: { ...noCosts, fractional: false, initialCapital: 1000 }, decide: script({ 0: { action: "long" } }) });
  assert.equal(run.trades[0].qty, 3);
});

test("metrics: CAGR, total return and drawdown", () => {
  const year = 365.25 * DAY;
  const m = seriesMetrics([100, 150, 120, 200], [0, year / 3, (2 * year) / 3, year], 0);
  assert.ok(close(m.totalReturn, 100));
  assert.ok(close(m.cagr, 100));
  assert.ok(close(m.maxDrawdown, 20));
});

test("PSR is 0.5 at zero Sharpe and rises with sample size", () => {
  assert.ok(close(probabilisticSharpe(0, 100, 0, 0), 0.5));
  assert.ok(probabilisticSharpe(0.1, 1000, 0, 0) > probabilisticSharpe(0.1, 100, 0, 0));
  // SR 0.1, n=101, normal returns: z = 0.1*10/sqrt(1+0.005) ≈ 0.9975 → Φ ≈ 0.8407
  assert.ok(Math.abs(probabilisticSharpe(0.1, 101, 0, 0) - 0.8407) < 1e-3);
});

test("calendar returns chain correctly", () => {
  const t = (y: number, m: number, d: number) => Date.UTC(y, m, d) / 1000;
  const pts = [
    { t: t(2024, 0, 2), equity: 100, benchmark: 100, pos: 0 },
    { t: t(2024, 0, 31), equity: 110, benchmark: 100, pos: 0 },
    { t: t(2024, 1, 15), equity: 99, benchmark: 100, pos: 0 },
  ];
  const months = calendarReturns(pts, "month");
  assert.equal(months.length, 2);
  assert.ok(close(months[0].ret, 10));
  assert.ok(close(months[1].ret, -10));
});

// --- synthetic market for strategy-level tests
function market(n = 900, seed = 3): Bars {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const rows: [number, number, number, number][] = [];
  let p = 100;
  for (let i = 0; i < n; i++) {
    const o = p;
    const c = o * (1 + (rnd() - 0.48) * 0.04 + 0.01 * Math.sin(i / 40));
    rows.push([o, Math.max(o, c) * (1 + rnd() * 0.01), Math.min(o, c) * (1 - rnd() * 0.01), c]);
    p = c;
  }
  return bars(rows);
}

test("every visual template runs and passes the lookahead test", () => {
  const b = market();
  for (const tpl of TEMPLATES.filter((t) => t.kind === "visual")) {
    const settings = { ...DEFAULT_SETTINGS, ...tpl.settings };
    const { run, lookahead } = runVisual(b, tpl.visual!, settings);
    assert.ok(lookahead.passed, `${tpl.id} failed lookahead`);
    assert.ok(run.equity.length > 800, tpl.id);
    const m = computeMetrics(run, 4, 10000);
    assert.ok(Number.isFinite(m.sharpe), `${tpl.id} sharpe`);
  }
});

test("every code template compiles and runs", () => {
  const b = market();
  for (const tpl of TEMPLATES.filter((t) => t.kind === "code")) {
    const compiled = compileCode(b, tpl.code!);
    const run = runBacktest({ bars: b, settings: DEFAULT_SETTINGS, decide: compiled.decide });
    assert.ok(run.trades.length > 0, `${tpl.id} produced no trades`);
  }
});

test("code: replaying recorded decisions reproduces the run exactly", async () => {
  const { replayDecide } = await import("../strategy.ts");
  const b = market();
  const tpl = TEMPLATES.find((t) => t.id === "code-ema-atr")!;
  const live = runBacktest({ bars: b, settings: DEFAULT_SETTINGS, decide: compileCode(b, tpl.code!).decide });
  const replay = runBacktest({ bars: b, settings: DEFAULT_SETTINGS, decide: replayDecide(live.decisions) });
  assert.deepEqual(replay.trades, live.trades);
  assert.deepEqual(replay.equity, live.equity);
});

test("lookahead test catches a strategy that peeks at tomorrow", () => {
  const b = market();
  const cheat = `
    function init({ data }) {
      const tomorrow = new Float64Array(data.close.length).fill(NaN);
      for (let i = 0; i + 1 < data.close.length; i++) tomorrow[i] = data.close[i + 1];
      return { tomorrow };
    }
    function onBar({ bar, ind, position, buy, exit, last }) {
      if (last(ind.tomorrow) > bar.close) buy(); else if (position.side === "long") exit();
    }`;
  const full = runBacktest({ bars: b, settings: DEFAULT_SETTINGS, decide: compileCode(b, cheat).decide });
  const checks = lookaheadCutoffs(full.startIndex, full.endIndex).map((cut) => {
    const sub = sliceBars(b, cut + 1);
    const trunc = runBacktest({ bars: sub, settings: DEFAULT_SETTINGS, decide: compileCode(sub, cheat).decide });
    return compareDecisions(full.decisions, trunc.decisions, cut, b.t);
  });
  assert.ok(checks.some((c) => c.mismatch), "cheating strategy should be flagged");
  // and the cheat is (unrealistically) profitable — which is exactly why the test matters
  assert.ok(full.equity[full.equity.length - 1].equity > 10000);
});

test("onBar only sees data up to the current bar", () => {
  const b = market(300);
  const code = `function onBar({ i, data, ind }) {
    if (data.close.length !== i + 1 || ind.sma.length !== i + 1) throw new Error("future visible at " + i);
  }
  function init({ data, ta }) { return { sma: ta.sma(data.close, 5) }; }`;
  const compiled = compileCode(b, code);
  assert.doesNotThrow(() => runBacktest({ bars: b, settings: DEFAULT_SETTINGS, decide: compiled.decide }));
});

test("compileVisual: crossesAbove fires only on the crossing bar", () => {
  const b = bars([
    [1, 1, 1, 1],
    [2, 2, 2, 2],
    [3, 3, 3, 3],
    [5, 5, 5, 5],
    [6, 6, 6, 6],
  ]);
  const { decide } = compileVisual(
    b,
    {
      longEntry: { logic: "all", conditions: [{ id: "a", left: { kind: "price", field: "close" }, op: "crossesAbove", right: { kind: "value", value: 4 } }] },
      longExit: { logic: "all", conditions: [] },
      shortEntry: { logic: "all", conditions: [] },
      shortExit: { logic: "all", conditions: [] },
      risk: {},
    },
    { direction: "long" },
  );
  const flat = { position: { side: "flat" as const, qty: 0, entryPrice: 0, entryTime: 0, barsHeld: 0, unrealizedPct: 0 }, equity: 1, cash: 1 };
  assert.deepEqual([0, 1, 2, 3, 4].map((i) => decide(i, flat)?.action ?? null), [null, null, null, "long", null]);
});

test("Monte Carlo and random-entry results can't fall below −100% (shorts through a rally wipe out, not flip sign)", () => {
  // Price quadruples: any short held across it loses > 100% of its notional.
  const n = 400;
  const b = bars(Array.from({ length: n }, (_, i) => {
    const p = 10 * 4 ** (i / n) * (1 + 0.05 * Math.sin(i / 3));
    return [p, p * 1.02, p * 0.98, p] as [number, number, number, number];
  }));
  const trades: Trade[] = Array.from({ length: 8 }, (_, k) => ({
    id: k + 1, side: "short", entryTime: b.t[k * 40], entryIndex: k * 40, entryPrice: 10, exitTime: b.t[k * 40 + 35], exitIndex: k * 40 + 35,
    exitPrice: 25, qty: 1, pnl: -15, returnPct: -150, equityReturn: -1.5, commission: 0, barsHeld: 35, exitReason: "signal", mae: 150, mfe: 0,
  }));
  const mc = monteCarlo(trades, 200)!;
  assert.ok(mc.finalReturn.p5 >= -100 && mc.maxDrawdown.p95 <= 100);
  const mk = monkeyTest(b, trades, 0, n - 1, noCosts, 200)!;
  assert.equal(mk.strategyReturn, -100);
  assert.ok(mk.distribution.p5 >= -100);
  assert.ok(mk.histogram[0].from >= -100);
});

test("calendar fields: weekday, month, session count and weekdays left are correct and causal", () => {
  // Weekdays from Thu 2024-02-01 to Fri 2024-03-08 (2024 is a leap year), skipping Mon 2024-02-19 as a "holiday".
  const t: number[] = [];
  for (let d = Date.UTC(2024, 1, 1); d <= Date.UTC(2024, 2, 8); d += DAY * 1000) {
    const wd = new Date(d).getUTCDay();
    if (wd !== 0 && wd !== 6 && d !== Date.UTC(2024, 1, 19)) t.push(d / 1000);
  }
  const b: Bars = { t, o: t.map(() => 1), h: t.map(() => 1), l: t.map(() => 1), c: t.map(() => 1), v: t.map(() => 0) };
  const at = (iso: string) => t.indexOf(Date.parse(iso) / 1000);
  const dow = calendarSeries(b, "dayOfWeek");
  const month = calendarSeries(b, "month");
  const session = calendarSeries(b, "tradingDayOfMonth");
  const left = calendarSeries(b, "weekdaysLeftInMonth");
  assert.equal(dow[at("2024-02-01")], 4);
  assert.equal(dow[at("2024-02-05")], 1);
  assert.equal(month[at("2024-03-01")], 3);
  assert.equal(session[at("2024-02-01")], 1);
  assert.equal(session[at("2024-02-20")], 13); // the skipped Monday isn't counted
  assert.equal(session[at("2024-03-01")], 1);
  assert.equal(left[at("2024-02-29")], 0); // last weekday of February
  assert.equal(left[at("2024-02-28")], 1);
  assert.equal(left[at("2024-02-23")], 4); // Mon 26 … Thu 29
  // Values never depend on later bars.
  const cut = at("2024-02-21");
  const sub = sliceBars(b, cut + 1);
  for (const f of ["dayOfWeek", "tradingDayOfMonth", "weekdaysLeftInMonth"] as const) {
    assert.deepEqual(Array.from(calendarSeries(sub, f)), Array.from(calendarSeries(b, f)).slice(0, cut + 1));
  }
});

test("visual: calendar operand with equals enters on the last weekday of the month", () => {
  const t: number[] = [];
  for (let d = Date.UTC(2023, 0, 2); t.length < 300; d += DAY * 1000) {
    const wd = new Date(d).getUTCDay();
    if (wd !== 0 && wd !== 6) t.push(d / 1000);
  }
  const b: Bars = { t, o: t.map(() => 100), h: t.map(() => 101), l: t.map(() => 99), c: t.map(() => 100), v: t.map(() => 0) };
  const { decide } = compileVisual(
    b,
    {
      longEntry: { logic: "all", conditions: [{ id: "a", left: { kind: "calendar", field: "weekdaysLeftInMonth" }, op: "equals", right: { kind: "value", value: 0 } }] },
      longExit: { logic: "all", conditions: [{ id: "b", left: { kind: "calendar", field: "tradingDayOfMonth" }, op: "equals", right: { kind: "value", value: 3 } }] },
      shortEntry: { logic: "all", conditions: [] },
      shortExit: { logic: "all", conditions: [] },
      risk: {},
    },
    { direction: "long" },
  );
  const flat = { position: { side: "flat" as const, qty: 0, entryPrice: 0, entryTime: 0, barsHeld: 0, unrealizedPct: 0 }, equity: 1, cash: 1 };
  const fired = t.filter((_, i) => decide(i, flat)?.action === "long").map((x) => new Date(x * 1000).toISOString().slice(0, 10));
  assert.deepEqual(fired.slice(0, 3), ["2023-01-31", "2023-02-28", "2023-03-31"]);
  const run = runVisual(b, { longEntry: { logic: "all", conditions: [{ id: "a", left: { kind: "calendar", field: "weekdaysLeftInMonth" }, op: "equals", right: { kind: "value", value: 0 } }] }, longExit: { logic: "all", conditions: [{ id: "b", left: { kind: "calendar", field: "tradingDayOfMonth" }, op: "equals", right: { kind: "value", value: 3 } }] }, shortEntry: { logic: "all", conditions: [] }, shortExit: { logic: "all", conditions: [] }, risk: {} }, noCosts);
  assert.ok(run.lookahead.passed);
  assert.ok(run.run.trades.every((tr) => tr.barsHeld === 3)); // in at day-1 open... out at day-4 open
});
