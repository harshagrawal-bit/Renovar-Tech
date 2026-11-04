---
title: Prompting AI to build strategies
summary: Turn plain English into editable rules with the Lab's Assistant, get chatbots to write code that matches the API, and check everything AI produces before you trust it.
minutes: 13
---

AI is very good at one part of strategy development: turning an idea into rules or code quickly. It is no help with another part: knowing whether the idea makes money. A language model has never seen your backtest, can't access market data while it writes, and will describe a losing strategy as confidently as a winning one.

So treat AI as a fast junior assistant. It drafts, you specify and verify, and the backtest decides. This lesson covers two ways to use it in the Strategy Lab, how to write prompts that produce usable output, and a checklist for reviewing what comes back.

## Route 1: the Lab's Assistant tab

The **Assistant** tab in the Strategy Lab turns a plain-English description into **visual rules** that you can then inspect and edit in the builder. For example:

> buy when RSI 14 drops below 30 and price is above the 200 SMA, exit when RSI rises above 70, 5% stop loss

It's handled by a built-in parser that works offline and understands common trading phrasing: indicator names and periods, comparisons like *above*, *below*, *crosses above* and *crosses below*, entry versus exit, and stop or target sizes. The platform owner can optionally connect a free local language model, such as one running in Ollama or any OpenAI-compatible endpoint, to handle freer, more conversational requests.

From the example above, expect rules along these lines:

| Part | Rule |
| --- | --- |
| Long entry (ALL) | RSI(14) **below** or **crosses below** 30 |
| Long entry (ALL) | Close **above** SMA(200) |
| Long exit | RSI(14) **above** or **crosses above** 70 |
| Risk | Stop loss: 5% |

### Always read the rules it produced

Look at the first row. "Drops below 30" could reasonably mean either comparator, and the two strategies are very different:

- **`crossesBelow` 30** is an *event*. It's true on the single bar where RSI moves from 30 or above to below 30.
- **`below` 30** is a *state*. It's true on every bar RSI stays under 30. If the 5% stop takes you out while RSI is still under 30, the next bar re-enters immediately.

Neither is wrong, but they produce different trade counts and different results. The Assistant gives you a **starting point you can edit**. Open the rules, check each comparator, period and value, and fix whatever doesn't match what you meant.

### Writing prompts the Assistant understands

- **Name each indicator with its period:** "RSI 14", "SMA 200", "ATR 14".
- **Use explicit comparisons:** above, below, crosses above, crosses below, rising, falling.
- **Separate entry from exit:** "buy when …", "exit when …".
- **State risk in numbers:** "5% stop loss", "take profit at 2 times the stop", "stop at 2 ATR".
- **Avoid vague words:** "when momentum looks strong" or "buy the dip" don't map to rules. Say what you mean in indicator terms.

## Route 2: asking a chatbot to write code

Any general chatbot can write a code strategy, *if* you tell it exactly which API to use. Without that, it will guess, and it will often guess TradingView Pine Script (`strategy.entry`, `close[1]`, `ta.crossover`) or a Python library, none of which exist in the Lab's sandbox.

Paste the API contract into your prompt every time. Here is a template:

```text
You are writing a trading strategy for a JavaScript backtesting sandbox.
Use ONLY the API below: no Pine Script, no Python, no external libraries,
no network, DOM or storage access.

API CONTRACT
- Top level: const params = { ... } holding EVERY tunable number.
- function init({ data, ta, params }) runs once. data has full-history Float64Array
  series: time, open, high, low, close, volume. Return an object of series.
- function onBar(ctx) runs at each bar's close. ctx fields:
  i, bar {time, open, high, low, close, volume}, data and ind (truncated so the
  last element is the current bar), params, equity, cash,
  position {side: "flat"|"long"|"short", qty, entryPrice, entryTime, barsHeld, unrealizedPct},
  buy({size?, stopLoss?, takeProfit?}), sell({...}), exit(),
  last(series, n = 0), crossover(a, b), crossunder(a, b) (b may be a number), log(...), ta.
  size = 0–1 fraction of equity. stopLoss / takeProfit = absolute prices.
- Orders fill at the NEXT bar's open. One position at a time. sell() opens shorts
  only if direction is "short" or "both"; use exit() to close a long.
- ta functions return Float64Array with NaN during warm-up:
  single series (src, n): sma, ema, wma, hma, rma, rsi, roc, mom, stdev, zscore, highest, lowest, change
  macd(src, fast, slow, signal) -> {macd, signal, hist}
  bbands(src, period, mult) -> {upper, middle, lower, percentB, bandwidth}
  pass data: atr(data, n), tr(data), stoch(data, k, kSmooth, d) -> {k, d},
  adx(data, n) -> {adx, plusDI, minusDI}, cci(data, n), willr(data, n), mfi(data, n),
  obv(data), vwap(data, n), donchian(data, n) -> {upper, middle, lower},
  keltner(data, n, mult, atrN) -> {upper, middle, lower},
  supertrend(data, n, mult) -> {value, direction}, psar(data, step, max)

RULES
1. In init, never read data at an index later than the bar being computed and never
   use whole-history statistics (max, min, mean, sort). Use rolling ta functions.
2. In onBar, use last() rather than manual indexing, and skip the bar if any value
   you use is NaN (Number.isNaN).
3. Check position.side before every buy, sell or exit.
4. Comment each rule in one line.

MY STRATEGY
[Market and interval. Entry rules. Exit rules. Stop and target. Sizing.]

Reply with the code only, then a bullet list mapping each rule to the code and
listing anything you had to assume.
```

The final request, a list of assumptions, matters. It brings the model's guesses into the open, where you can check them.

## Reviewing an AI draft: a worked example

Suppose a chatbot, given a vaguer prompt, returned this:

```js
// AI DRAFT: contains bugs, do not use as-is
const params = { rsiLen: 14 };

function init({ data, ta, params }) {
  return { rsi: ta.rsi(data.close, params.rsiLen), sma: ta.sma(data.close, 200) };
}

function onBar({ i, data, ind, buy, exit }) {
  if (ind.rsi[i] < 30 && data.close[i] > ind.sma[i]) buy({ stopLoss: 0.95 });
  if (ind.rsi[i + 1] > 70) exit();
}
```

It looks plausible and it runs. Here's what's wrong:

1. **`ind.rsi[i + 1]`** reaches past "now". In `onBar` the series end at the current bar, so this is `undefined`, `undefined > 70` is `false`, and the RSI exit **never fires**. The same mistake inside `init` would be lookahead bias.
2. **`stopLoss: 0.95`** is a *price* of 0.95, not "5% below". On a stock trading at 1,500 that stop will essentially never trigger. It should be `bar.close * 0.95`.
3. **No position check.** `buy()` is called on every bar the condition holds.
4. **`200` is hard-coded,** so the trend length can't be swept.
5. **Manual indexing with `i`** is fragile. `last()` says what you mean.

The corrected, complete version:

```js
// RSI(14) dip-buying inside a long-term uptrend, with a 5% stop.
const params = { rsiLen: 14, entryLevel: 30, exitLevel: 70, trendLen: 200, stopPct: 5 };

function init({ data, ta, params }) {
  return {
    rsi: ta.rsi(data.close, params.rsiLen),
    trend: ta.sma(data.close, params.trendLen),
  };
}

function onBar({ bar, ind, params, position, buy, exit, crossover, crossunder, last }) {
  const rsi = last(ind.rsi);
  const trend = last(ind.trend);
  if (Number.isNaN(rsi) || Number.isNaN(trend)) return; // warm-up

  if (position.side === "flat") {
    // RSI drops below the entry level while price is above the long-term average
    if (crossunder(ind.rsi, params.entryLevel) && bar.close > trend) {
      buy({ stopLoss: bar.close * (1 - params.stopPct / 100) });
    }
  } else if (position.side === "long" && crossover(ind.rsi, params.exitLevel)) {
    exit(); // RSI recovered above the exit level
  }
}
```

This version deliberately uses `crossunder` for "drops below". If you build the same idea with the Assistant using `below`, expect different trades. In code, the 5% stop is measured from the signal bar's close, so small differences from a visual version are normal too.

> [!WARNING]
> AI-generated code can run without errors and still be wrong. The two most dangerous failures are **silent**: a condition that never fires, and a lookahead leak that makes results look brilliant. Never trust a result from code you haven't read line by line.

## The verification checklist

Run through this for every AI-written strategy, and for your own:

| Check | How |
| --- | --- |
| Only documented API | No `strategy.*`, `close[1]`, `ta.crossover`, `import` or `fetch`. Anything not in the contract is invented |
| No lookahead | No `i + 1` or later indexes in `init` and no whole-history max, min, mean or sort. Run the **lookahead integrity test** in the Robustness tab |
| NaN handling | Every indicator value is checked with `Number.isNaN` before use, especially in negated conditions |
| Logic matches the English | `log` the first few entries and exits and compare them with the chart |
| Stops are prices | Long stops below the price, short stops above it, built from `bar.close` or ATR |
| Costs left on | Default 0.1% commission per side and 5 bps slippage, or more for your market |
| Robustness | Out-of-sample split, parameter sweep, walk-forward, monkey test, Monte Carlo |
| Honest trial count | Every variant the AI produced and you tested counts toward data-snooping |

> [!NOTE]
> Pasting your strategy into a third-party chatbot shares it with that service. If that matters to you, a local model, like the optional Ollama connection the Assistant can use, keeps your ideas on hardware you control.

## What AI can't do for you

A chatbot may say "this strategy typically has a 65% win rate" or "this works well in trending markets". Treat any such claim as **made up**. The model hasn't run a backtest. It's producing text that sounds like trading writing. AI can't tell whether an idea is profitable, whether it's overfitted, or whether it will survive costs. The Lab's report and robustness tests can give you evidence, and only live, out-of-sample trading settles it.

> [!KEY]
> Use the Assistant to turn clear English into editable visual rules, then check every comparator, especially *below* versus *crosses below*. When a chatbot writes code, paste the API contract and ask it to list its assumptions. Verify everything with the checklist (API, lookahead, NaN, logic, costs, robustness). AI speeds up the writing, but only testing tells you whether the strategy works.

```lab
{ "template": "rsi-reversion", "symbol": "INFY.NS", "source": "yahoo", "interval": "1d",
  "title": "Try it: compare a template with the Assistant's version",
  "description": "This template buys RSI(14) below 30 with a 200-SMA trend filter and exits when RSI is above 55. Run it and note the number of trades. Then open the Assistant tab, type: buy when RSI 14 drops below 30 and price is above the 200 SMA, exit when RSI rises above 70, 5% stop loss. Inspect the rules it creates, check which comparator it chose for 'drops below', run it, and compare the trade counts and results." }
```

```lab
{ "template": "code-dual-rsi", "symbol": "^NSEI", "source": "yahoo", "interval": "1d",
  "title": "Try it: review code before you trust it",
  "description": "Open this code template and go through the verification checklist line by line: documented API only, no forward indexing in init, NaN guards, position checks, stops as prices. Then run it and open the Robustness tab to run the lookahead integrity test. Use the same routine on any AI-written code you paste in." }
```

```quiz
{ "questions": [
  { "q": "You type 'buy when RSI 14 drops below 30' into the Assistant. What should you check before running the backtest?", "options": ["Nothing; the Assistant is always right", "Only the RSI period", "Whether the symbol is correct", "Whether it chose 'below' (true on every bar under 30) or 'crosses below' (true only on the bar it crosses), since they trade very differently"], "answer": 3, "explain": "'Drops below' is ambiguous. A state condition re-triggers on every bar while RSI stays low, including right after a stop-out. An event condition fires once per cross. Check and edit the generated rules." },
  { "q": "An AI-written onBar contains: buy({ stopLoss: 0.97 }). The instrument trades near 2,400. What's wrong?", "options": ["Nothing; 0.97 means 3% below", "stopLoss is an absolute price, so this sets a stop at 0.97 that will essentially never trigger. It should be something like bar.close * 0.97", "stopLoss must be an integer", "buy() doesn't accept stopLoss"], "answer": 1, "explain": "In this API, stopLoss and takeProfit are prices. A percentage stop has to be converted: bar.close * (1 − pct/100) for a long." },
  { "q": "Why should your prompt to a chatbot include the full API contract?", "options": ["Without it, models often invent functions or fall back to other platforms' syntax, like Pine Script's strategy.entry or close[1], which don't exist in the sandbox", "It makes the strategy more profitable", "The chatbot needs it to download data", "It is required by law"], "answer": 0, "explain": "Language models fill gaps with the most common patterns they've seen. Pasting the exact contract and rules (no forward indexing, NaN guards, position checks) gets you code that matches the sandbox." },
  { "q": "A chatbot tells you its strategy 'has historically returned about 25% a year with a 70% win rate'. How should you treat that claim?", "options": ["As reliable, because AI has read a lot of data", "As a conservative estimate", "As unverified text: the model hasn't backtested anything, so only the Lab's report and robustness tests give you evidence", "As accurate only for US stocks"], "answer": 2, "explain": "Language models generate plausible-sounding text and have no access to your data or a backtest engine. Performance claims from a chatbot are invented. Run the strategy, read the report, and stress-test it." }
] }
```
