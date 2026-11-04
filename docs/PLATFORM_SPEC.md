# Platform Spec

Single source of truth for the contracts shared by the engine, the UI and the Academy content.
Brand name lives in `src/lib/brand.ts` — content should say "the Strategy Lab", "the Academy",
"the Community", never a brand name.

## Product surface

| Area | Route | What it does |
| --- | --- | --- |
| Academy | `/learn`, `/learn/<course>/<lesson>` | Courses → lessons (Markdown + KaTeX), quizzes, "Open in Lab" cards |
| Roadmap | `/roadmap` | Onboarding questionnaire → personalised path (Learn → Build → Validate → Publish) with auto-checked milestones |
| Research Library | `/library`, `/library/<id>` | Documented strategies from papers & practitioner books: idea, rationale, rules, caveats, sources, evidence level; screener with live engine stats; full live report per market; "Open in Lab" (`/lab?library=<id>`) |
| Strategy Lab | `/lab`, `/lab/<id>` | Pick market, build strategy (Visual builder / JavaScript code / AI assistant), run backtest, read report |
| Report | inside Lab + `/community/<id>` | Tabs: **Overview, Returns, Trades, Risk, Robustness, Verdict** |
| Community | `/community` | Public bots gallery; open, re-run live, clone ("fork") into your Lab, like |
| Dashboard | `/dashboard` | Your strategies, recent results, learning progress |

## Market data (free, no API keys)

- **Yahoo Finance** (`source: "yahoo"`): stocks, ETFs, indices, forex, futures, crypto pairs.
  Symbols use Yahoo format: `SPY`, `AAPL`, `RELIANCE.NS`, `TCS.NS`, `^NSEI` (NIFTY 50), `^NSEBANK`,
  `^GSPC`, `EURUSD=X`, `USDINR=X`, `GC=F` (gold), `CL=F` (crude), `BTC-USD`.
  Daily/weekly history goes back decades; `1h` ≈ last 2 years; `15m`/`5m` ≈ last 60 days.
  Daily stock prices are **adjusted for splits and dividends** by default (total-return series).
- **Binance** (`source: "binance"`): crypto spot, e.g. `BTCUSDT`, `ETHUSDT`, `SOLUSDT`, deep intraday history.
- Intervals: `5m`, `15m`, `1h`, `4h` (Binance only), `1d`, `1w`.
- Incomplete (still-forming) bars are dropped so results never change retroactively.
- Responses are cached in SQLite (`price_cache`) for 2 min (5m bars) up to 6 h (weekly bars). If a provider
  errors or rate-limits, the last cached copy is served instead; with no cached copy the Lab shows the error
  and offers a one-click switch to a Binance market.

## Backtest engine rules (what makes results honest)

- **Signals are evaluated at the close of a bar and filled at the next bar's open** (default `fillAt: "nextOpen"`).
  Optional `fillAt: "close"` fills on the signal bar's close (flagged as optimistic in the report).
- Indicators are causal: the value at bar *i* only uses bars ≤ *i*. Warm-up bars produce `NaN` and conditions on `NaN` are false.
- Indicators are computed on the full history, trading only happens inside the chosen date window (no warm-up gap).
- Costs: commission (% of notional per side, default **0.1%**) + optional fixed fee per order; slippage (default **5 bps**) applied adversely to market and stop fills. Take-profit (limit) fills get no slippage.
- Stops are checked intrabar with the bar's high/low. If the open gaps through the stop, the fill is the open.
  If stop and target are both touched in one bar, the **stop is assumed first** (conservative).
  Trailing stops ratchet using highs/lows of *completed* bars only.
- One position at a time (no pyramiding). An opposite entry signal reverses the position (if that direction is enabled).
- Position sizing: `% of equity` (default 100%), fixed cash, or fixed units. Fractional units optional.
- An open trade at the end of the window is closed at the last close (exit reason `end`).
- Benchmark = buy & hold of the same instrument over the same window, no costs.

### Settings object

```ts
{
  initialCapital: 10000,
  sizing: { mode: "percentEquity" | "fixedCash" | "fixedUnits", value: 100 },
  commissionPct: 0.1,      // % per side
  commissionFixed: 0,      // currency per order
  slippageBps: 5,
  fillAt: "nextOpen" | "close",
  direction: "long" | "short" | "both",
  fractional: true,
  riskFreeRate: 4,         // annual %, used by Sharpe/Sortino
  startTime?, endTime?     // unix seconds
}
```

## Report contents

- **Overview**: grade, equity vs buy & hold, drawdown (underwater) chart, KPIs (net profit, CAGR, Sharpe, Sortino, Calmar, max drawdown, win rate, profit factor, trades, exposure).
- **Returns**: monthly returns heatmap, annual returns vs benchmark, distribution of period returns, rolling Sharpe.
- **Trades**: full trade list (entry/exit, price, P&L, return, bars held, exit reason, MAE/MFE), P&L histogram, win/loss streaks, exit-reason breakdown.
- **Risk**: volatility, VaR/CVaR 95%, skew & kurtosis, Ulcer index, max drawdown duration, alpha/beta/correlation vs benchmark, **Monte Carlo** (1,000 bootstrap resamples of trades → percentile fan, 5th-percentile return, 95th-percentile drawdown, probability of loss).
- **Robustness**:
  - **In-sample / out-of-sample split** (default 70/30) with metric degradation.
  - **Parameter sweep** (1–2 params) heatmap; flags fragile "spike" optima.
  - **Walk-forward analysis** (anchored, 5 folds): pick best params on past data, trade them on the next unseen fold, stitch the out-of-sample equity; walk-forward efficiency.
  - **Random-entry ("monkey") test**: 300 random strategies with the same number of trades and holding times → percentile rank of your strategy.
  - **Lookahead integrity test**: re-runs on truncated history and checks that past decisions don't change.
  - **Probabilistic Sharpe Ratio (PSR)** and **Deflated Sharpe Ratio** (accounts for the number of parameter combinations tried).
- **Verdict**: score 0–100 and grade A+…F, plain-English strengths/warnings, each linked to the lesson that explains it.

## Visual (no-code) strategy format

```ts
type Operand =
  | { kind: "price"; field: "open"|"high"|"low"|"close"|"volume"|"hl2"|"hlc3"|"ohlc4"; offset?: number }
  | { kind: "indicator"; id: IndicatorId; params: Record<string, number>; output?: string; offset?: number }
  | { kind: "calendar"; field: "dayOfWeek"|"dayOfMonth"|"month"|"tradingDayOfMonth"|"weekdaysLeftInMonth"|"hour"; offset?: number }
  | { kind: "value"; value: number };

type Comparator = "crossesAbove" | "crossesBelow" | "above" | "below" | "equals" | "rising" | "falling";
// rising/falling: left now vs left N bars ago, N = right.value
// equals: exact match, meant for calendar fields (e.g. month equals 1)

interface Condition { id: string; left: Operand; op: Comparator; right: Operand }
interface RuleGroup { logic: "all" | "any"; conditions: Condition[] }

interface VisualStrategy {
  longEntry: RuleGroup; longExit: RuleGroup;
  shortEntry: RuleGroup; shortExit: RuleGroup;
  risk: {
    stopLoss?:     { type: "percent" | "atr"; value: number; atrPeriod?: number };
    takeProfit?:   { type: "percent" | "atr" | "rr"; value: number; atrPeriod?: number }; // rr = multiple of stop distance
    trailingStop?: { type: "percent" | "atr"; value: number; atrPeriod?: number };
    maxBarsInTrade?: number;
  };
}
```

### Calendar fields

Read from the bar's own date, so they are known in advance and can't look ahead. Daily/weekly bars use the
exchange-local date; intraday bars use UTC.

| field | values |
| --- | --- |
| `dayOfWeek` | 1 = Monday … 7 = Sunday |
| `dayOfMonth` | 1–31 |
| `month` | 1 = January … 12 = December |
| `tradingDayOfMonth` | 1 on the month's first session, counting sessions seen so far |
| `weekdaysLeftInMonth` | Mon–Fri dates after this bar until month end (0 = last weekday). Ignores exchange holidays |
| `hour` | 0–23, UTC (intraday bars) |

Because signals fill at the next open, "enter on the last trading day" is written as `weekdaysLeftInMonth below 2`
(signal on the second-to-last weekday, filled the next morning).

### Indicator ids (visual builder + `ta` library)

| id | Params (defaults) | Outputs | Pane |
| --- | --- | --- | --- |
| `sma` | period 20, source close | value | overlay |
| `ema` | period 20 | value | overlay |
| `wma` | period 20 | value | overlay |
| `hma` | period 20 | value | overlay |
| `vwap` | period 20 (rolling, volume-weighted) | value | overlay |
| `bbands` | period 20, mult 2 | upper, middle, lower, percentB, bandwidth | overlay |
| `keltner` | period 20, mult 2, atrPeriod 10 | upper, middle, lower | overlay |
| `donchian` | period 20 | upper, middle, lower | overlay |
| `supertrend` | period 10, mult 3 | value, direction (1 up / -1 down) | overlay |
| `psar` | step 0.02, max 0.2 | value | overlay |
| `rsi` | period 14 | value | pane 0–100 |
| `stoch` | kPeriod 14, kSmooth 3, dPeriod 3 | k, d | pane 0–100 |
| `macd` | fast 12, slow 26, signal 9 | macd, signal, hist | pane |
| `adx` | period 14 | adx, plusDI, minusDI | pane |
| `cci` | period 20 | value | pane |
| `willr` | period 14 | value | pane −100–0 |
| `mfi` | period 14 | value | pane 0–100 |
| `roc` | period 10 | value (%) | pane |
| `atr` | period 14 | value | pane |
| `obv` | — | value | pane |
| `stdev` | period 20 | value | pane |
| `zscore` | period 20 | value | pane |
| `highest` | period 20, source high | value | overlay |
| `lowest` | period 20, source low | value | overlay |

Formulas: RSI, ATR, ADX use Wilder's smoothing (RMA, α = 1/n). EMA uses α = 2/(n+1) seeded with the SMA of the first n values. Bollinger uses population standard deviation. Stochastic %K = 100·(C − LL)/(HH − LL) smoothed by an SMA.

## Strategy templates (ids usable in Academy `lab` blocks)

| id | Name | Idea |
| --- | --- | --- |
| `sma-crossover` | Golden Cross 50/200 | Long when SMA 50 crosses above SMA 200, exit on cross below |
| `ema-crossover` | EMA 12/26 Trend | Faster MA crossover with 2×ATR trailing stop |
| `rsi-reversion` | RSI Mean Reversion | Buy RSI(14) < 30, exit RSI > 55, 200-SMA trend filter |
| `rsi2-pullback` | RSI(2) Pullback | Connors-style: price > SMA 200 and RSI(2) < 10, exit close > SMA 5 |
| `bollinger-reversion` | Bollinger Band Reversion | Buy close crossing below lower band, exit at middle band |
| `donchian-breakout` | Donchian / Turtle Breakout | Buy 20-bar high breakout, exit 10-bar low, 2×ATR stop |
| `macd-momentum` | MACD Momentum | MACD crosses above signal while above zero line |
| `supertrend-trend` | Supertrend Rider | Long/short on Supertrend direction flips |
| `adx-trend` | ADX Trend Strength | ADX > 25 and +DI > −DI, exit when +DI < −DI |
| `stoch-oversold` | Stochastic Oversold Turn | %K crosses above %D below 20, exit %K > 80 |
| `code-ema-atr` | (code) EMA cross + ATR stops | JavaScript template using `ta.ema`, `ta.atr`, per-order stops |
| `code-volatility-breakout` | (code) Volatility breakout | Range expansion breakout with risk-based sizing |
| `code-dual-rsi` | (code) Multi-timeframe-style RSI | RSI with a slow trend filter, written in code |

## Research Library

Entries live in `src/lib/library.ts`. Each has: category, asset classes, rebalancing, typical holding,
complexity, **evidence** (`Peer-reviewed` / `Practitioner`), **implementation** (`Direct` / `Adapted` — with an
"ourVersion" paragraph explaining every difference from the source), idea, rationale, rules, caveats, sources
(authors, year, title, venue) and a runnable `StrategyDoc` plus a list of markets (the first is the screener
default). Only cite sources you have verified; summarise in your own words.

`/api/library/stats` runs every entry on its default market over the full history on the server (cached 6 h,
failures 10 min) and returns CAGR, volatility, Sharpe, max drawdown, exposure, trades, buy-and-hold comparisons
and a sparkline.

## Code strategy API (JavaScript, runs in a sandbox in the browser)

```js
// Tunable numbers — can be swept in the Robustness tab.
const params = { fast: 20, slow: 50, atrMult: 2 };

// Runs once. `data` holds full-history Float64Array series. Return the indicator series you need.
function init({ data, ta, params }) {
  return {
    fast: ta.ema(data.close, params.fast),
    slow: ta.ema(data.close, params.slow),
    atr:  ta.atr(data, 14),
  };
}

// Runs at the close of every bar. Series in `data` and `ind` are truncated at the current bar,
// so the last element is "now" and the future is not visible.
function onBar({ bar, ind, position, buy, exit, crossover, crossunder, last }) {
  if (position.side === "flat" && crossover(ind.fast, ind.slow)) {
    buy({ stopLoss: bar.close - params.atrMult * last(ind.atr) });
  }
  if (position.side === "long" && crossunder(ind.fast, ind.slow)) exit();
}
```

`onBar(ctx)` receives:

| Field | Meaning |
| --- | --- |
| `i` | index into the **full history** (not the test window). `onBar` is only called for bars inside the window |
| `bar` | `{ time, open, high, low, close, volume }` of the current (just closed) bar; `time` is unix **seconds** |
| `data` | `{ time, open, high, low, close, volume }` series up to and including the current bar |
| `ind` | whatever `init` returned, truncated at the current bar (objects of series are truncated too) |
| `params` | the active params (after sweep overrides). Overrides also apply to the top-level `params` constant |
| `position` | `{ side: "flat"|"long"|"short", qty, entryPrice, entryTime, barsHeld, unrealizedPct }`. `barsHeld` is 0 on the entry bar; `unrealizedPct` is in percent (2.5 = +2.5%) |
| `equity`, `cash` | account values at the current close |
| `buy(opts?)` | go long (reverses a short). `opts = { size?: 0–1 fraction of equity, stopLoss?: price, takeProfit?: price }`. Ignored while already long |
| `sell(opts?)` | go short (reverses a long) — needs direction `short` or `both`. With direction `long` it simply exits the long |
| `exit()` | close any open position |
| `last(s, n = 0)` | value `n` bars ago (`last(s)` = current) |
| `crossover(a, b)` / `crossunder(a, b)` | `a` crossed above/below `b` on this bar; `b` may be a number |
| `log(...args)` | debug output shown under the editor (first 200 lines) |
| `ta` | the indicator library |

`ta` library: single-series `sma, ema, wma, hma, rma, rsi, roc, mom, stdev, zscore, highest, lowest, change`;
`macd(src, fast, slow, signal) → { macd, signal, hist }`, `bbands(src, period, mult) → { upper, middle, lower, percentB, bandwidth }`;
OHLCV-based (pass `data`): `atr(data, n)`, `tr(data)`, `stoch(data, k, kSmooth, d) → { k, d }`, `adx(data, n) → { adx, plusDI, minusDI }`,
`cci(data, n)`, `willr(data, n)`, `mfi(data, n)`, `obv(data)`, `vwap(data, n)`, `donchian(data, n) → { upper, middle, lower }`,
`keltner(data, n, mult, atrN) → { upper, middle, lower }`, `supertrend(data, n, mult) → { value, direction }`, `psar(data, step, max)`.
All return `Float64Array` with `NaN` during warm-up. `percentB` is on a 0–1 scale (0 = lower band, 1 = upper band).
`vwap` and `mfi` return `NaN` when the market has no volume (e.g. forex, most indices).

The sandbox has no network, DOM or storage access. Each run gets a fresh worker and has a time limit.

### Execution details worth knowing

- Orders placed in `onBar` fill at the **next bar's open** (or this close with `fillAt: "close"`).
- Per-order `stopLoss` / `takeProfit` are absolute prices. Visual-builder percent/ATR stops are measured
  from the **fill price**, with ATR taken from the **signal bar**.
- Exit reasons in the trade list: `signal`, `stop`, `target`, `trail`, `time`, `end`, `reverse`.
- An empty rule group never fires (an empty "exit" group means "exit only via stops/targets/time").
- User code only returns decisions. Equity, metrics and the report are computed by the trusted engine,
  and public no-code bots are re-run on the server before their stats are published.

## Academy content format

```
content/courses/<course-slug>/course.json
content/courses/<course-slug>/<lesson-slug>.md
```

`course.json`:

```json
{
  "slug": "market-foundations",
  "title": "Market Foundations",
  "subtitle": "One sentence",
  "level": "Beginner",
  "order": 1,
  "icon": "landmark",
  "description": "2–3 sentences",
  "lessons": ["what-is-algo-trading", "candles-and-timeframes"]
}
```

`icon` is a lucide icon name in kebab-case. `lessons` is the ordered list of lesson slugs (file names without `.md`).

Lesson file:

````md
---
title: What is algorithmic trading?
summary: One sentence shown on cards.
minutes: 8
---

Markdown body. GitHub-flavoured Markdown, tables, inline math `$\sigma$` and block math `$$ ... $$` (KaTeX).

> [!TIP]
> Callouts: [!NOTE], [!TIP], [!WARNING], [!KEY] (key takeaway).

```lab
{ "template": "sma-crossover", "symbol": "SPY", "source": "yahoo", "interval": "1d",
  "title": "Try it: the Golden Cross on the S&P 500", "description": "What to look for in the report." }
```

```quiz
{ "questions": [
  { "q": "Question?", "options": ["A", "B", "C", "D"], "answer": 2, "explain": "Why C is right." }
] }
```
````

Fenced `js` blocks render as code. Only `lab` and `quiz` are special fences.
