---
title: The anatomy of a strategy
summary: Every systematic strategy has five parts (market, entry, exit, filter, risk and sizing), and each one maps to a specific place in the Strategy Lab.
minutes: 10
---

A trading idea such as "buy strength in tech stocks" is not yet a strategy. A strategy is a set of rules complete enough that two people who read it would place exactly the same trades, at the same prices, on the same days. Anything less leaves gaps that you will fill with judgement in the moment, and judgement in the moment is what systematic trading tries to remove.

The test is simple. If a computer can't execute your rules without asking you a question, they aren't finished.

## The five parts

Every complete strategy answers five questions. Leave any one of them out and the backtest will either fail to run or quietly answer it for you with a default.

| Part | Question it answers | Where it lives in the Strategy Lab |
| --- | --- | --- |
| **Market** (universe) | What do I trade, on which bar size, over which dates? | Market picker: symbol, data source, interval, date window |
| **Entry** | When exactly do I open a position? | **Long entry** / **Short entry** rule groups |
| **Exit** | When exactly do I close it? | **Long exit** / **Short exit** rule groups, plus the Risk panel |
| **Filter** | When should I *not* act on an entry signal? | Extra conditions inside an entry group, combined with ALL |
| **Risk & sizing** | How much do I trade, and what is the most I accept losing? | **Risk panel** (stop loss, take profit, trailing stop, max bars in trade) and settings (sizing, costs, direction) |

### 1. Market

The market is a design decision, not a backdrop. The same rules can behave very differently on `SPY`, `RELIANCE.NS` and `BTCUSDT`, because volatility, trading hours, costs and the typical length of trends all differ.

The interval matters as much as the symbol. Shorter bars mean more trades, so costs matter more, and less history: Yahoo keeps only about 60 days of `15m` and `5m` data and roughly two years of `1h`. A five-minute strategy tested on 60 days has seen one market regime at most. Daily bars go back decades and cover many regimes.

### 2. Entry

An entry rule is one or more **conditions**. Each condition compares a left operand to a right operand:

- **Operands** are a price field (`close`, `high`, `hl2`…), an indicator (`sma`, `rsi`, `supertrend`…, optionally a specific output such as the lower Bollinger band) or a fixed value such as `30`. Any operand can take an `offset` to look back N bars.
- **Comparators** are `crossesAbove`, `crossesBelow`, `above`, `below`, `rising` and `falling`. For `rising` and `falling`, the right side is a number N, and the condition asks whether the left operand is higher (or lower) now than it was N bars ago.

Learn the difference between an **event** and a **state**. `EMA 12 crossesAbove EMA 26` is an event: it is true on one bar only. `EMA 12 above EMA 26` is a state: it stays true for weeks. If you use a state as your entry and your stop takes you out, the entry is probably still true on the next bar, so you are straight back in. Sometimes that is what you want, but often it isn't.

### 3. Exit

Every position needs a way out. In the Lab you have two kinds:

- **Signal exits**: the **Long exit** / **Short exit** rule groups, evaluated at each bar's close like entries.
- **Risk exits**: the Risk panel's stop loss, take profit, trailing stop and **max bars in trade** (a time stop). Stops and targets are checked *intrabar* against the bar's high and low, so they can trigger before the close.

The [exits and stops](/learn/strategy-playbook/exits-and-stops) lesson covers these in depth. For now, note that a strategy with no exit at all only closes at the end of the test window, with exit reason `end`. That is a buy-and-hold with extra steps.

### 4. Filter

A filter is a condition that does not create a signal by itself but has to be true for an entry to count. The classic one is **close above the 200-period SMA**: you take buy signals only while the long-term trend is up. In the builder, a filter is just another condition in the entry group, with the group's logic set to **ALL**, so every condition must hold at once.

### 5. Risk and sizing

This part decides how much you make or lose on each trade. It has two layers:

- **Per trade, in the Risk panel.** Stop loss as a percent or an ATR multiple. Take profit as a percent, an ATR multiple or `rr`, a multiple of the stop distance. A trailing stop. A maximum number of bars in the trade.
- **Account level, in settings.** Sizing mode (`% of equity`, which is the default at 100%, fixed cash or fixed units), commission (default 0.1% per side), slippage (default 5 bps), fill timing and direction (`long`, `short` or `both`).

The engine holds **one position at a time**. If the short direction is enabled, an opposite entry signal reverses the position instead of adding to it.

## Translating a written strategy into the builder

Here is a strategy written the way you might jot it down:

> Trade QQQ on daily bars. Buy when the 12-EMA crosses above the 26-EMA, but only while the close is above the 200-SMA. Sell when the 12-EMA crosses back below the 26-EMA. Protect each trade with a trailing stop of 2×ATR(14), and never hold longer than 60 bars. Long only, fully invested.

And here is the same strategy as the Lab stores it:

```json
{
  "longEntry": { "logic": "all", "conditions": [
    { "id": "c1", "left": { "kind": "indicator", "id": "ema", "params": { "period": 12 } },
      "op": "crossesAbove",
      "right": { "kind": "indicator", "id": "ema", "params": { "period": 26 } } },
    { "id": "c2", "left": { "kind": "price", "field": "close" },
      "op": "above",
      "right": { "kind": "indicator", "id": "sma", "params": { "period": 200 } } }
  ] },
  "longExit": { "logic": "any", "conditions": [
    { "id": "c3", "left": { "kind": "indicator", "id": "ema", "params": { "period": 12 } },
      "op": "crossesBelow",
      "right": { "kind": "indicator", "id": "ema", "params": { "period": 26 } } }
  ] },
  "shortEntry": { "logic": "any", "conditions": [] },
  "shortExit": { "logic": "any", "conditions": [] },
  "risk": { "trailingStop": { "type": "atr", "value": 2, "atrPeriod": 14 }, "maxBarsInTrade": 60 }
}
```

Notice how the parts separate. Condition `c1` is the trigger (an event), `c2` is the filter (a state), and ALL joins them. The exit group uses ANY, so adding a second exit reason later would mean "exit if either happens". Market, sizing and direction (`long`) live in settings, not in this object.

## Worked example: from signal to fill

Suppose that on Monday the 12-EMA crosses above the 26-EMA, QQQ closes at 500.00 and the close is above the 200-SMA. Both conditions are true at Monday's close, so the engine records a signal. It does **not** fill at 500.00. It fills at Tuesday's open.

- Tuesday opens at 501.20. Slippage of 5 bps is applied against you: $501.20 \times 1.0005 = 501.45$.
- With 10,000 of equity at 100% sizing, commission at 0.1% of notional is about 10.

Four days later, an exit signal fires at Friday's close and the following Monday opens at 498.00. The sell fills at $498.00 \times 0.9995 = 497.75$.

$$
\frac{497.75}{501.45} - 1 \approx -0.74\%
$$

Subtract roughly 0.2% for the two commissions and the trade loses about **0.94%**, even though the open-to-open price move was only $498.00 / 501.20 - 1 \approx -0.64\%$. Costs turned a small loss into a larger one. Over hundreds of trades, that gap decides whether a strategy is viable.

> [!NOTE]
> Filling at the next open is deliberate. When a bar closes, you can't also trade at that same close using information you only had once it finished. The optional `fillAt: "close"` setting does exactly that, and the report flags it as optimistic.

## Common pitfalls

- **Ambiguous rules.** "Buy when RSI is low" is not a rule. "Buy when RSI(14) crosses below 30" is.
- **State entries that re-trigger.** A stop or time exit followed by an instant re-entry on the next bar usually means you used `above` where you meant `crossesAbove`.
- **Warm-up starvation.** Indicators return `NaN` until they have enough bars, and a condition on `NaN` is false. A 200-SMA filter on a recently listed stock blocks every trade until 200 bars exist.
- **Forgetting direction.** Rules in the Short entry group do nothing while direction is set to `long`.
- **Too many conditions.** Every extra condition is another way to fit noise. The [regime filters](/learn/strategy-playbook/regime-filters-and-confluence) lesson explains why.

> [!TIP]
> Before you run any backtest, write your strategy as five lines, one per part. If you can't fill in a line, you've found the gap in your design before it costs you anything.

```lab
{ "template": "ema-crossover", "symbol": "QQQ", "source": "yahoo", "interval": "1d",
  "title": "Try it: take apart the EMA 12/26 Trend template",
  "description": "Open the visual builder and label each of the five parts: which rule group holds the entry, which the exit, and what the Risk panel adds (a 2×ATR trailing stop). The template has no filter, so after one run add a 'close above SMA 200' condition to Long entry with ALL logic and run again. On the Trades tab, compare the exit-reason breakdown between the two runs: how many trades ended on the crossover signal and how many on the trailing stop?" }
```

> [!KEY]
> A strategy is complete only when market, entry, exit, filter, and risk and sizing are all specified unambiguously. In the Lab, entries and exits are rule groups evaluated at the bar's close and filled at the next open. Stops and targets live in the Risk panel and are checked intrabar.

```quiz
{ "questions": [
  { "q": "You set Long entry to 'close above SMA 50' and add a 5% stop loss. After a stop-out, the strategy re-enters on the very next bar. What is the most likely cause?",
    "options": ["The stop loss is too tight", "'above' is a state that is still true after the stop, so the entry fires again", "The engine allows pyramiding", "The SMA has a warm-up period"],
    "answer": 1,
    "explain": "'above' stays true for as long as price is above the average, so once you are flat again the entry condition is immediately satisfied. Use an event such as crossesAbove if you want one entry per signal. The engine never pyramids: it holds one position at a time." },
  { "q": "A signal fires at Wednesday's close of 100.00, Thursday opens at 101.00, and you use default settings. Roughly where is the buy filled?",
    "options": ["100.00", "100.05", "101.00", "101.05"],
    "answer": 3,
    "explain": "By default signals fill at the next bar's open (101.00), and 5 bps of slippage is applied against you: 101.00 × 1.0005 ≈ 101.05. Commission (0.1% of notional) is charged on top, separately from the fill price." },
  { "q": "In the builder, how do you make 'close above SMA 200' act as a filter on an RSI entry signal?",
    "options": ["Put both conditions in Long entry with ALL logic", "Put both conditions in Long entry with ANY logic", "Put the SMA condition in Long exit", "Add the SMA condition to the Risk panel"],
    "answer": 0,
    "explain": "A filter must be true at the same time as the trigger, which is what ALL means. With ANY, either condition alone would open a trade, so the 'filter' would generate entries by itself." },
  { "q": "Which of these is a design decision about the strategy's market, not its rules?",
    "options": ["Using a 2×ATR trailing stop", "Requiring RSI(2) below 10", "Testing on 15-minute bars, which limits history to about 60 days", "Exiting after 20 bars"],
    "answer": 2,
    "explain": "The symbol, interval and date window are the market part of the strategy. Choosing 15-minute bars also limits you to roughly 60 days of Yahoo data, which is a short and possibly unrepresentative sample." }
] }
```
