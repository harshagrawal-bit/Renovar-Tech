---
title: Your first code strategy
summary: Write, run and debug an EMA crossover in JavaScript, and learn exactly what params, init and onBar do and what your code can see on each bar.
minutes: 12
---

The visual builder covers a lot of ground, but sooner or later you'll want something it can't express: a custom calculation, position sizing that depends on volatility, or a rule like "exit after 10 bars unless we're in profit". That's what the **Code** mode in the Strategy Lab is for.

A code strategy is a short JavaScript file with three parts. This lesson builds the classic EMA crossover from scratch so you understand every line, and especially the one idea that separates an honest strategy from a broken one: **what your code is allowed to see at each moment.**

## The three building blocks

```text
params  →  tunable numbers (the Robustness tab can sweep them)
init    →  runs ONCE with the full history; build your indicator series here
onBar   →  runs at the CLOSE of every bar; decide whether to buy, sell or exit
```

### `params`: the knobs

```js
const params = { fast: 20, slow: 50 };
```

Put every number you might want to tune here instead of hard-coding it. The parameter sweep and walk-forward tests in the Robustness tab work by overriding these values. A number buried inside `onBar` can't be swept.

### `init`: build your series once

```js
function init({ data, ta, params }) {
  return {
    fast: ta.ema(data.close, params.fast),
    slow: ta.ema(data.close, params.slow),
  };
}
```

`init` receives the **full history** in `data` (Float64Array series: `data.open`, `data.high`, `data.low`, `data.close`, `data.volume`, `data.time`), the indicator library `ta`, and the active `params`. Whatever object you return becomes `ind` inside `onBar`, and the key names are up to you.

Computing indicators once, up front, keeps backtests fast. Every `ta` function is **causal**: its value at bar $i$ only uses bars $\le i$. Because `init` can see the whole history, it's also the one place where you could accidentally peek at the future, so any custom loop you write there must only look backward. The [debugging lesson](/learn/code-and-ai/debugging-and-lookahead) covers this in detail.

### `onBar`: decide at each close

```js
function onBar({ bar, ind, position, buy, exit, crossover, crossunder }) {
  if (position.side === "flat" && crossover(ind.fast, ind.slow)) buy();
  if (position.side === "long" && crossunder(ind.fast, ind.slow)) exit();
}
```

`onBar` is called at the close of every bar. You pick the fields you need from its context object. The most important ones are `bar` (the bar that just closed), `ind`, `position`, the order functions `buy`, `sell` and `exit`, and the helpers `last`, `crossover`, `crossunder` and `log`.

## What "now" means inside `onBar`

This is the most important idea in the lesson. Inside `onBar`, the series in `data` and `ind` are **truncated at the current bar**. The last element is "now", and the future simply isn't there.

| Expression | Meaning |
| --- | --- |
| `last(ind.fast)` | fast EMA at the bar that just closed |
| `last(ind.fast, 1)` | fast EMA one bar earlier |
| `ind.fast[ind.fast.length - 1]` | same as `last(ind.fast)` |
| `bar.close` | close of the current bar, same as `last(data.close)` |

When you call `buy()` at the close of bar $i$, the order fills at the **open of bar $i+1$** (with the default `fillAt: "nextOpen"`), paying commission and slippage. Your code decides on information that exists at the close, and the trade happens at the next price you could actually get.

`crossover(a, b)` is true on the bar where `a` moves from not-above `b` to above it. Written by hand, it's roughly:

```js
const crossedUp = last(ind.fast, 1) <= last(ind.slow, 1) && last(ind.fast) > last(ind.slow);
```

**Worked example.** On the previous bar the fast EMA was 99.8 and the slow EMA 100.0, so fast was below slow. On this bar fast is 100.3 and slow is 100.1. Fast was not above and now is above, so `crossover` returns `true` on this bar only. On the next bar, if fast is still above, `crossover` is `false` again. It is an **event**, not a state.

## How the EMA updates

The EMA uses a smoothing factor $\alpha = \frac{2}{n+1}$ and is seeded with the simple average of the first $n$ closes:

$$
\text{EMA}_t = \text{EMA}_{t-1} + \alpha\,(C_t - \text{EMA}_{t-1})
$$

For $n = 20$, $\alpha = 2/21 \approx 0.0952$. If yesterday's EMA was 100 and today's close is 105, the new EMA is $100 + 0.0952 \times 5 \approx 100.48$. It moves about a tenth of the way toward the new price. That's why EMAs lag, and why a 50-period EMA lags more than a 20-period one.

Before an indicator has enough bars, its value is `NaN`. An EMA(50) is `NaN` for the first 49 bars. Comparisons with `NaN` are always `false`, so `crossover` can't fire during warm-up. The Lab computes indicators on the full history and only trades inside your date window, so warm-up normally finishes before your test starts.

## The complete strategy, with logging

Here is the full strategy, with `log` calls so you can see what it's doing:

```js
// EMA crossover: go long when the fast EMA crosses above the slow EMA,
// go flat when it crosses back below.
const params = { fast: 20, slow: 50 };

function init({ data, ta, params }) {
  return {
    fast: ta.ema(data.close, params.fast),
    slow: ta.ema(data.close, params.slow),
  };
}

function onBar({ i, bar, ind, position, buy, exit, crossover, crossunder, last, log }) {
  if (position.side === "flat" && crossover(ind.fast, ind.slow)) {
    log("bar", i, "BUY  close", bar.close.toFixed(2),
        "fast", last(ind.fast).toFixed(2), "slow", last(ind.slow).toFixed(2));
    buy();
  }

  if (position.side === "long" && crossunder(ind.fast, ind.slow)) {
    log("bar", i, "EXIT close", bar.close.toFixed(2));
    exit();
  }
}
```

To run it:

1. Open the Lab, pick a symbol and interval (for example `SPY`, `1d`), and switch to **Code** mode.
2. Paste the strategy and press **Run**.
3. Read the `log` output under the editor, then the report tabs.

For each `BUY` line, find that bar on the chart. You should see the fast line crossing above the slow line at that bar's close, and the trade in the Trades tab entering at the **next** bar's open. Checking a few signals against the chart this way is the quickest test that your code does what you think it does.

> [!TIP]
> `log` keeps the **first 200 lines** only. Log *events* such as entries and exits, not every bar, or the interesting lines will be cut off. If you need more, log only within a range of bars, for example `if (i > 3000 && i < 3050) log(...)`.

## Small habits that prevent big bugs

- **Always check `position.side`** before ordering. The engine holds one position at a time, and explicit checks make your intent obvious to you and to anyone reading your code.
- **Read `params` from the context** in `onBar` when you use it there (`function onBar({ params, ... })`). The context holds the active values, including overrides during a sweep.
- **Use `last()` instead of manual indexing.** It's shorter and harder to get wrong by one.
- **Keep costs on.** The default 0.1% commission per side and 5 bps slippage are part of an honest test.

> [!KEY]
> `params` holds the knobs, `init` builds causal indicator series once from the full history, and `onBar` decides at each close using series truncated at "now". Orders placed at a close fill at the next open. Use `log` to compare signals with the chart before you trust any report.

```lab
{ "template": "code-ema-atr", "symbol": "SPY", "source": "yahoo", "interval": "1d",
  "title": "Try it: an EMA crossover in code",
  "description": "This code template is an EMA crossover with an ATR stop. Read through params, init and onBar and match each part to this lesson. Run it, then add a log() line inside the entry condition. Check a few logged entries against the chart, and confirm in the Trades tab that each entry filled at the next bar's open." }
```

```quiz
{ "questions": [
  { "q": "Inside onBar, what does last(ind.slow, 1) return?", "options": ["The slow EMA one bar before the current bar", "The slow EMA of the next bar", "The first value of the slow EMA", "The slow EMA's period"], "answer": 0, "explain": "Series in ind are truncated at the current bar. last(s) is the current value and last(s, 1) is the value one bar earlier. Nothing after the current bar is visible." },
  { "q": "Your onBar calls buy() at the close of bar 500. With default settings, when does the trade open?", "options": ["At the close of bar 500", "At the close of bar 501", "At the open of bar 501", "At the high of bar 500"], "answer": 2, "explain": "Signals are evaluated at the close and filled at the next bar's open, with commission and slippage applied." },
  { "q": "Why should tunable numbers live in params instead of being typed directly into onBar?", "options": ["Because JavaScript requires it", "So the code runs faster", "So the logs are shorter", "So the Robustness tab can sweep and walk-forward them by overriding the values"], "answer": 3, "explain": "Parameter sweeps and walk-forward analysis work by overriding params. A hard-coded number is invisible to them and can't be tested for robustness." },
  { "q": "On the previous bar the fast EMA was 101 and the slow EMA 100. Now fast is 102 and slow is 100.5. What does crossover(ind.fast, ind.slow) return on this bar?", "options": ["true, because fast is above slow", "false, because fast was already above slow on the previous bar; this is not a new cross", "NaN", "true, because fast is rising"], "answer": 1, "explain": "A crossover is an event: fast must move from not-above to above on this bar. Fast was already above slow on the previous bar, so no cross happened now." }
] }
```
