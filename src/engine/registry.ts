import * as ta from "./indicators.ts";
import type { Bars, CalendarField, PriceField } from "./types.ts";

export interface ParamSpec {
  key: string;
  label: string;
  default: number;
  min: number;
  max: number;
  step: number;
}

export interface IndicatorSpec {
  id: string;
  name: string;
  short: string;
  category: "Trend" | "Momentum" | "Volatility" | "Volume" | "Price";
  pane: "overlay" | "oscillator";
  description: string;
  params: ParamSpec[];
  outputs: { key: string; label: string }[];
  /** Whether a price source (close, hl2, …) can be chosen. */
  usesSource: boolean;
  /** Natural value range, used for axis hints and the builder's suggested thresholds. */
  range?: [number, number];
  levels?: number[];
  compute(bars: Bars, p: Record<string, number>, source: Float64Array): Record<string, Float64Array>;
}

const P = (key: string, label: string, def: number, min = 1, max = 500, step = 1): ParamSpec => ({
  key,
  label,
  default: def,
  min,
  max,
  step,
});

const hlcv = (b: Bars) => ({ open: b.o, high: b.h, low: b.l, close: b.c, volume: b.v });

export const INDICATORS: IndicatorSpec[] = [
  {
    id: "sma",
    name: "Simple Moving Average",
    short: "SMA",
    category: "Trend",
    pane: "overlay",
    description: "Average price over the last N bars. Smooth but slow to react.",
    params: [P("period", "Period", 20)],
    outputs: [{ key: "value", label: "SMA" }],
    usesSource: true,
    compute: (_b, p, s) => ({ value: ta.sma(s, p.period) }),
  },
  {
    id: "ema",
    name: "Exponential Moving Average",
    short: "EMA",
    category: "Trend",
    pane: "overlay",
    description: "Moving average that weights recent prices more, so it reacts faster than an SMA.",
    params: [P("period", "Period", 20)],
    outputs: [{ key: "value", label: "EMA" }],
    usesSource: true,
    compute: (_b, p, s) => ({ value: ta.ema(s, p.period) }),
  },
  {
    id: "wma",
    name: "Weighted Moving Average",
    short: "WMA",
    category: "Trend",
    pane: "overlay",
    description: "Linearly weighted average — newest bar has the largest weight.",
    params: [P("period", "Period", 20)],
    outputs: [{ key: "value", label: "WMA" }],
    usesSource: true,
    compute: (_b, p, s) => ({ value: ta.wma(s, p.period) }),
  },
  {
    id: "hma",
    name: "Hull Moving Average",
    short: "HMA",
    category: "Trend",
    pane: "overlay",
    description: "Low-lag moving average built from weighted averages.",
    params: [P("period", "Period", 20, 2)],
    outputs: [{ key: "value", label: "HMA" }],
    usesSource: true,
    compute: (_b, p, s) => ({ value: ta.hma(s, p.period) }),
  },
  {
    id: "vwap",
    name: "Rolling VWAP",
    short: "VWAP",
    category: "Volume",
    pane: "overlay",
    description: "Volume-weighted average typical price over the last N bars.",
    params: [P("period", "Period", 20)],
    outputs: [{ key: "value", label: "VWAP" }],
    usesSource: false,
    compute: (b, p) => ({ value: ta.vwap(hlcv(b), p.period) }),
  },
  {
    id: "bbands",
    name: "Bollinger Bands",
    short: "BB",
    category: "Volatility",
    pane: "overlay",
    description: "SMA with bands N standard deviations above and below.",
    params: [P("period", "Period", 20, 2), P("mult", "Std dev", 2, 0.5, 5, 0.1)],
    outputs: [
      { key: "upper", label: "Upper band" },
      { key: "middle", label: "Middle band" },
      { key: "lower", label: "Lower band" },
      { key: "percentB", label: "%B" },
      { key: "bandwidth", label: "Bandwidth" },
    ],
    usesSource: true,
    compute: (_b, p, s) => ta.bbands(s, p.period, p.mult),
  },
  {
    id: "keltner",
    name: "Keltner Channel",
    short: "KC",
    category: "Volatility",
    pane: "overlay",
    description: "EMA with bands set at a multiple of ATR.",
    params: [P("period", "Period", 20), P("mult", "ATR mult", 2, 0.5, 5, 0.1), P("atrPeriod", "ATR period", 10)],
    outputs: [
      { key: "upper", label: "Upper" },
      { key: "middle", label: "Middle" },
      { key: "lower", label: "Lower" },
    ],
    usesSource: false,
    compute: (b, p) => ta.keltner(hlcv(b), p.period, p.mult, p.atrPeriod),
  },
  {
    id: "donchian",
    name: "Donchian Channel",
    short: "DC",
    category: "Volatility",
    pane: "overlay",
    description: "Highest high and lowest low of the last N bars. Use offset 1 for breakouts.",
    params: [P("period", "Period", 20)],
    outputs: [
      { key: "upper", label: "Upper" },
      { key: "middle", label: "Middle" },
      { key: "lower", label: "Lower" },
    ],
    usesSource: false,
    compute: (b, p) => ta.donchian(hlcv(b), p.period),
  },
  {
    id: "supertrend",
    name: "Supertrend",
    short: "ST",
    category: "Trend",
    pane: "overlay",
    description: "ATR-based trailing line; direction is 1 in an uptrend and -1 in a downtrend.",
    params: [P("period", "ATR period", 10), P("mult", "Multiplier", 3, 0.5, 10, 0.1)],
    outputs: [
      { key: "value", label: "Line" },
      { key: "direction", label: "Direction" },
    ],
    usesSource: false,
    compute: (b, p) => ta.supertrend(hlcv(b), p.period, p.mult),
  },
  {
    id: "psar",
    name: "Parabolic SAR",
    short: "PSAR",
    category: "Trend",
    pane: "overlay",
    description: "Wilder's stop-and-reverse trailing stop.",
    params: [P("step", "Step", 0.02, 0.001, 0.2, 0.001), P("max", "Max", 0.2, 0.01, 1, 0.01)],
    outputs: [{ key: "value", label: "SAR" }],
    usesSource: false,
    compute: (b, p) => ({ value: ta.psar(hlcv(b), p.step, p.max) }),
  },
  {
    id: "highest",
    name: "Highest value",
    short: "Highest",
    category: "Price",
    pane: "overlay",
    description: "Highest value of the source over the last N bars (includes the current bar).",
    params: [P("period", "Period", 20)],
    outputs: [{ key: "value", label: "Highest" }],
    usesSource: true,
    compute: (_b, p, s) => ({ value: ta.highest(s, p.period) }),
  },
  {
    id: "lowest",
    name: "Lowest value",
    short: "Lowest",
    category: "Price",
    pane: "overlay",
    description: "Lowest value of the source over the last N bars (includes the current bar).",
    params: [P("period", "Period", 20)],
    outputs: [{ key: "value", label: "Lowest" }],
    usesSource: true,
    compute: (_b, p, s) => ({ value: ta.lowest(s, p.period) }),
  },
  {
    id: "rsi",
    name: "Relative Strength Index",
    short: "RSI",
    category: "Momentum",
    pane: "oscillator",
    description: "Wilder's momentum oscillator, 0–100. Classic levels 30 / 70.",
    params: [P("period", "Period", 14, 2)],
    outputs: [{ key: "value", label: "RSI" }],
    usesSource: true,
    range: [0, 100],
    levels: [30, 70],
    compute: (_b, p, s) => ({ value: ta.rsi(s, p.period) }),
  },
  {
    id: "stoch",
    name: "Stochastic",
    short: "Stoch",
    category: "Momentum",
    pane: "oscillator",
    description: "Where the close sits inside the recent high–low range, 0–100.",
    params: [P("kPeriod", "%K period", 14), P("kSmooth", "%K smoothing", 3), P("dPeriod", "%D period", 3)],
    outputs: [
      { key: "k", label: "%K" },
      { key: "d", label: "%D" },
    ],
    usesSource: false,
    range: [0, 100],
    levels: [20, 80],
    compute: (b, p) => ta.stoch(hlcv(b), p.kPeriod, p.kSmooth, p.dPeriod),
  },
  {
    id: "macd",
    name: "MACD",
    short: "MACD",
    category: "Momentum",
    pane: "oscillator",
    description: "Difference of two EMAs, its signal line and histogram.",
    params: [P("fast", "Fast", 12), P("slow", "Slow", 26), P("signal", "Signal", 9)],
    outputs: [
      { key: "macd", label: "MACD line" },
      { key: "signal", label: "Signal line" },
      { key: "hist", label: "Histogram" },
    ],
    usesSource: true,
    levels: [0],
    compute: (_b, p, s) => ta.macd(s, p.fast, p.slow, p.signal),
  },
  {
    id: "adx",
    name: "ADX / DMI",
    short: "ADX",
    category: "Trend",
    pane: "oscillator",
    description: "Trend strength (ADX) and direction (+DI / −DI). ADX above 25 = trending.",
    params: [P("period", "Period", 14, 2)],
    outputs: [
      { key: "adx", label: "ADX" },
      { key: "plusDI", label: "+DI" },
      { key: "minusDI", label: "−DI" },
    ],
    usesSource: false,
    range: [0, 100],
    levels: [25],
    compute: (b, p) => ta.adx(hlcv(b), p.period),
  },
  {
    id: "cci",
    name: "Commodity Channel Index",
    short: "CCI",
    category: "Momentum",
    pane: "oscillator",
    description: "Deviation of typical price from its average. ±100 are common levels.",
    params: [P("period", "Period", 20, 2)],
    outputs: [{ key: "value", label: "CCI" }],
    usesSource: false,
    levels: [-100, 100],
    compute: (b, p) => ({ value: ta.cci(hlcv(b), p.period) }),
  },
  {
    id: "willr",
    name: "Williams %R",
    short: "%R",
    category: "Momentum",
    pane: "oscillator",
    description: "Inverted stochastic, −100 to 0. Below −80 oversold, above −20 overbought.",
    params: [P("period", "Period", 14, 2)],
    outputs: [{ key: "value", label: "%R" }],
    usesSource: false,
    range: [-100, 0],
    levels: [-80, -20],
    compute: (b, p) => ({ value: ta.willr(hlcv(b), p.period) }),
  },
  {
    id: "mfi",
    name: "Money Flow Index",
    short: "MFI",
    category: "Volume",
    pane: "oscillator",
    description: "Volume-weighted RSI, 0–100.",
    params: [P("period", "Period", 14, 2)],
    outputs: [{ key: "value", label: "MFI" }],
    usesSource: false,
    range: [0, 100],
    levels: [20, 80],
    compute: (b, p) => ({ value: ta.mfi(hlcv(b), p.period) }),
  },
  {
    id: "roc",
    name: "Rate of Change",
    short: "ROC",
    category: "Momentum",
    pane: "oscillator",
    description: "Percent change versus N bars ago.",
    params: [P("period", "Period", 10)],
    outputs: [{ key: "value", label: "ROC %" }],
    usesSource: true,
    levels: [0],
    compute: (_b, p, s) => ({ value: ta.roc(s, p.period) }),
  },
  {
    id: "atr",
    name: "Average True Range",
    short: "ATR",
    category: "Volatility",
    pane: "oscillator",
    description: "Wilder's average of the true range — how much the market moves per bar.",
    params: [P("period", "Period", 14)],
    outputs: [{ key: "value", label: "ATR" }],
    usesSource: false,
    compute: (b, p) => ({ value: ta.atr(hlcv(b), p.period) }),
  },
  {
    id: "obv",
    name: "On-Balance Volume",
    short: "OBV",
    category: "Volume",
    pane: "oscillator",
    description: "Running total of volume signed by the close-to-close direction.",
    params: [],
    outputs: [{ key: "value", label: "OBV" }],
    usesSource: false,
    compute: (b) => ({ value: ta.obv(hlcv(b)) }),
  },
  {
    id: "stdev",
    name: "Standard Deviation",
    short: "StdDev",
    category: "Volatility",
    pane: "oscillator",
    description: "Rolling population standard deviation of the source.",
    params: [P("period", "Period", 20, 2)],
    outputs: [{ key: "value", label: "StdDev" }],
    usesSource: true,
    compute: (_b, p, s) => ({ value: ta.stdev(s, p.period) }),
  },
  {
    id: "zscore",
    name: "Z-Score",
    short: "Z",
    category: "Momentum",
    pane: "oscillator",
    description: "How many standard deviations the source is from its rolling mean.",
    params: [P("period", "Period", 20, 2)],
    outputs: [{ key: "value", label: "Z-score" }],
    usesSource: true,
    levels: [-2, 2],
    compute: (_b, p, s) => ({ value: ta.zscore(s, p.period) }),
  },
];

export const INDICATOR_MAP: Record<string, IndicatorSpec> = Object.fromEntries(INDICATORS.map((i) => [i.id, i]));

export const PRICE_FIELDS: { key: PriceField; label: string }[] = [
  { key: "close", label: "Close" },
  { key: "open", label: "Open" },
  { key: "high", label: "High" },
  { key: "low", label: "Low" },
  { key: "hl2", label: "HL/2" },
  { key: "hlc3", label: "HLC/3" },
  { key: "ohlc4", label: "OHLC/4" },
  { key: "volume", label: "Volume" },
];

export const CALENDAR_FIELDS: { key: CalendarField; label: string; short: string; hint: string; min: number; max: number }[] = [
  { key: "dayOfWeek", label: "Day of week", short: "Weekday", hint: "1 = Monday … 7 = Sunday.", min: 1, max: 7 },
  { key: "dayOfMonth", label: "Day of month", short: "Day of month", hint: "Calendar day, 1–31.", min: 1, max: 31 },
  { key: "month", label: "Month", short: "Month", hint: "1 = January … 12 = December.", min: 1, max: 12 },
  { key: "tradingDayOfMonth", label: "Trading day of month", short: "Trading day #", hint: "1 on the month's first session, 2 on the second, …", min: 1, max: 23 },
  { key: "weekdaysLeftInMonth", label: "Weekdays left in month", short: "Weekdays left", hint: "0 on the last weekday of the month. Exchange holidays are not known, so it counts Mon–Fri.", min: 0, max: 22 },
  { key: "hour", label: "Hour of day (UTC)", short: "Hour (UTC)", hint: "0–23, for intraday bars.", min: 0, max: 23 },
];

/**
 * Calendar series derived from bar timestamps. `tradingDayOfMonth` counts sessions seen so far this month
 * (causal); `weekdaysLeftInMonth` counts Mon–Fri dates after this bar's date, ignoring exchange holidays.
 */
export function calendarSeries(b: Bars, field: CalendarField): Float64Array {
  const n = b.t.length;
  const out = new Float64Array(n);
  let monthKey = -1, dayKey = -1, session = 0;
  for (let i = 0; i < n; i++) {
    const d = new Date(b.t[i] * 1000);
    const y = d.getUTCFullYear(), m = d.getUTCMonth(), day = d.getUTCDate();
    switch (field) {
      case "dayOfWeek":
        out[i] = d.getUTCDay() || 7;
        break;
      case "dayOfMonth":
        out[i] = day;
        break;
      case "month":
        out[i] = m + 1;
        break;
      case "hour":
        out[i] = d.getUTCHours();
        break;
      case "tradingDayOfMonth": {
        const mk = y * 12 + m, dk = Math.floor(b.t[i] / 86400);
        if (mk !== monthKey) {
          monthKey = mk;
          session = 0;
        }
        if (dk !== dayKey) {
          dayKey = dk;
          session++;
        }
        out[i] = session;
        break;
      }
      case "weekdaysLeftInMonth": {
        const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
        let left = 0;
        for (let x = day + 1; x <= last; x++) {
          const wd = new Date(Date.UTC(y, m, x)).getUTCDay();
          if (wd !== 0 && wd !== 6) left++;
        }
        out[i] = left;
        break;
      }
    }
  }
  return out;
}

export function priceSeries(b: Bars, field: PriceField): Float64Array {
  const n = b.c.length;
  const out = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    switch (field) {
      case "open":
        out[i] = b.o[i];
        break;
      case "high":
        out[i] = b.h[i];
        break;
      case "low":
        out[i] = b.l[i];
        break;
      case "volume":
        out[i] = b.v[i];
        break;
      case "hl2":
        out[i] = (b.h[i] + b.l[i]) / 2;
        break;
      case "hlc3":
        out[i] = (b.h[i] + b.l[i] + b.c[i]) / 3;
        break;
      case "ohlc4":
        out[i] = (b.o[i] + b.h[i] + b.l[i] + b.c[i]) / 4;
        break;
      default:
        out[i] = b.c[i];
    }
  }
  return out;
}

export function defaultParams(id: string): Record<string, number> {
  const spec = INDICATOR_MAP[id];
  return spec ? Object.fromEntries(spec.params.map((p) => [p.key, p.default])) : {};
}

/** Compute one indicator output with defaults filled in. Results are memoised per Bars object. */
export function computeIndicator(
  bars: Bars,
  id: string,
  params: Record<string, number>,
  output?: string,
  source: PriceField = "close",
  cache?: Map<string, Record<string, Float64Array>>,
): Float64Array {
  const spec = INDICATOR_MAP[id];
  if (!spec) throw new Error(`Unknown indicator "${id}"`);
  const p = { ...defaultParams(id), ...params };
  const src = spec.usesSource ? source : "close";
  const key = `${id}|${src}|${spec.params.map((s) => p[s.key]).join(",")}`;
  let res = cache?.get(key);
  if (!res) {
    res = spec.compute(bars, p, priceSeries(bars, src));
    cache?.set(key, res);
  }
  const out = output && res[output] ? output : spec.outputs[0].key;
  return res[out];
}

export function describeIndicator(id: string, params: Record<string, number>, output?: string, source?: PriceField): string {
  const spec = INDICATOR_MAP[id];
  if (!spec) return id;
  const p = { ...defaultParams(id), ...params };
  const args = spec.params.map((s) => p[s.key]);
  if (spec.usesSource && source && source !== "close") args.unshift(source as unknown as number);
  const outLabel = output && output !== spec.outputs[0].key ? `.${spec.outputs.find((o) => o.key === output)?.label ?? output}` : "";
  return `${spec.short}(${args.join(", ")})${outLabel}`;
}
