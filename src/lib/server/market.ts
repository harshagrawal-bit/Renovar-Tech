import "server-only";
import type { Bars, Interval, Source } from "@/engine/types";
import { HttpError } from "./auth";
import { db, json, now } from "./db";

export interface History {
  symbol: string;
  source: Source;
  interval: Interval;
  name: string;
  currency: string;
  exchange: string;
  timezone: string;
  adjusted: boolean;
  bars: Bars;
  fetchedAt: number;
}

export interface SymbolHit {
  symbol: string;
  name: string;
  source: Source;
  type: string;
  exchange: string;
}

const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";
const SECONDS: Record<Interval, number> = { "5m": 300, "15m": 900, "1h": 3600, "4h": 14400, "1d": 86400, "1w": 604800 };
const TTL: Record<Interval, number> = { "5m": 120_000, "15m": 300_000, "1h": 600_000, "4h": 1_200_000, "1d": 3_600_000, "1w": 6 * 3_600_000 };

export const SYMBOL_RE = /^[A-Za-z0-9^=._\-]{1,24}$/;

async function fetchJson(url: string, timeoutMs = 15_000): Promise<unknown> {
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(timeoutMs), cache: "no-store" });
  if (!res.ok) {
    if (res.status === 404) throw new HttpError(404, "Symbol not found at the data provider.");
    if (res.status === 429)
      throw new HttpError(503, `${url.includes("yahoo") ? "Yahoo Finance" : "Binance"} is rate-limiting requests from this server right now. Try again in a few minutes.`);
    throw new HttpError(502, `Data provider error (${res.status}).`);
  }
  return res.json();
}

// ---------------------------------------------------------------------------
// Yahoo Finance (unofficial public chart endpoint)

interface YahooChart {
  chart: {
    result?: Array<{
      meta: {
        symbol: string;
        currency?: string;
        exchangeName?: string;
        fullExchangeName?: string;
        exchangeTimezoneName?: string;
        gmtoffset?: number;
        longName?: string;
        shortName?: string;
        instrumentType?: string;
        currentTradingPeriod?: { regular?: { start: number; end: number } };
      };
      timestamp?: number[];
      indicators: {
        quote: Array<{ open: (number | null)[]; high: (number | null)[]; low: (number | null)[]; close: (number | null)[]; volume: (number | null)[] }>;
        adjclose?: Array<{ adjclose: (number | null)[] }>;
      };
    }>;
    error?: { description?: string } | null;
  };
}

const YAHOO_INTERVAL: Partial<Record<Interval, { interval: string; lookbackDays: number | null }>> = {
  "5m": { interval: "5m", lookbackDays: 59 },
  "15m": { interval: "15m", lookbackDays: 59 },
  "1h": { interval: "60m", lookbackDays: 729 },
  "1d": { interval: "1d", lookbackDays: null },
  "1w": { interval: "1wk", lookbackDays: null },
};

async function yahooHistory(symbol: string, interval: Interval): Promise<History> {
  const cfg = YAHOO_INTERVAL[interval];
  if (!cfg) throw new HttpError(400, `The ${interval} timeframe isn't available for this market. Use 5m, 15m, 1h, 1d or 1w.`);
  const end = Math.floor(now() / 1000);
  const start = cfg.lookbackDays ? end - cfg.lookbackDays * 86400 : 0;
  const url =
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}` +
    `?period1=${start}&period2=${end}&interval=${cfg.interval}&includeAdjustedClose=true&events=div%2Csplits`;
  const data = (await fetchJson(url)) as YahooChart;
  const r = data.chart?.result?.[0];
  if (!r || !r.timestamp?.length) throw new HttpError(404, data.chart?.error?.description ?? `No price history for ${symbol}.`);

  const q = r.indicators.quote[0];
  const adj = r.indicators.adjclose?.[0]?.adjclose;
  const daily = interval === "1d" || interval === "1w";
  const offset = r.meta.gmtoffset ?? 0;
  const bars: Bars = { t: [], o: [], h: [], l: [], c: [], v: [] };
  let adjusted = false;

  for (let i = 0; i < r.timestamp.length; i++) {
    const o = q.open[i], h = q.high[i], l = q.low[i], c = q.close[i];
    if (o == null || h == null || l == null || c == null || !(c > 0) || !(o > 0)) continue;
    // Total-return adjustment: scale the bar by adjclose/close (splits + dividends).
    let k = 1;
    if (daily && adj?.[i] != null && c > 0) {
      k = adj[i]! / c;
      if (Math.abs(k - 1) > 1e-9) adjusted = true;
    }
    // Daily/weekly bars are labelled by the exchange-local calendar date (00:00 UTC of that date).
    const t = daily ? Math.floor((r.timestamp[i] + offset) / 86400) * 86400 : r.timestamp[i];
    if (bars.t.length && t <= bars.t[bars.t.length - 1]) {
      // Yahoo occasionally repeats the live bar; keep the latest values.
      bars.t.pop(); bars.o.pop(); bars.h.pop(); bars.l.pop(); bars.c.pop(); bars.v.pop();
    }
    bars.t.push(t);
    bars.o.push(o * k);
    bars.h.push(Math.max(h, o, c) * k);
    bars.l.push(Math.min(l, o, c) * k);
    bars.c.push(c * k);
    bars.v.push(q.volume[i] ?? 0);
  }

  // Drop the still-forming bar so results never change retroactively.
  const last = bars.t.length - 1;
  if (last >= 0) {
    const reg = r.meta.currentTradingPeriod?.regular;
    const nowS = Math.floor(now() / 1000);
    let incomplete = false;
    if (interval === "1d") {
      if (reg && nowS < reg.end && Math.floor((reg.start + offset) / 86400) * 86400 === bars.t[last]) incomplete = true;
      if (!reg && bars.t[last] + 86400 > nowS + offset) incomplete = true;
    } else if (interval === "1w") {
      incomplete = bars.t[last] + 7 * 86400 > nowS + offset;
    } else {
      incomplete = bars.t[last] + SECONDS[interval] > nowS;
    }
    if (incomplete) for (const key of ["t", "o", "h", "l", "c", "v"] as const) bars[key].pop();
  }

  return {
    symbol: r.meta.symbol ?? symbol,
    source: "yahoo",
    interval,
    name: r.meta.longName ?? r.meta.shortName ?? symbol,
    currency: r.meta.currency ?? "",
    exchange: r.meta.fullExchangeName ?? r.meta.exchangeName ?? "",
    timezone: r.meta.exchangeTimezoneName ?? "UTC",
    adjusted,
    bars,
    fetchedAt: now(),
  };
}

// ---------------------------------------------------------------------------
// Binance public market data (no key). data-api.binance.vision serves market data only.

const BINANCE = "https://data-api.binance.vision/api/v3";
const BINANCE_MAX_BARS: Record<Interval, number> = { "5m": 20000, "15m": 20000, "1h": 20000, "4h": 15000, "1d": 4000, "1w": 1000 };

async function binanceHistory(symbol: string, interval: Interval): Promise<History> {
  const sym = symbol.toUpperCase();
  const step = SECONDS[interval] * 1000;
  const endMs = now();
  let startMs = Math.max(Date.UTC(2017, 6, 1), endMs - BINANCE_MAX_BARS[interval] * step);
  const bars: Bars = { t: [], o: [], h: [], l: [], c: [], v: [] };
  for (let page = 0; page < 25 && startMs < endMs; page++) {
    const rows = (await fetchJson(`${BINANCE}/klines?symbol=${sym}&interval=${interval}&startTime=${startMs}&limit=1000`)) as Array<
      [number, string, string, string, string, string, number]
    >;
    if (!Array.isArray(rows) || !rows.length) break;
    for (const k of rows) {
      if (k[6] > endMs) continue; // close time in the future → still forming
      bars.t.push(Math.floor(k[0] / 1000));
      bars.o.push(+k[1]);
      bars.h.push(+k[2]);
      bars.l.push(+k[3]);
      bars.c.push(+k[4]);
      bars.v.push(+k[5]);
    }
    if (rows.length < 1000) break;
    startMs = rows[rows.length - 1][0] + step;
  }
  if (!bars.t.length) throw new HttpError(404, `No Binance data for ${sym}.`);
  const quote = ["USDT", "USDC", "FDUSD", "BUSD", "BTC", "ETH", "BNB", "EUR", "TRY", "BRL"].find((q) => sym.endsWith(q)) ?? "";
  return {
    symbol: sym,
    source: "binance",
    interval,
    name: `${sym.slice(0, sym.length - quote.length) || sym} / ${quote || "?"}`,
    currency: quote,
    exchange: "Binance",
    timezone: "UTC",
    adjusted: false,
    bars,
    fetchedAt: now(),
  };
}

// ---------------------------------------------------------------------------

export async function getHistory(source: Source, symbol: string, interval: Interval): Promise<History> {
  if (!SYMBOL_RE.test(symbol)) throw new HttpError(400, "Invalid symbol.");
  if (!(interval in SECONDS)) throw new HttpError(400, "Invalid timeframe.");
  if (source !== "yahoo" && source !== "binance") throw new HttpError(400, "Invalid data source.");
  const key = `hist:${source}:${symbol.toUpperCase()}:${interval}`;
  const row = db().prepare("SELECT payload, fetched_at FROM price_cache WHERE key = ?").get(key) as { payload: string; fetched_at: number } | undefined;
  if (row && now() - row.fetched_at < TTL[interval]) return json<History>(row.payload, null as never);

  try {
    const fresh = source === "yahoo" ? await yahooHistory(symbol, interval) : await binanceHistory(symbol, interval);
    db()
      .prepare("INSERT INTO price_cache (key, payload, fetched_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET payload = excluded.payload, fetched_at = excluded.fetched_at")
      .run(key, JSON.stringify(fresh), fresh.fetchedAt);
    return fresh;
  } catch (err) {
    // Serve stale data rather than nothing if the provider hiccups.
    if (row) return json<History>(row.payload, null as never);
    throw err;
  }
}

async function binanceSymbols(): Promise<string[]> {
  const key = "binance:symbols";
  const row = db().prepare("SELECT payload, fetched_at FROM price_cache WHERE key = ?").get(key) as { payload: string; fetched_at: number } | undefined;
  if (row && now() - row.fetched_at < 86_400_000) return json<string[]>(row.payload, []);
  try {
    const list = (await fetchJson(`${BINANCE}/ticker/price`)) as Array<{ symbol: string }>;
    const symbols = list.map((x) => x.symbol).filter((s) => /(USDT|USDC|FDUSD|BTC|ETH)$/.test(s));
    db()
      .prepare("INSERT INTO price_cache (key, payload, fetched_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET payload = excluded.payload, fetched_at = excluded.fetched_at")
      .run(key, JSON.stringify(symbols), now());
    return symbols;
  } catch {
    return row ? json<string[]>(row.payload, []) : [];
  }
}

export async function searchSymbols(q: string): Promise<SymbolHit[]> {
  const query = q.trim().slice(0, 40);
  if (!query) return [];
  const upper = query.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const [yahoo, binance] = await Promise.allSettled([
    fetchJson(`https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(query)}&quotesCount=10&newsCount=0&listsCount=0`, 8000),
    binanceSymbols(),
  ]);
  const hits: SymbolHit[] = [];
  if (binance.status === "fulfilled" && upper.length >= 2) {
    const matches = binance.value
      .filter((s) => s.startsWith(upper))
      .sort((a, b) => Number(b.endsWith("USDT")) - Number(a.endsWith("USDT")) || a.length - b.length)
      .slice(0, 5);
    for (const s of matches) hits.push({ symbol: s, name: `${s} spot`, source: "binance", type: "Crypto", exchange: "Binance" });
  }
  if (yahoo.status === "fulfilled") {
    const quotes = ((yahoo.value as { quotes?: Array<Record<string, string>> }).quotes ?? []).filter((x) => x.symbol && x.quoteType !== "OPTION");
    for (const x of quotes.slice(0, 10)) {
      hits.push({
        symbol: x.symbol,
        name: x.longname ?? x.shortname ?? x.symbol,
        source: "yahoo",
        type: x.typeDisp ?? x.quoteType ?? "",
        exchange: x.exchDisp ?? x.exchange ?? "",
      });
    }
  }
  return hits;
}
