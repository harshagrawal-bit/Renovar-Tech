import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as ta from "../indicators.ts";

const ref = JSON.parse(readFileSync(new URL("./reference.json", import.meta.url), "utf8"));
const b = ref.bars;
const data = { open: b.o, high: b.h, low: b.l, close: b.c, volume: b.v };

function same(name: string, actual: Float64Array, expected: (number | null)[]) {
  assert.equal(actual.length, expected.length, `${name}: length`);
  for (let i = 0; i < expected.length; i++) {
    const e = expected[i];
    const a = actual[i];
    if (e === null) {
      assert.ok(Number.isNaN(a), `${name}[${i}] should be NaN (warm-up), got ${a}`);
    } else {
      assert.ok(Math.abs(a - e) <= 1e-9 * Math.max(1, Math.abs(e)), `${name}[${i}]: ${a} != ${e}`);
    }
  }
}

test("SMA / EMA match reference", () => {
  same("sma20", ta.sma(b.c, 20), ref.sma20);
  same("ema20", ta.ema(b.c, 20), ref.ema20);
});

test("RSI (Wilder) matches reference", () => same("rsi14", ta.rsi(b.c, 14), ref.rsi14));
test("ATR (Wilder) matches reference", () => same("atr14", ta.atr(data, 14), ref.atr14));

test("MACD matches reference", () => {
  const m = ta.macd(b.c, 12, 26, 9);
  same("macd", m.macd, ref.macd);
  same("signal", m.signal, ref.macdSignal);
  same("hist", m.hist, ref.macdHist);
});

test("Bollinger Bands match reference", () => {
  const bb = ta.bbands(b.c, 20, 2);
  same("upper", bb.upper, ref.bbUpper);
  same("middle", bb.middle, ref.bbMiddle);
  same("lower", bb.lower, ref.bbLower);
});

test("Stochastic matches reference", () => {
  const s = ta.stoch(data, 14, 3, 3);
  same("k", s.k, ref.stochK);
  same("d", s.d, ref.stochD);
});

test("ADX / DMI match reference", () => {
  const a = ta.adx(data, 14);
  same("adx", a.adx, ref.adx);
  same("+DI", a.plusDI, ref.plusDI);
  same("-DI", a.minusDI, ref.minusDI);
});

test("CCI matches reference", () => same("cci20", ta.cci(data, 20), ref.cci20));

test("textbook values", () => {
  // SMA of 1..5 over 3 = 2, 3, 4
  assert.deepEqual(Array.from(ta.sma([1, 2, 3, 4, 5], 3)).slice(2), [2, 3, 4]);
  // EMA(3): seed = mean(1,2,3) = 2; alpha = 0.5 → 3, 4
  assert.deepEqual(Array.from(ta.ema([1, 2, 3, 4, 5], 3)).slice(2), [2, 3, 4]);
  // Steadily rising prices → RSI 100
  assert.equal(ta.rsi([1, 2, 3, 4, 5, 6, 7, 8], 3)[7], 100);
  // Highest/lowest include the current bar
  assert.deepEqual(Array.from(ta.highest([3, 1, 4, 1, 5], 2)).slice(1), [3, 4, 4, 5]);
  // OBV
  assert.deepEqual(Array.from(ta.obv({ close: [10, 11, 11, 9], volume: [5, 7, 3, 2] })), [0, 7, 7, 5]);
});

test("indicators are causal (no lookahead)", () => {
  const cut = 250;
  const sub = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, (v as number[]).slice(0, cut)])) as typeof data;
  const checks: [string, (d: typeof data) => Float64Array][] = [
    ["ema", (d) => ta.ema(d.close, 30)],
    ["rsi", (d) => ta.rsi(d.close, 14)],
    ["supertrend", (d) => ta.supertrend(d, 10, 3).value],
    ["psar", (d) => ta.psar(d)],
    ["hma", (d) => ta.hma(d.close, 21)],
    ["adx", (d) => ta.adx(d, 14).adx],
    ["vwap", (d) => ta.vwap(d, 20)],
  ];
  for (const [name, f] of checks) {
    const full = f(data);
    const part = f(sub);
    for (let i = 0; i < cut; i++) {
      const a = full[i];
      const p = part[i];
      assert.ok((Number.isNaN(a) && Number.isNaN(p)) || a === p, `${name}[${i}] changed when future bars were removed`);
    }
  }
});
