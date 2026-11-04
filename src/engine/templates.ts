import type { BacktestSettings, Comparator, Condition, MarketRef, Operand, PriceField, RuleGroup, VisualStrategy } from "./types.ts";

export interface StrategyTemplate {
  id: string;
  name: string;
  category: "Trend" | "Mean reversion" | "Breakout" | "Momentum";
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  description: string;
  kind: "visual" | "code";
  visual?: VisualStrategy;
  code?: string;
  market: MarketRef;
  settings?: Partial<BacktestSettings>;
}

let seq = 0;
export const ind = (id: string, params: Record<string, number>, output?: string, offset?: number): Operand => ({
  kind: "indicator",
  id,
  params,
  ...(output ? { output } : {}),
  ...(offset ? { offset } : {}),
});
export const price = (field: PriceField = "close", offset?: number): Operand => ({ kind: "price", field, ...(offset ? { offset } : {}) });
export const val = (value: number): Operand => ({ kind: "value", value });
export const cond = (left: Operand, op: Comparator, right: Operand): Condition => ({ id: `c${++seq}`, left, op, right });
export const all = (...conditions: Condition[]): RuleGroup => ({ logic: "all", conditions });
export const any = (...conditions: Condition[]): RuleGroup => ({ logic: "any", conditions });
export const none = (): RuleGroup => ({ logic: "all", conditions: [] });

export function emptyVisual(): VisualStrategy {
  return { longEntry: none(), longExit: none(), shortEntry: none(), shortExit: none(), risk: {} };
}

const CODE_EMA_ATR = `// EMA crossover with ATR-based stop and a 2R target.
const params = { fast: 20, slow: 50, atrLen: 14, stopAtr: 2, rr: 2 };

function init({ data, ta, params }) {
  return {
    fast: ta.ema(data.close, params.fast),
    slow: ta.ema(data.close, params.slow),
    atr: ta.atr(data, params.atrLen),
  };
}

function onBar({ bar, ind, position, buy, exit, crossover, crossunder, last }) {
  const atr = last(ind.atr);
  if (Number.isNaN(atr)) return; // still warming up

  if (position.side === "flat" && crossover(ind.fast, ind.slow)) {
    const stop = bar.close - params.stopAtr * atr;
    const target = bar.close + params.rr * (bar.close - stop);
    buy({ stopLoss: stop, takeProfit: target });
  } else if (position.side === "long" && crossunder(ind.fast, ind.slow)) {
    exit();
  }
}
`;

const CODE_VOL_BREAKOUT = `// Volatility breakout: buy when the close jumps more than k × ATR above the previous close,
// risking a fixed % of equity per trade (position size derived from the stop distance).
const params = { atrLen: 20, k: 1.0, stopAtr: 1.5, riskPct: 1, maxHold: 15, trendLen: 100 };

function init({ data, ta, params }) {
  return {
    atr: ta.atr(data, params.atrLen),
    trend: ta.sma(data.close, params.trendLen),
  };
}

function onBar({ bar, data, ind, position, buy, exit, last, log }) {
  const atr = last(ind.atr, 1); // yesterday's ATR, so today's move doesn't inflate it
  const trend = last(ind.trend);
  if (Number.isNaN(atr) || Number.isNaN(trend)) return;

  if (position.side === "flat") {
    const prevClose = last(data.close, 1);
    if (bar.close > prevClose + params.k * atr && bar.close > trend) {
      const stopDist = params.stopAtr * atr;
      // risk = riskPct% of equity  =>  units = risk / stopDist  =>  fraction = units * price / equity
      const size = Math.min(1, (params.riskPct / 100) * bar.close / stopDist);
      log("breakout", bar.close.toFixed(2), "size", (size * 100).toFixed(1) + "%");
      buy({ size, stopLoss: bar.close - stopDist });
    }
  } else if (position.barsHeld >= params.maxHold) {
    exit(); // time stop
  }
}
`;

const CODE_DUAL_RSI = `// RSI pullbacks inside an up-trend, with a slower RSI as regime filter.
const params = { fastRsi: 3, slowRsi: 28, entry: 15, exit: 70, regime: 50, trendLen: 200 };

function init({ data, ta, params }) {
  return {
    fast: ta.rsi(data.close, params.fastRsi),
    slow: ta.rsi(data.close, params.slowRsi),
    trend: ta.sma(data.close, params.trendLen),
  };
}

function onBar({ bar, ind, position, buy, exit, last }) {
  const fast = last(ind.fast), slow = last(ind.slow), trend = last(ind.trend);
  if ([fast, slow, trend].some(Number.isNaN)) return;

  const upRegime = bar.close > trend && slow > params.regime;
  if (position.side === "flat" && upRegime && fast < params.entry) buy();
  if (position.side === "long" && (fast > params.exit || bar.close < trend)) exit();
}
`;

export const TEMPLATES: StrategyTemplate[] = [
  {
    id: "sma-crossover",
    name: "Golden Cross 50/200",
    category: "Trend",
    difficulty: "Beginner",
    description: "Go long when the 50-day SMA crosses above the 200-day SMA, exit on the death cross.",
    kind: "visual",
    market: { symbol: "SPY", source: "yahoo", interval: "1d" },
    visual: {
      longEntry: all(cond(ind("sma", { period: 50 }), "crossesAbove", ind("sma", { period: 200 }))),
      longExit: all(cond(ind("sma", { period: 50 }), "crossesBelow", ind("sma", { period: 200 }))),
      shortEntry: none(),
      shortExit: none(),
      risk: {},
    },
  },
  {
    id: "ema-crossover",
    name: "EMA 12/26 Trend",
    category: "Trend",
    difficulty: "Beginner",
    description: "Faster EMA crossover with a 2×ATR trailing stop to lock in trends.",
    kind: "visual",
    market: { symbol: "QQQ", source: "yahoo", interval: "1d" },
    visual: {
      longEntry: all(cond(ind("ema", { period: 12 }), "crossesAbove", ind("ema", { period: 26 }))),
      longExit: all(cond(ind("ema", { period: 12 }), "crossesBelow", ind("ema", { period: 26 }))),
      shortEntry: none(),
      shortExit: none(),
      risk: { trailingStop: { type: "atr", value: 2, atrPeriod: 14 } },
    },
  },
  {
    id: "rsi-reversion",
    name: "RSI Mean Reversion",
    category: "Mean reversion",
    difficulty: "Beginner",
    description: "Buy oversold dips (RSI 14 < 30) only while price is above the 200 SMA; exit when RSI recovers above 55.",
    kind: "visual",
    market: { symbol: "SPY", source: "yahoo", interval: "1d" },
    visual: {
      longEntry: all(
        cond(ind("rsi", { period: 14 }), "below", val(30)),
        cond(price("close"), "above", ind("sma", { period: 200 })),
      ),
      longExit: all(cond(ind("rsi", { period: 14 }), "above", val(55))),
      shortEntry: none(),
      shortExit: none(),
      risk: {},
    },
  },
  {
    id: "rsi2-pullback",
    name: "RSI(2) Pullback",
    category: "Mean reversion",
    difficulty: "Intermediate",
    description: "Connors-style short-term pullback: in an up-trend buy when RSI(2) < 10, sell when the close is back above the 5 SMA.",
    kind: "visual",
    market: { symbol: "SPY", source: "yahoo", interval: "1d" },
    visual: {
      longEntry: all(
        cond(price("close"), "above", ind("sma", { period: 200 })),
        cond(ind("rsi", { period: 2 }), "below", val(10)),
      ),
      longExit: all(cond(price("close"), "above", ind("sma", { period: 5 }))),
      shortEntry: none(),
      shortExit: none(),
      risk: {},
    },
  },
  {
    id: "bollinger-reversion",
    name: "Bollinger Band Reversion",
    category: "Mean reversion",
    difficulty: "Beginner",
    description: "Buy when the close drops below the lower band, take profit when it returns to the middle band.",
    kind: "visual",
    market: { symbol: "^NSEI", source: "yahoo", interval: "1d" },
    visual: {
      longEntry: all(cond(price("close"), "crossesBelow", ind("bbands", { period: 20, mult: 2 }, "lower"))),
      longExit: all(cond(price("close"), "above", ind("bbands", { period: 20, mult: 2 }, "middle"))),
      shortEntry: none(),
      shortExit: none(),
      risk: { stopLoss: { type: "percent", value: 8 } },
    },
  },
  {
    id: "donchian-breakout",
    name: "Donchian / Turtle Breakout",
    category: "Breakout",
    difficulty: "Intermediate",
    description: "Buy a close above the prior 20-bar high, exit below the prior 10-bar low, 2×ATR protective stop.",
    kind: "visual",
    market: { symbol: "BTCUSDT", source: "binance", interval: "1d" },
    visual: {
      longEntry: all(cond(price("close"), "crossesAbove", ind("donchian", { period: 20 }, "upper", 1))),
      longExit: all(cond(price("close"), "crossesBelow", ind("donchian", { period: 10 }, "lower", 1))),
      shortEntry: none(),
      shortExit: none(),
      risk: { stopLoss: { type: "atr", value: 2, atrPeriod: 20 } },
    },
  },
  {
    id: "macd-momentum",
    name: "MACD Momentum",
    category: "Momentum",
    difficulty: "Beginner",
    description: "MACD line crosses above its signal line while above zero; exit on the bearish cross.",
    kind: "visual",
    market: { symbol: "AAPL", source: "yahoo", interval: "1d" },
    visual: {
      longEntry: all(
        cond(ind("macd", { fast: 12, slow: 26, signal: 9 }, "macd"), "crossesAbove", ind("macd", { fast: 12, slow: 26, signal: 9 }, "signal")),
        cond(ind("macd", { fast: 12, slow: 26, signal: 9 }, "macd"), "above", val(0)),
      ),
      longExit: all(
        cond(ind("macd", { fast: 12, slow: 26, signal: 9 }, "macd"), "crossesBelow", ind("macd", { fast: 12, slow: 26, signal: 9 }, "signal")),
      ),
      shortEntry: none(),
      shortExit: none(),
      risk: {},
    },
  },
  {
    id: "supertrend-trend",
    name: "Supertrend Rider",
    category: "Trend",
    difficulty: "Intermediate",
    description: "Always in the market: long when Supertrend flips up, short when it flips down.",
    kind: "visual",
    market: { symbol: "BTCUSDT", source: "binance", interval: "1d" },
    settings: { direction: "both" },
    visual: {
      longEntry: all(cond(ind("supertrend", { period: 10, mult: 3 }, "direction"), "crossesAbove", val(0))),
      longExit: all(cond(ind("supertrend", { period: 10, mult: 3 }, "direction"), "crossesBelow", val(0))),
      shortEntry: all(cond(ind("supertrend", { period: 10, mult: 3 }, "direction"), "crossesBelow", val(0))),
      shortExit: all(cond(ind("supertrend", { period: 10, mult: 3 }, "direction"), "crossesAbove", val(0))),
      risk: {},
    },
  },
  {
    id: "adx-trend",
    name: "ADX Trend Strength",
    category: "Trend",
    difficulty: "Intermediate",
    description: "Trade only strong trends: ADX above 25 with +DI above −DI; exit when −DI takes over.",
    kind: "visual",
    market: { symbol: "RELIANCE.NS", source: "yahoo", interval: "1d" },
    visual: {
      longEntry: all(
        cond(ind("adx", { period: 14 }, "adx"), "above", val(25)),
        cond(ind("adx", { period: 14 }, "plusDI"), "above", ind("adx", { period: 14 }, "minusDI")),
      ),
      longExit: all(cond(ind("adx", { period: 14 }, "plusDI"), "below", ind("adx", { period: 14 }, "minusDI"))),
      shortEntry: none(),
      shortExit: none(),
      risk: {},
    },
  },
  {
    id: "stoch-oversold",
    name: "Stochastic Oversold Turn",
    category: "Mean reversion",
    difficulty: "Beginner",
    description: "%K crosses above %D while below 20; exit when %K rises above 80.",
    kind: "visual",
    market: { symbol: "EURUSD=X", source: "yahoo", interval: "1d" },
    visual: {
      longEntry: all(
        cond(ind("stoch", { kPeriod: 14, kSmooth: 3, dPeriod: 3 }, "k"), "crossesAbove", ind("stoch", { kPeriod: 14, kSmooth: 3, dPeriod: 3 }, "d")),
        cond(ind("stoch", { kPeriod: 14, kSmooth: 3, dPeriod: 3 }, "k"), "below", val(20)),
      ),
      longExit: all(cond(ind("stoch", { kPeriod: 14, kSmooth: 3, dPeriod: 3 }, "k"), "above", val(80))),
      shortEntry: none(),
      shortExit: none(),
      risk: { stopLoss: { type: "atr", value: 2, atrPeriod: 14 } },
    },
  },
  {
    id: "code-ema-atr",
    name: "EMA Cross + ATR Stops (code)",
    category: "Trend",
    difficulty: "Intermediate",
    description: "JavaScript template: EMA crossover entries with a 2×ATR stop and a 2R take-profit per order.",
    kind: "code",
    market: { symbol: "QQQ", source: "yahoo", interval: "1d" },
    code: CODE_EMA_ATR,
  },
  {
    id: "code-volatility-breakout",
    name: "Volatility Breakout (code)",
    category: "Breakout",
    difficulty: "Advanced",
    description: "JavaScript template: range-expansion breakout with risk-based position sizing and a time stop.",
    kind: "code",
    market: { symbol: "BTCUSDT", source: "binance", interval: "1d" },
    code: CODE_VOL_BREAKOUT,
  },
  {
    id: "code-dual-rsi",
    name: "Dual RSI Regime (code)",
    category: "Mean reversion",
    difficulty: "Intermediate",
    description: "JavaScript template: short-term RSI pullbacks filtered by a slow RSI and the 200 SMA.",
    kind: "code",
    market: { symbol: "^NSEI", source: "yahoo", interval: "1d" },
    code: CODE_DUAL_RSI,
  },
];

export const TEMPLATE_MAP: Record<string, StrategyTemplate> = Object.fromEntries(TEMPLATES.map((t) => [t.id, t]));

export const BLANK_CODE = `// Describe your idea in code. See the API reference in the side panel.
const params = { fast: 10, slow: 30 };

function init({ data, ta, params }) {
  return {
    fast: ta.sma(data.close, params.fast),
    slow: ta.sma(data.close, params.slow),
  };
}

function onBar({ ind, position, buy, exit, crossover, crossunder }) {
  if (position.side === "flat" && crossover(ind.fast, ind.slow)) buy();
  if (position.side === "long" && crossunder(ind.fast, ind.slow)) exit();
}
`;
