---
title: The ta indicator library
summary: A guided tour of the ta functions, covering single-series and OHLCV indicators, multi-output objects like MACD, Bollinger Bands, Stochastic, ADX and Supertrend, and how to handle NaN warm-up safely.
minutes: 13
---

Every code strategy gets a built-in indicator library called `ta`. You use it in `init` to turn raw prices into the series your rules need. Learning its shape takes a few minutes and saves hours of writing (and debugging) your own indicator maths.

There are three families of functions. Once you know which family a function belongs to, you know how to call it.

## Family 1: single-series functions

These take **one series** (usually `data.close`, but any Float64Array works) and a period:

`sma, ema, wma, hma, rma, rsi, roc, mom, stdev, zscore, highest, lowest, change`

```js
const sma200 = ta.sma(data.close, 200);   // simple moving average
const ema20  = ta.ema(data.close, 20);    // exponential, alpha = 2/(n+1)
const rsi14  = ta.rsi(data.close, 14);    // Wilder's RSI, 0–100
const roc10  = ta.roc(data.close, 10);    // % change over 10 bars
const z20    = ta.zscore(data.close, 20); // (close − 20-bar mean) / 20-bar stdev
const hh20   = ta.highest(data.high, 20); // highest high of the last 20 bars (including this one)
```

Because they accept any series, you can feed them your own calculations. For example, a smoothed bar range:

```js
const n = data.close.length;
const range = new Float64Array(n);
for (let i = 0; i < n; i++) range[i] = data.high[i] - data.low[i]; // uses bar i only: causal
const avgRange = ta.sma(range, 20);
```

`rma` is Wilder's moving average ($\alpha = 1/n$). RSI, ATR and ADX use it internally.

## Family 2: OHLCV functions (pass `data`)

Some indicators need more than closes. True range needs the high, the low and the previous close, and volume indicators need volume. These take the whole `data` object:

```js
const atr14 = ta.atr(data, 14);        // average true range (Wilder)
const trs   = ta.tr(data);             // raw true range per bar
const cci20 = ta.cci(data, 20);
const wr14  = ta.willr(data, 14);      // Williams %R, −100 to 0
const mfi14 = ta.mfi(data, 14);        // money flow index, 0–100
const obv   = ta.obv(data);            // on-balance volume
const vwap  = ta.vwap(data, 20);       // rolling 20-bar volume-weighted average price
const sar   = ta.psar(data, 0.02, 0.2);
```

**True range worked example.** Yesterday closed at 99. Today's high is 105 and low is 101. The true range is the largest of the three distances:

$$
\text{TR} = \max(H - L,\ \lvert H - C_{t-1}\rvert,\ \lvert L - C_{t-1}\rvert) = \max(4,\ 6,\ 2) = 6
$$

The gap up from 99 counts as range, which is exactly why ATR is better than high minus low for setting stops.

## Family 3: multi-output functions (return objects)

Several indicators produce more than one line. They return an **object of series**:

| Call | Returns |
| --- | --- |
| `ta.macd(src, fast, slow, signal)` | `{ macd, signal, hist }` |
| `ta.bbands(src, period, mult)` | `{ upper, middle, lower, percentB, bandwidth }` |
| `ta.stoch(data, k, kSmooth, d)` | `{ k, d }` |
| `ta.adx(data, n)` | `{ adx, plusDI, minusDI }` |
| `ta.donchian(data, n)` | `{ upper, middle, lower }` |
| `ta.keltner(data, n, mult, atrN)` | `{ upper, middle, lower }` |
| `ta.supertrend(data, n, mult)` | `{ value, direction }` (direction is 1 up, −1 down) |

You can return these objects straight from `init`. Inside `onBar`, nested series are truncated at the current bar too, so you can write `ind.macd.hist` or `ind.st.direction` and `last()` works on them as usual:

```js
function init({ data, ta }) {
  return {
    macd: ta.macd(data.close, 12, 26, 9),
    bb: ta.bbands(data.close, 20, 2),
  };
}
// in onBar:
//   crossover(ind.macd.hist, 0)              → MACD histogram turned positive
//   bar.close < last(ind.bb.lower)           → close below the lower band
```

**Two quick worked examples:**

- **Bollinger Bands.** If the 20-bar mean is 100 and the population standard deviation is 2.5, then with `mult = 2` the bands are $100 \pm 2 \times 2.5$: upper 105, lower 95.
- **Stochastic.** If the close is 105, the 14-bar lowest low is 95 and the highest high is 110, raw $\%K = 100 \times \frac{105 - 95}{110 - 95} \approx 66.7$. The returned `k` is that value smoothed by an SMA over `kSmooth` bars, and `d` is an SMA of `k`.

## NaN: the warm-up you must respect

Every `ta` function returns a Float64Array with **`NaN` during warm-up**, the bars before there's enough history to compute a value. A 200-bar SMA has no value for its first 199 bars. Multi-stage indicators take longer: MACD's signal line has to wait for the slow EMA *and then* for its own smoothing.

The rules of `NaN` in JavaScript catch almost everyone at least once:

| Expression | Result | Why it matters |
| --- | --- | --- |
| `NaN < 30` | `false` | Fine: no signal during warm-up |
| `NaN > 70` | `false` | Fine |
| `!(rsi > 70)` with `rsi = NaN` | **`true`** | A negated condition fires during warm-up |
| `rsi === NaN` | **always `false`** | You can't test for NaN with `===` |
| `Number.isNaN(rsi)` | `true` | The correct test |

The safest habit is to check for `NaN` at the top of `onBar` and return early until everything you use is ready:

```js
const values = [last(ind.rsi), last(ind.trend)];
if (values.some(Number.isNaN)) return; // still warming up
```

> [!WARNING]
> Be careful when chaining indicators (an indicator *of* an indicator), such as `ta.sma(ta.rsi(data.close, 14), 5)`. The inner series begins with `NaN`, so the outer one has a longer warm-up. Log a few early values with `log` to confirm where valid numbers begin, rather than assuming.

## A complete multi-indicator strategy

This strategy combines three multi-output indicators: Supertrend for trend direction, ADX for trend strength, and a Stochastic crossover to time pullback entries.

```js
// Trend-filtered pullback:
//   enter long when Supertrend is up, ADX shows a trending market,
//   and Stochastic %K crosses above %D from an oversold reading.
//   Exit when Supertrend flips down or %K becomes overbought.
const params = { stLen: 10, stMult: 3, adxLen: 14, adxMin: 20, kLen: 14, oversold: 30, overbought: 80 };

function init({ data, ta, params }) {
  return {
    st: ta.supertrend(data, params.stLen, params.stMult),
    dmi: ta.adx(data, params.adxLen),
    stoch: ta.stoch(data, params.kLen, 3, 3),
  };
}

function onBar({ ind, params, position, buy, exit, crossover, last }) {
  const dir = last(ind.st.direction);
  const adx = last(ind.dmi.adx);
  const k = last(ind.stoch.k);
  const d = last(ind.stoch.d);
  if ([dir, adx, k, d].some(Number.isNaN)) return; // warm-up guard

  const upTrend = dir === 1 && adx > params.adxMin;

  if (position.side === "flat") {
    if (upTrend && crossover(ind.stoch.k, ind.stoch.d) && k < params.oversold) buy();
  } else if (position.side === "long") {
    if (dir === -1 || k > params.overbought) exit();
  }
}
```

Read it as plain English. *If we're flat, the trend is up and strong, and %K just crossed above %D while still below 30, buy. If we're long and the trend flips or %K goes above 80, exit.* If you can't read your strategy back in one or two sentences, it's probably too complicated.

Stacking three conditions makes a strategy **selective**. On daily bars this one may trade only a handful of times a year. Check the trade count before anything else. If there are too few trades to judge, loosen a threshold (such as `oversold`) or test on a longer history rather than trusting the statistics.

> [!TIP]
> The visual builder and `ta` use the same indicators and formulas. The builder's defaults are `rsi` 14, `bbands` 20 and 2, `stoch` 14, 3, 3, and `supertrend` 10 and 3. Pass the same numbers explicitly in code, and a rule you prototype visually can be translated one indicator at a time. Small differences can remain, for example in how percentage stops are anchored, so compare the trade lists if the totals differ.

## Pitfalls

- **`highest` and `lowest` include the current bar.** With `hh20 = ta.highest(data.high, 20)`, the condition `bar.close > last(ind.hh20)` can never be true, because today's high is in the window and a close can't exceed its own bar's high. The same goes for a window of closes. Compare with the previous bar's value, `last(ind.hh20, 1)`. The same applies to `donchian`.
- **Wrong input family.** `ta.atr(data.close, 14)` is a bug, because ATR needs `data`. `ta.rsi(data, 14)` is a bug in the other direction.
- **Don't compute indicators inside `onBar`.** Calling `ta` on every bar repeats the work thousands of times, and runs have a time limit. Build series once in `init`.
- **Know each output's scale.** RSI, Stochastic and MFI run from 0 to 100, Williams %R from −100 to 0, and ROC is in percent. If you're unsure of a scale (for example `percentB`), `log` a few values before writing thresholds.

> [!KEY]
> Single-series functions take a series and a period. OHLCV functions take `data`. Multi-output functions return objects whose fields you access as `ind.name.field`. Every series starts with `NaN`: guard with `Number.isNaN`, never `=== NaN`, and watch out for negated conditions that turn true during warm-up.

```lab
{ "template": "code-dual-rsi", "symbol": "QQQ", "source": "yahoo", "interval": "1d",
  "title": "Try it: read and extend an indicator-based code strategy",
  "description": "This code template is an RSI strategy with a slow trend filter. Read init and identify which ta family each call belongs to. Then add a multi-output indicator, for example return ta.adx(data, 14) as dmi and require last(ind.dmi.adx) > 20 for entries, with a Number.isNaN guard. Re-run and compare the number of trades and the drawdown." }
```

```quiz
{ "questions": [
  { "q": "Which of these calls is written correctly?", "options": ["ta.atr(data.close, 14)", "ta.stoch(data, 14, 3, 3)", "ta.rsi(data, 14)", "ta.macd(data, 12, 26, 9)"], "answer": 1, "explain": "Stochastic needs highs, lows and closes, so it takes the whole data object. ATR also needs data, while RSI and MACD take a single series such as data.close." },
  { "q": "During warm-up, rsi is NaN. Which condition will wrongly evaluate to true?", "options": ["!(rsi > 70)", "rsi < 30", "rsi > 70", "rsi === 50"], "answer": 0, "explain": "Every comparison with NaN is false, so rsi > 70 is false, and negating it gives true. Guard with Number.isNaN before using negated conditions." },
  { "q": "You returned { macd: ta.macd(data.close, 12, 26, 9) } from init. How do you test, in onBar, that the MACD histogram just turned positive?", "options": ["ind.macd > 0", "last(ind.hist) > 0", "ta.macd.hist > 0", "crossover(ind.macd.hist, 0)"], "answer": 3, "explain": "Multi-output indicators return objects, and nested series are truncated in onBar too. crossover accepts a number as its second argument, so crossover(ind.macd.hist, 0) is true on the bar the histogram moves above zero." },
  { "q": "A breakout rule uses hh = ta.highest(data.close, 20) and the condition bar.close > last(hh). Why does it never trigger?", "options": ["highest only works on data.high", "Because of NaN warm-up", "The 20-bar window includes the current bar, so the close can't exceed the highest close that already includes it; compare with last(hh, 1)", "crossover should be used instead"], "answer": 2, "explain": "Rolling highest and lowest windows include the current bar. To detect a close above the previous 20 bars' highest close, compare with the value as it stood one bar earlier." }
] }
```
