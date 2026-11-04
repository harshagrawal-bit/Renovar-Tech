---
title: Debugging strategies and catching lookahead
summary: Find and fix the classic code-strategy bugs (peeking into the future, off-by-one crosses, NaN traps and missing filters) using log and the lookahead integrity test.
minutes: 13
---

Strategy bugs are unusually dangerous because most of them don't crash. The code runs, a report appears, and the numbers look reasonable, or even great. A bug that throws an error gets fixed in five minutes. A bug that quietly turns a losing idea into a winning backtest can cost real money.

This lesson is a field guide to the bugs that show up most often in code strategies, the symptoms that give them away, and a routine for hunting them down with `log` and the **lookahead integrity test**.

## Symptoms first

Start from what you see in the report:

| Symptom | Likely causes |
| --- | --- |
| Zero trades | A condition that can never be true (off-by-one on `highest`), NaN everywhere, an exit or entry that reads past "now" |
| A trade on almost every bar, or instant re-entries | A *state* used where you meant an *event* (`>` instead of `crossover`), no `position.side` check |
| An equity curve that barely ever dips | Lookahead bias. Run the integrity test immediately |
| Trades during warm-up, or odd trades at the start | A negated condition on `NaN`, such as `!(rsi > 70)` |
| A parameter sweep heatmap that's perfectly flat | The parameter isn't wired into the logic (a hard-coded number) |
| More trades than the rules should allow | `&&` / `\|\|` precedence, or a missing filter |

## Bug 1: indexing into the future in `init`

`init` receives the full history so it can build indicator series quickly. That makes it the one place where your code *can* see the future. Every value you compute for bar $i$ must use only bars $\le i$.

```js
// LOOKAHEAD: three ways to leak the future inside init
for (let i = 0; i < n - 1; i++) sig[i] = data.close[i + 1] > data.close[i] ? 1 : 0; // next bar
let maxAll = -Infinity;
for (let i = 0; i < n; i++) maxAll = Math.max(maxAll, data.close[i]);               // whole-history max
const sorted = Array.from(data.close).sort((a, b) => a - b);                         // whole-history ranking
```

The fixes all use **rolling, causal** calculations: `ta.highest(data.close, 252)` instead of the all-time max, `ta.zscore(data.close, 100)` instead of ranking against the full history, and comparisons with `data.close[i - 1]`, never `data.close[i + 1]`.

## Bug 2: off-by-one on breakouts and crosses

Rolling `highest`, `lowest` and `donchian` windows **include the current bar**. That causes a classic dead strategy:

```js
// NEVER TRUE when hh is built from closes: today's close is inside today's 20-bar highest close
if (bar.close > last(ind.hh)) buy();

// Correct: compare with the channel as it stood at the previous bar
if (bar.close > last(ind.hh, 1)) buy();
```

The opposite mistake is using a **state** where you meant an **event**. `last(ind.fast) > last(ind.slow)` is true for weeks, and after every stop-out it re-enters on the very next bar. If your rule says "when the fast average *crosses* the slow one", use `crossover(ind.fast, ind.slow)`.

## Bug 3: NaN comparisons

Every `ta` series starts with `NaN`. Any comparison with `NaN` is `false`, which is usually harmless, but its **negation is `true`**:

```js
// BUG: "buy when RSI is not overbought". While RSI is still NaN, !(rsi > 70) is true,
// so this buys before RSI even exists
if (position.side === "flat" && !(last(ind.rsi) > 70)) buy();

// BUG: never works; NaN is not equal to anything, including NaN
if (last(ind.rsi) === NaN) return;

// Correct
if (Number.isNaN(last(ind.rsi))) return;
```

Warm-up usually finishes before your date window starts, because indicators are computed on the full history. But when the window starts near the beginning of the available data (common with short intraday histories), or when you use long lookbacks, `NaN` values reach your trading bars. Guard against them either way.

## Bug 4: the forgotten (or mis-wired) filter

Your English says "only buy when price is above the 200 SMA". The code says:

```js
if (rsiLow && aboveTrend || volumeSpike) buy();
```

`&&` binds tighter than `||`, so this reads as `(rsiLow && aboveTrend) || volumeSpike`. Any volume spike triggers a buy, with or without the trend filter. Add parentheses that match your intent: `rsiLow && aboveTrend && volumeSpike`, or `rsiLow && (aboveTrend || volumeSpike)`.

Other versions of the same bug: computing `trend` in `init` but never checking it in `onBar`, or building `ta.sma(data.close, 50)` when you meant 200. A quick test: temporarily log how often the filter blocks a signal. If it never blocks anything, it isn't filtering.

## Using `log` effectively

`log` prints under the editor and keeps the **first 200 lines**, so log events, not every bar:

```js
// Log the first 20 entries with the values that triggered them
if (entrySignal && entriesLogged < 20) {
  entriesLogged++;
  log("bar", i, "close", bar.close.toFixed(2), "rsi", last(ind.rsi).toFixed(1), "trend", last(ind.trend).toFixed(2));
}
```

Then match two or three of those bars against the chart and the Trades tab. You should see the conditions true at that close and the fill at the next open. If you keep counters or other state in top-level variables, **reset them inside `init`**, which runs once at the start of each run, so values can't leak from one run (or one sweep combination) into the next.

## Reading the lookahead integrity test

The Robustness tab's **lookahead integrity test** re-runs your strategy on **truncated history** and checks that decisions made *before* the cut don't change. A causal strategy can't be affected by data it hasn't reached yet, so any change means future information leaked into the past.

- **Pass:** no leak was detected in the decisions compared. Good, but it says nothing about whether the strategy is profitable, overfitted or realistic about costs.
- **Fail:** treat every result from this strategy as invalid until it's fixed, however good it looks.

When it fails, work through this list:

1. **Search `init` for forward indexing:** `i + 1`, `i + k`, loops that run to `n` and read ahead, or array methods like `slice(i)` that start at the current bar and extend into the future.
2. **Search for whole-history aggregates:** `Math.max` or `Math.min` over a whole series, means, sorts, or normalisation by the full range.
3. **Search for non-determinism:** anything random, or state that isn't reset in `init`, can make two runs disagree.
4. **Bisect.** Comment out half of the custom series in `init`, re-run the test, and narrow down to the one that leaks.
5. **Re-test.** A fix isn't done until the test passes.

> [!WARNING]
> Never "fix" a failing integrity test by removing the test from your process or by trusting the numbers anyway. A strategy that leaks the future will look excellent in a backtest and fail when you trade it, because live trading has no future data to leak.

## A clean, debuggable example

This breakout strategy avoids every bug in this lesson. It compares with the *previous* bar's channel, guards against `NaN`, checks position state, wires every number to `params`, resets its counter in `init`, and logs only the first few signals.

```js
// Breakout to a new 252-bar closing high in an uptrend, with an ATR stop.
const params = { lookback: 252, trendLen: 200, atrLen: 14, stopAtr: 3, maxLogs: 20 };

let entriesLogged = 0; // debug counter, reset in init

function init({ data, ta, params }) {
  entriesLogged = 0;
  return {
    hiClose: ta.highest(data.close, params.lookback), // rolling window: bars <= i only
    trend: ta.sma(data.close, params.trendLen),
    atr: ta.atr(data, params.atrLen),
  };
}

function onBar({ i, bar, ind, params, position, buy, exit, last, log }) {
  const prevHigh = last(ind.hiClose, 1); // channel as it stood BEFORE this bar
  const trend = last(ind.trend);
  const atr = last(ind.atr);
  if (Number.isNaN(prevHigh) || Number.isNaN(trend) || Number.isNaN(atr)) return;

  if (position.side === "flat") {
    const breakout = bar.close > prevHigh;
    const upTrend = bar.close > trend;
    if (breakout && upTrend) {
      if (entriesLogged < params.maxLogs) {
        entriesLogged++;
        log("bar", i, "breakout", bar.close.toFixed(2), "> prior high", prevHigh.toFixed(2),
            "trend", trend.toFixed(2));
      }
      buy({ stopLoss: bar.close - params.stopAtr * atr });
    }
  } else if (position.side === "long" && bar.close < trend) {
    exit(); // trend filter broken: get out at the next open
  }
}
```

To check it: run it, confirm the logged breakouts on the chart, run the lookahead integrity test, and then break it on purpose. Change `last(ind.hiClose, 1)` to `last(ind.hiClose)` and watch the trade count drop to zero. Seeing a bug's symptom once makes it much easier to spot the next time.

> [!KEY]
> Most strategy bugs are silent. Start from the symptom: zero trades, constant re-entries, a too-perfect curve, a flat sweep. Use `log` on events to compare the code's view with the chart. Keep `init` strictly causal, compare breakouts with the previous bar, guard against `NaN` with `Number.isNaN`, and bracket your filters. Run the lookahead integrity test on every code strategy, and trust no result until it passes.

```lab
{ "template": "code-dual-rsi", "symbol": "ETHUSDT", "source": "binance", "interval": "1d",
  "title": "Try it: pass, break and fix the lookahead test",
  "description": "Run this code template on Ethereum and run the lookahead integrity test in the Robustness tab. It should pass. Now plant a bug: in init, build a series from data.close[i + 1] and add it to an entry condition. Re-run the backtest (notice how much better it suddenly looks) and the integrity test (it should fail). Remove the bug and confirm the test passes again." }
```

```quiz
{ "questions": [
  { "q": "A strategy has a stunningly smooth equity curve, and the lookahead integrity test fails. What should you do first?", "options": ["Search init for forward indexing (like i + 1) and whole-history statistics, then fix and re-test", "Publish it while it looks good", "Lower the costs to match", "Increase the parameter sweep range"], "answer": 0, "explain": "A failing integrity test means past decisions changed when future data was removed, so information leaked backward. Until the leak is found and the test passes, no result from the strategy is valid." },
  { "q": "Your breakout rule bar.close > last(ind.hh), with hh = ta.highest(data.close, 50), produces zero trades. What's the fix?", "options": ["Use a longer lookback", "Remove the NaN check", "Switch to fillAt close", "Compare with last(ind.hh, 1), the highest close of the previous 50 bars, because the current window already includes today's close"], "answer": 3, "explain": "Rolling highest includes the current bar, so today's close can never be strictly greater than a maximum that already contains it. Comparing with the previous bar's value detects a true new high." },
  { "q": "Which statement correctly skips a bar while RSI is still warming up?", "options": ["if (last(ind.rsi) === NaN) return;", "if (Number.isNaN(last(ind.rsi))) return;", "if (!last(ind.rsi) > 0) return;", "if (last(ind.rsi) == null) return;"], "answer": 1, "explain": "NaN is not equal to anything, including itself, so === NaN is always false. A NaN number is also not null. Number.isNaN is the reliable test." },
  { "q": "The code reads: if (rsiLow && aboveTrend || volumeSpike) buy(); How does JavaScript evaluate it?", "options": ["rsiLow && (aboveTrend || volumeSpike)", "All three must be true", "(rsiLow && aboveTrend) || volumeSpike, so any volume spike buys without the trend filter", "It is a syntax error"], "answer": 2, "explain": "&& has higher precedence than ||. Without parentheses, volumeSpike alone triggers a buy, which silently bypasses the filter. Add parentheses that match the rule you wrote in English." }
] }
```
