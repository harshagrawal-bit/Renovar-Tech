import "server-only";
import { runBacktest } from "@/engine/backtest";
import { computeMetrics } from "@/engine/metrics";
import { compileCode, compileVisual } from "@/engine/strategy";
import { DEFAULT_SETTINGS, type BacktestSettings } from "@/engine/types";
import { LIBRARY, type LibraryEntry, type LibraryMarket } from "@/lib/library";
import { getHistory } from "./market";

export type LibraryStats =
  | {
      ok: true;
      cagr: number;
      volatility: number;
      sharpe: number;
      maxDrawdown: number;
      totalReturn: number;
      exposure: number;
      trades: number;
      bench: { cagr: number; volatility: number; sharpe: number; maxDrawdown: number };
      startTime: number;
      endTime: number;
      sparkline: number[];
      market: string;
      /** Set when the default market's data was unavailable and a listed fallback market was used. */
      fallbackFrom?: string;
    }
  | { ok: false; error: string; market: string };

const OK_TTL = 6 * 3_600_000;
const FAIL_TTL = 10 * 60_000;
const cache = new Map<string, { at: number; value: LibraryStats }>();
const inflight = new Map<string, Promise<LibraryStats>>();

async function compute(e: LibraryEntry): Promise<LibraryStats> {
  const first = await computeOn(e, e.markets[0]);
  if (first.ok) return first;
  // Free providers sometimes rate-limit; if the entry lists a market on the other provider, show that instead.
  const alt = e.markets.find((m) => m.source !== e.markets[0].source);
  if (!alt) return first;
  const second = await computeOn(e, alt);
  return second.ok ? { ...second, fallbackFrom: e.markets[0].label } : first;
}

async function computeOn(e: LibraryEntry, m: LibraryMarket): Promise<LibraryStats> {
  try {
    const hist = await getHistory(m.source, m.symbol, m.interval);
    const settings: BacktestSettings = { ...DEFAULT_SETTINGS, ...e.settings, startTime: undefined, endTime: undefined };
    // Library code is part of this codebase (never user input), so it may run outside the browser sandbox.
    const decide = e.doc.kind === "visual" ? compileVisual(hist.bars, e.doc.visual!, settings).decide : compileCode(hist.bars, e.doc.code!).decide;
    const run = runBacktest({ bars: hist.bars, settings, decide, risk: e.doc.kind === "visual" ? e.doc.visual!.risk : {} });
    const x = computeMetrics(run, settings.riskFreeRate, settings.initialCapital);
    const eq = run.equity;
    const step = Math.max(1, Math.floor(eq.length / 120));
    return {
      ok: true,
      cagr: x.cagr,
      volatility: x.volatility,
      sharpe: x.sharpe,
      maxDrawdown: x.maxDrawdown,
      totalReturn: x.totalReturn,
      exposure: x.exposure,
      trades: x.trades,
      bench: { cagr: x.bench.cagr, volatility: x.bench.volatility, sharpe: x.bench.sharpe, maxDrawdown: x.bench.maxDrawdown },
      startTime: eq[0]?.t ?? 0,
      endTime: eq[eq.length - 1]?.t ?? 0,
      sparkline: eq.filter((_, i) => i % step === 0 || i === eq.length - 1).map((p) => +(p.equity / settings.initialCapital).toFixed(4)),
      market: m.label,
    };
  } catch (err) {
    return { ok: false, error: (err as Error).message, market: m.label };
  }
}

function statsFor(e: LibraryEntry): Promise<LibraryStats> {
  const hit = cache.get(e.id);
  if (hit && Date.now() - hit.at < (hit.value.ok && !hit.value.fallbackFrom ? OK_TTL : FAIL_TTL)) return Promise.resolve(hit.value);
  let p = inflight.get(e.id);
  if (!p) {
    p = compute(e).then((value) => {
      cache.set(e.id, { at: Date.now(), value });
      inflight.delete(e.id);
      return value;
    });
    inflight.set(e.id, p);
  }
  return p;
}

/** Statistics for every Library entry on its default market, over the full available history. */
export async function libraryStats(): Promise<Record<string, LibraryStats>> {
  // Entries sharing a market reuse the cached history, so warm each market once before fanning out.
  const firstPerMarket = new Map<string, LibraryEntry>();
  for (const e of LIBRARY) {
    const k = `${e.markets[0].source}:${e.markets[0].symbol}:${e.markets[0].interval}`;
    if (!firstPerMarket.has(k)) firstPerMarket.set(k, e);
  }
  await Promise.all([...firstPerMarket.values()].map(statsFor));
  const out = await Promise.all(LIBRARY.map(async (e) => [e.id, await statsFor(e)] as const));
  return Object.fromEntries(out);
}
