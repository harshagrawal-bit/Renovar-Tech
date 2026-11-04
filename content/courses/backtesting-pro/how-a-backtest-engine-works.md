---
title: How a backtest engine works
summary: Follow one trade bar by bar through the engine to see when orders fill, how stops are checked inside a bar, and why the order of those steps decides whether a backtest is honest.
minutes: 11
---

A backtest is a replay. The engine walks through history one bar at a time and asks: *what would these rules have done, knowing only what was knowable at that moment?*

Most backtesting mistakes come from the second half of that question. If the simulation lets your strategy act on a price it couldn't have seen yet, or fill at a price it couldn't have gotten, the result describes a world that never existed. This lesson opens the engine so you know exactly what happens on every bar, and so you can judge any backtest you see, including ones from other tools.

## Two ways to build a backtester

There are two basic designs.

**Vectorised.** Compute every signal for the whole history at once as arrays, then multiply a "position" array by a "returns" array. It is very fast and good for quick research. The catch: you have to remember to shift the position array by one bar. If you forget, today's signal earns today's return, which means you traded on the close before it happened. Path-dependent features are also awkward to express as array maths. Examples are a stop hit in the middle of a bar, a position sized from current equity, or "exit after 10 bars".

**Event-driven.** Loop over the bars one at a time. Keep state (cash, the open position, pending orders) and update it the way a broker would. It is slower, but it mirrors live trading, and the order of events is explicit.

| | Vectorised | Event-driven |
| --- | --- | --- |
| Speed | Very fast | Slower |
| Lookahead risk | High (one missing shift) | Lower (the future isn't in the loop) |
| Intrabar stops, sizing from equity, time exits | Awkward | Natural |
| Matches how a live bot runs | Loosely | Closely |

The Strategy Lab uses a hybrid. Indicators are computed once over the full history, like a vectorised engine, but they are **causal**: the value at bar $i$ uses only bars $\le i$. Trading decisions then run in an event loop. You get the speed of precomputed indicators with the honesty of a bar-by-bar simulation.

## The event loop, step by step

For every bar $t$ inside your chosen date window, the engine runs these four steps in this order:

```text
bar t opens ──► 1. fill orders queued at the previous close (at this bar's open)
            ──► 2. check stop-loss / take-profit against this bar's high and low
bar t closes ─► 3. evaluate your rules on the completed bar → queue new orders for bar t+1
            ──► 4. mark to market: equity = cash + quantity × close
```

**1. Pending orders fill at the open.** An order created at the close of bar $t-1$ fills at the open of bar $t$. Market fills pay slippage (default 5 bps) in the adverse direction, and every fill pays commission (default 0.1% of notional per side, plus an optional fixed fee). With slippage $s = 0.0005$:

$$
P_{\text{buy}} = O_t\,(1+s), \qquad P_{\text{sell}} = O_t\,(1-s)
$$

**2. Stops and targets are checked intrabar.** The engine uses the bar's high and low to see whether a stop-loss or take-profit price was touched. For a long position with stop $S$, a bar with open $O$ and low $L$ gives:

$$
\text{stop fill} =
\begin{cases}
O\,(1-s) & \text{if } O \le S \quad \text{(gapped through the stop)}\\
S\,(1-s) & \text{if } L \le S < O\\
\text{no fill} & \text{if } L > S
\end{cases}
$$

Take-profit orders are limit orders, so they fill at the target price with **no slippage**. If a single bar touches **both** the stop and the target, the engine assumes the **stop came first**. A daily bar doesn't tell you whether the high or the low happened first, so the engine picks the pessimistic order.

**3. Your rules run at the close.** Visual rules, or `onBar` in code, see data up to and including the bar that just closed. Any order they create waits for the next bar's open. Trailing stops are updated here too, using the highs and lows of *completed* bars only.

**4. Mark to market.** Equity is valued at the close. This point feeds the equity curve, the drawdown chart and every risk metric.

Because the entry fills at the open in step 1 and the stop is checked in step 2, a stop can trigger on the same bar the position was opened.

## A worked example

Take a simple rule: buy when a fast EMA crosses above a slow EMA, with a stop at $\text{close} - 2\times\text{ATR}$ and a take-profit at twice the stop distance. Default costs apply.

| Bar | Open | High | Low | Close | What the engine does |
| --- | --- | --- | --- | --- | --- |
| 1 | 100.00 | 102.00 | 99.00 | 101.50 | At the close the EMAs cross and ATR = 2.25. Order queued. Stop $= 101.50 - 4.50 = 97.00$, target $= 101.50 + 9.00 = 110.50$ |
| 2 | 102.00 | 104.00 | 101.00 | 103.00 | Step 1: buy fills at $102.00 \times 1.0005 = 102.051$. Step 2: low 101 > 97, stop safe. Step 4: equity marked at 103.00 |
| 3 | 100.00 | 101.00 | 96.00 | 97.50 | Step 2: low 96 ≤ 97 and the open (100) is above the stop, so the stop fills at $97.00 \times 0.9995 = 96.9515$ |

The trade's price return is $96.9515 / 102.051 - 1 \approx -5.00\%$. After 0.1% commission on each side, it comes to about $-5.19\%$.

Look at two details:

- The signal formed at a close of 101.50, but the entry was 102.051. The gap between the signal price and the fill price is real, and the engine charges it to you.
- Suppose instead that bar 3 had **opened at 95**, below the stop. The fill would be the open, $95 \times 0.9995 = 94.9525$, a price loss of about $-6.96\%$ (about $-7.14\%$ after commission). A stop is a plan, not a guarantee.

One more variation: if bar 3's high had reached 110.50 *and* its low had reached 97, the engine would record the stop, not the target.

> [!NOTE]
> Round-trip cost with the defaults is about $0.1\% + 0.1\%$ commission plus $0.05\% + 0.05\%$ slippage, or roughly **0.3% per trade** (a little less when the exit is a take-profit, which has no slippage). A strategy whose average trade earns less than that before costs cannot make money after them.

## Why "signal at close, fill at next open"?

You can't act on a closing price before it exists. The default `fillAt: "nextOpen"` respects that. The alternative `fillAt: "close"` fills on the signal bar's close. That assumes you computed the signal and traded at the same instant the final price printed. The report flags it as optimistic for that reason. Use it only to see how sensitive a strategy is to execution timing, never as your headline result.

## Other rules that shape every result

- **One position at a time.** There is no pyramiding. If the opposite direction is enabled, an opposite entry signal *reverses* the position: it closes the current trade and opens the new one.
- **Sizing.** By default each trade uses 100% of equity. Fixed cash and fixed units are also available, with fractional units optional.
- **Warm-up.** Indicators are computed on the full history, but trading only happens inside your date window. As long as at least 200 bars of history exist before the window starts, a 200-bar SMA is ready on the window's first day, so there is no dead zone.
- **End of window.** A trade still open on the last bar is closed at the last close with exit reason `end`. If many trades end that way, the strategy's exits aren't doing much.
- **Benchmark.** Buy & hold of the same instrument over the same window, with no costs. It's a deliberately tough comparison.
- **No repainting.** Bars that are still forming are dropped, so a result never changes after the fact because a live bar moved.

## Practical pitfalls

- **Intrabar order is unknowable on daily bars.** Strategies with tight stops *and* tight targets live in this blind spot. If many trades touch both levels in one bar, test on a shorter interval to see what really happened first.
- **Gaps make stops leaky.** Individual stocks gap on earnings and news. Index ETFs gap less, and crypto trades around the clock but can still move sharply between bars. Look at the worst losses in the Trades tab, not just the stop distance you set.
- **Tight stops in thin markets.** A 5 bps slippage assumption is reasonable for liquid instruments. It can be far too kind for small caps or illiquid pairs, so raise it in the settings when in doubt.

> [!KEY]
> The engine fills orders at the next open, checks stops against each bar's high and low (gaps fill at the open, stop assumed before target), runs your rules at the close, and values equity at the close. Every honest backtest follows some version of this order. When a backtest looks too good, check the order of events first.

```lab
{ "template": "donchian-breakout", "symbol": "BTCUSDT", "source": "binance", "interval": "1d",
  "title": "Try it: watch the engine's fill rules on a breakout system",
  "description": "Run the Donchian breakout and open the Trades tab. Pick a few trades and compare the entry price with the open of the bar after the breakout. Then look at the exit-reason breakdown: how many trades ended on the 2×ATR stop and how many on the 10-bar-low exit? For stop exits that lost more than the stop distance, look for a gap at that bar's open." }
```

```quiz
{ "questions": [
  { "q": "With default settings, your rule fires at the close of Tuesday's daily bar. When is the order filled?", "options": ["At Tuesday's close", "At Wednesday's open", "At Wednesday's close", "At Tuesday's high"], "answer": 1, "explain": "Signals are evaluated at the close and filled at the next bar's open (fillAt: nextOpen). You can't trade on a close before it exists. Filling at the signal bar's close is an optional, flagged-as-optimistic setting." },
  { "q": "You are long with a stop at 50. The next bar opens at 48 and trades down to 47. Ignoring slippage, where does the stop fill?", "options": ["50, the stop price", "47, the bar's low", "48, the bar's open", "It doesn't fill, because the price never traded at 50"], "answer": 2, "explain": "When the open gaps through the stop, the engine fills at the open, because that is the first price available. Stops limit losses in normal trading but can't protect you from a gap." },
  { "q": "A single daily bar touches both your take-profit and your stop-loss. What does the engine record?", "options": ["The take-profit, because it is a limit order", "The average of the two prices", "The bar's close", "The stop-loss, because it can't know which came first and assumes the worse case"], "answer": 3, "explain": "OHLC bars don't reveal whether the high or the low came first, so the engine assumes the stop was hit first. This deliberately pessimistic assumption keeps results honest." },
  { "q": "What is the most common way a simple vectorised backtest produces impossible results?", "options": ["Forgetting to shift positions by one bar, so today's signal earns today's return", "Running too slowly to finish", "Using too many indicators", "Computing indicators on the full history"], "answer": 0, "explain": "In a vectorised engine, the position you hold today must come from yesterday's signal. Without the one-bar shift, the strategy 'trades' on information from the same bar's close. That is lookahead bias, and it can make almost any rule look brilliant. Computing indicators on the full history is fine as long as each value only uses past bars, which is how the Lab's indicators work." }
] }
```
