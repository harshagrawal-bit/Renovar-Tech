import { ta } from "./indicators.ts";
import { calendarSeries, computeIndicator, priceSeries } from "./registry.ts";
import type {
  BacktestSettings,
  Bars,
  Condition,
  DecideFn,
  Operand,
  RuleGroup,
  Signal,
  VisualStrategy,
} from "./types.ts";

type Resolved = Float64Array | number;

export interface CompiledVisual {
  decide: DecideFn;
  /** Every series the rules reference, keyed by a readable label — used for chart overlays. */
  series: Map<string, Float64Array>;
}

export function compileVisual(bars: Bars, vs: VisualStrategy, settings: Pick<BacktestSettings, "direction">): CompiledVisual {
  const cache = new Map<string, Record<string, Float64Array>>();
  const priceCache = new Map<string, Float64Array>();
  const series = new Map<string, Float64Array>();

  const resolve = (op: Operand): Resolved => {
    if (op.kind === "value") return op.value;
    if (op.kind === "price") {
      let s = priceCache.get(op.field);
      if (!s) {
        s = priceSeries(bars, op.field);
        priceCache.set(op.field, s);
      }
      return s;
    }
    if (op.kind === "calendar") {
      const key = `cal:${op.field}`;
      let s = priceCache.get(key);
      if (!s) {
        s = calendarSeries(bars, op.field);
        priceCache.set(key, s);
      }
      return s;
    }
    const s = computeIndicator(bars, op.id, op.params, op.output, op.source, cache);
    series.set(`${op.id}:${JSON.stringify(op.params)}:${op.output ?? ""}:${op.source ?? ""}`, s);
    return s;
  };

  const at = (r: Resolved, offset: number, i: number) => {
    if (typeof r === "number") return r;
    const j = i - Math.max(0, Math.floor(offset));
    return j >= 0 ? r[j] : NaN;
  };

  const compileCondition = (cond: Condition) => {
    const L = resolve(cond.left);
    const R = resolve(cond.right);
    const lo = cond.left.kind === "value" ? 0 : (cond.left.offset ?? 0);
    const ro = cond.right.kind === "value" ? 0 : (cond.right.offset ?? 0);
    switch (cond.op) {
      case "crossesAbove":
        return (i: number) => {
          const a = at(L, lo, i), b = at(R, ro, i), pa = at(L, lo, i - 1), pb = at(R, ro, i - 1);
          return a > b && pa <= pb;
        };
      case "crossesBelow":
        return (i: number) => {
          const a = at(L, lo, i), b = at(R, ro, i), pa = at(L, lo, i - 1), pb = at(R, ro, i - 1);
          return a < b && pa >= pb;
        };
      case "above":
        return (i: number) => at(L, lo, i) > at(R, ro, i);
      case "below":
        return (i: number) => at(L, lo, i) < at(R, ro, i);
      case "equals":
        return (i: number) => Math.abs(at(L, lo, i) - at(R, ro, i)) < 1e-9;
      case "rising":
      case "falling": {
        const n = Math.max(1, Math.round(typeof R === "number" ? R : 1));
        const rising = cond.op === "rising";
        return (i: number) => {
          const now = at(L, lo, i);
          const then = at(L, lo, i - n);
          return rising ? now > then : now < then;
        };
      }
      default:
        return () => false;
    }
  };

  const compileGroup = (g: RuleGroup | undefined) => {
    const fns = (g?.conditions ?? []).map(compileCondition);
    if (fns.length === 0) return () => false;
    return g!.logic === "any" ? (i: number) => fns.some((f) => f(i)) : (i: number) => fns.every((f) => f(i));
  };

  const longEntry = compileGroup(vs.longEntry);
  const longExit = compileGroup(vs.longExit);
  const shortEntry = compileGroup(vs.shortEntry);
  const shortExit = compileGroup(vs.shortExit);
  const allowLong = settings.direction !== "short";
  const allowShort = settings.direction !== "long";

  const decide: DecideFn = (i, { position }) => {
    if (position.side === "long") {
      if (allowShort && shortEntry(i)) return { action: "short" };
      if (longExit(i)) return { action: "exit" };
      return null;
    }
    if (position.side === "short") {
      if (allowLong && longEntry(i)) return { action: "long" };
      if (shortExit(i)) return { action: "exit" };
      return null;
    }
    const le = allowLong && longEntry(i);
    const se = allowShort && shortEntry(i);
    if (le && !se) return { action: "long" };
    if (se && !le) return { action: "short" };
    return null;
  };

  return { decide, series };
}

/** Replays a recorded decision stream (from the code sandbox) through the trusted engine. */
export function replayDecide(decisions: Array<[number, Signal]>): DecideFn {
  const map = new Map<number, Signal>();
  for (const [i, s] of decisions) map.set(i, s);
  return (i) => map.get(i) ?? null;
}

// ---------------------------------------------------------------------------
// Code strategies. Only ever executed inside the sandbox runtime.

export interface CodeModule {
  params: Record<string, number>;
  init: ((ctx: unknown) => unknown) | null;
  onBar: (ctx: unknown) => void;
}

export function loadCode(code: string): CodeModule {
  const factory = new Function(
    "ta",
    `"use strict";\n${code}\n;return {
      params: typeof params !== "undefined" && params && typeof params === "object" ? params : {},
      init: typeof init === "function" ? init : null,
      onBar: typeof onBar === "function" ? onBar : null,
    };`,
  );
  const mod = factory(ta) as CodeModule;
  if (!mod.onBar) throw new Error("Your strategy must define a function named onBar(ctx).");
  return mod;
}

type Plain = Float64Array | number | string | boolean | null | undefined | { [k: string]: Plain };

/** Converts number arrays to Float64Array (so they can be truncated cheaply) up to two levels deep. */
function normalise(v: unknown, depth = 0): Plain {
  if (v instanceof Float64Array) return v;
  if (ArrayBuffer.isView(v) || Array.isArray(v)) return Float64Array.from(v as ArrayLike<number>, Number);
  if (v && typeof v === "object" && depth < 2) {
    const out: Record<string, Plain> = {};
    for (const [k, x] of Object.entries(v)) out[k] = normalise(x, depth + 1);
    return out;
  }
  return v as Plain;
}

function truncate(v: Plain, len: number): Plain {
  if (v instanceof Float64Array) return v.subarray(0, len);
  if (v && typeof v === "object") {
    const out: Record<string, Plain> = {};
    for (const k in v) out[k] = truncate((v as Record<string, Plain>)[k], len);
    return out;
  }
  return v;
}

const lastOf = (s: ArrayLike<number> | number, n = 0) => (typeof s === "number" ? s : s[s.length - 1 - n]);

export interface CompiledCode {
  decide: DecideFn;
  params: Record<string, number>;
  logs: string[];
  /** Top-level indicator series returned by init(), for plotting. */
  plots: Record<string, Float64Array>;
}

export function compileCode(bars: Bars, code: string, overrides: Record<string, number> = {}): CompiledCode {
  const mod = loadCode(code);
  Object.assign(mod.params, overrides);
  const params = mod.params;
  const n = bars.c.length;
  const data = {
    time: Float64Array.from(bars.t),
    open: Float64Array.from(bars.o),
    high: Float64Array.from(bars.h),
    low: Float64Array.from(bars.l),
    close: Float64Array.from(bars.c),
    volume: Float64Array.from(bars.v),
  };
  const logs: string[] = [];
  let currentTime = 0;
  const log = (...args: unknown[]) => {
    if (logs.length >= 200) return;
    const stamp = new Date(currentTime * 1000).toISOString().slice(0, 16).replace("T", " ");
    logs.push(`[${stamp}] ${args.map((a) => (typeof a === "string" ? a : JSON.stringify(a))).join(" ")}`);
  };

  let ind: Plain = {};
  if (mod.init) {
    try {
      ind = normalise(mod.init({ data, ta, params, log }) ?? {});
    } catch (e) {
      throw new Error(`Error in init(): ${(e as Error).message}`);
    }
  }

  const plots: Record<string, Float64Array> = {};
  if (ind && typeof ind === "object" && !(ind instanceof Float64Array)) {
    for (const [k, v] of Object.entries(ind)) {
      if (v instanceof Float64Array && v.length === n) plots[k] = v;
      else if (v && typeof v === "object" && !(v instanceof Float64Array)) {
        for (const [k2, v2] of Object.entries(v)) if (v2 instanceof Float64Array && v2.length === n) plots[`${k}.${k2}`] = v2;
      }
    }
  }

  const crossover = (a: ArrayLike<number>, b: ArrayLike<number> | number) =>
    lastOf(a) > lastOf(b) && lastOf(a, 1) <= lastOf(b, 1);
  const crossunder = (a: ArrayLike<number>, b: ArrayLike<number> | number) =>
    lastOf(a) < lastOf(b) && lastOf(a, 1) >= lastOf(b, 1);

  let intent: Signal | null = null;
  const order = (action: Signal["action"]) => (opts?: { size?: number; stopLoss?: number; takeProfit?: number }) => {
    intent = { action };
    if (opts && typeof opts === "object") {
      if (typeof opts.size === "number" && opts.size > 0) intent.size = opts.size;
      if (typeof opts.stopLoss === "number" && Number.isFinite(opts.stopLoss)) intent.stopLoss = opts.stopLoss;
      if (typeof opts.takeProfit === "number" && Number.isFinite(opts.takeProfit)) intent.takeProfit = opts.takeProfit;
    }
  };
  const buy = order("long");
  const sell = order("short");
  const exit = () => {
    intent = { action: "exit" };
  };

  const decide: DecideFn = (i, { position, equity, cash }) => {
    const len = i + 1;
    currentTime = bars.t[i];
    intent = null;
    const ctx = {
      i,
      bar: { time: bars.t[i], open: bars.o[i], high: bars.h[i], low: bars.l[i], close: bars.c[i], volume: bars.v[i] },
      data: truncate(data as unknown as Plain, len),
      ind: truncate(ind, len),
      params,
      position,
      equity,
      cash,
      buy,
      sell,
      exit,
      last: lastOf,
      crossover,
      crossunder,
      log,
      ta,
    };
    try {
      mod.onBar(ctx);
    } catch (e) {
      const when = new Date(bars.t[i] * 1000).toISOString().slice(0, 10);
      throw new Error(`Error in onBar at bar ${i} (${when}): ${(e as Error).message}`);
    }
    return intent;
  };

  return { decide, params: { ...params }, logs, plots };
}
