---
title: Exits and stops
summary: Signal exits, stops, targets, trailing stops and time stops, how the engine fills each one, and how your exits shape a strategy's payoff.
minutes: 12
---

Traders spend most of their time on entries, but **exits decide the shape of your returns**. Take one entry rule and pair it with a tight target, a wide trailing stop or a five-bar time limit, and you get three different strategies with three different win rates, payoff ratios and drawdowns.

This lesson covers the exit types the Lab offers, the exact way the engine fills each one, and how to choose between them without fooling yourself.

## The ways out of a trade

| Exit type | Where you set it | When it's checked | How it fills | Slippage |
| --- | --- | --- | --- | --- |
| **Signal exit** | Long exit / Short exit rule groups | At the bar's close | Next bar's open | Yes |
| **Stop loss** | Risk panel: `percent` or `atr` | Intrabar, against the bar's low (longs) or high (shorts) | At the stop price, or at the open if price gapped through it | Yes |
| **Take profit** | Risk panel: `percent`, `atr` or `rr` | Intrabar, against the bar's high (longs) or low (shorts) | At the target (a limit order) | No |
| **Trailing stop** | Risk panel: `percent` or `atr` | Intrabar, at a level that ratchets on completed bars | Like a stop loss | Yes |
| **Time stop** | Risk panel: max bars in trade | By bars held | Closed at market once that many bars have passed | Yes (market exit) |

Each exit encodes a different belief:

- A **signal exit** says "my reason for being in this trade has gone."
- A **stop loss** says "if price gets here, I was wrong."
- A **take profit** says "this move has a natural size, and I'll take it."
- A **trailing stop** says "I don't know how far this will run, but I won't give back more than X."
- A **time stop** says "if it hasn't worked by now, the premise has expired."

Mixing them is normal. A trend system might use a signal exit plus a wide trailing stop. A mean-reversion system might use a signal exit plus a time stop and a disaster stop.

## Percent stops versus ATR stops

A **percent stop** sits a fixed fraction from entry. An **ATR stop** sits a multiple of the Average True Range from entry:

$$
\text{stop}_{\%} = P_{\text{entry}}\,(1 - p) \qquad \text{stop}_{\text{ATR}} = P_{\text{entry}} - k \cdot \text{ATR}_n
$$

The difference matters across markets. Take, for illustration, an index whose daily ATR is about 1% of price and a crypto pair whose daily ATR is about 4%. A 3% stop is three ATRs away on the index, which is comfortably outside normal noise. On the crypto pair it is only 0.75 ATR, so ordinary daily fluctuation will hit it constantly.

ATR stops adapt automatically: the same "2×ATR" rule is wide in volatile markets and tight in quiet ones. Percent stops are simpler to reason about and suit cases where your risk budget really is a fixed price distance.

## Trailing stops

A trailing stop follows price in your favour and never moves back. For a long position with a percent trail, the stop is a fixed percentage below the highest high reached since entry. The engine ratchets it using the highs and lows of **completed bars only**.

### Worked example

You buy at 100 with a 3% trailing stop. The completed bars since entry reached highs of 104, 108 and 107, so the stop is now $108 \times 0.97 = 104.76$.

The current bar spikes to 112 and then falls to a low of 104. The stop is still **104.76**, based on completed bars, so the low of 104 hits it and you exit at 104.76 less slippage. The engine does not assume the 112 came before the 104. A daily bar doesn't tell you the order of its high and low, and assuming the favourable order would be optimistic. Had the bar's low stayed above 104.76, the bar would have completed with a new high of 112, and the stop for the next bar would have ratcheted to $112 \times 0.97 = 108.64$.

Trailing stops suit trend following because they let winners run while locking in part of the gain. The cost is that you always give back the trail distance at the end of a trend. Too tight and you get shaken out of good trends. Too loose and you give back too much.

## Risk–reward and the `rr` target

The `rr` take-profit sets the target as a multiple of the stop distance:

$$
\text{target} = P_{\text{entry}} + R \cdot (P_{\text{entry}} - \text{stop})
$$

`rr` needs a stop loss, because the stop distance is what it multiplies. With a fixed $R$, the win rate you need just to break even (before costs) is:

$$
W_{\text{breakeven}} = \frac{1}{1 + R}
$$

| $R$ (reward : risk) | Breakeven win rate |
| --- | --- |
| 1 | 50.0% |
| 1.5 | 40.0% |
| 2 | 33.3% |
| 3 | 25.0% |

**Costs raise the bar.** Enter at 100 with a 5% stop (95) and $R = 2$ (target 110), using default costs:

- Entry fills at $100 \times 1.0005 = 100.05$.
- A win fills at 110 with no slippage (limit order). After about 0.2% total commission, it is worth about **+9.7%**.
- A loss fills at $95 \times 0.9995 \approx 94.95$ (stop slippage). After commission, it costs about **−5.3%**.

Breakeven is now $5.3 / (9.7 + 5.3) \approx 35\%$, not 33.3%. The tighter the stop, the larger costs are relative to $R$, and the bigger this gap becomes.

## How the engine handles the awkward cases

Two situations trip up naive backtests. The engine handles both conservatively.

**1. Stop and target touched in the same bar.** Entry 100, stop 95, target 110. The next bar opens at 101, reaches a high of 111 and a low of 94. Both levels were touched and the bar doesn't reveal which came first. The engine **assumes the stop was hit first** and fills at $95 \times 0.9995 \approx 94.95$. Wide-range bars therefore count against you, and strategies with both tight stops and nearby targets will show some losses that might have been wins in reality.

**2. Gaps through the stop.** Same trade, but the next bar opens at 92, below the 95 stop. You can't sell at a price the market never traded, so the engine **fills at the open**: $92 \times 0.9995 \approx 91.95$. Your planned 5% loss became about 8%. Overnight news, earnings and weekend crypto moves all produce gaps like this.

> [!WARNING]
> `fillAt: "close"` lets signal entries and exits fill on the signal bar's close. That close is the very price used to compute the signal, so the report flags the setting as optimistic. Keep the default next-open fill when you judge whether exits work.

## Reading MAE and MFE

The Trades tab lists two excursions for every trade:

- **MAE** (maximum adverse excursion): the worst unrealised loss during the trade.
- **MFE** (maximum favourable excursion): the best unrealised gain during the trade.

They are diagnostics for your exits:

- Winners that routinely suffered an MAE close to your stop distance suggest the stop sits inside normal noise.
- Losers that showed a large MFE before reversing suggest a trailing stop or a target might capture gains you currently give back.
- Winners whose final P&L is far below their MFE mean your exit is slow.

> [!TIP]
> Treat MAE and MFE as hypotheses, not settings to optimise. If you set your stop "just beyond the worst MAE of any winner", you have fitted the stop to this exact sample. Pick a conventional ATR multiple, then check that nearby values behave similarly in the Robustness sweep.

## Practical pitfalls

- **Targets on trend systems** cap the right tail that pays for all the losers.
- **Tight stops on mean-reversion systems** cut trades that would have recovered.
- **Stops measured in percent across very different markets** behave inconsistently. ATR scales them.
- **Ignoring the exit-reason breakdown.** If 80% of trades end on the stop, the stop is effectively your strategy.
- **Forgetting the gap rule.** A stop caps gradual losses, not gaps. Position size is the only defence against gaps.

```lab
{ "template": "code-ema-atr", "symbol": "AAPL", "source": "yahoo", "interval": "1d",
  "title": "Try it: ATR stops on Apple, written in code",
  "description": "Read how the template passes a stopLoss price to buy(). Run it and open the Trades tab: check the exit-reason breakdown and compare MAE with final P&L for the winners. Then change the ATR multiplier (e.g. from 2 to 1 and to 3) or sweep it on the Robustness tab. Watch how win rate, average loss and max drawdown move together as the stop gets tighter or looser." }
```

```lab
{ "template": "rsi2-pullback", "symbol": "^NSEI", "source": "yahoo", "interval": "1d",
  "title": "Try it: add a time stop to an RSI(2) pullback on the NIFTY 50",
  "description": "Run the template and note the average bars held on the Trades tab. Then set Max bars in trade to 5 in the Risk panel and re-run. How many trades now end on the time limit, and did the worst losses shrink? Try a 3×ATR stop loss as well and compare the win rate with and without it." }
```

> [!KEY]
> Exits shape the payoff profile more than entries do. Signal exits fill at the next open, while stops and targets trigger intrabar. Gaps fill at the open, a bar that touches both stop and target counts as a stop, and only stop fills pay slippage. Choose exits that match your strategy's belief, scale stops with ATR across markets, and remember that costs raise the win rate you need for any risk–reward ratio.

```quiz
{ "questions": [
  { "q": "Entry at 50, stop at 48, target at 54. The next bar has open 50.5, high 54.2 and low 47.8. What does the engine record?",
    "options": ["A win at 54", "A loss at the stop (48 less slippage), because a bar touching both levels is treated as a stop", "A win at the close", "No exit, because the close is between the levels"],
    "answer": 1,
    "explain": "Both levels were touched in one bar, and the engine conservatively assumes the stop came first. Stop fills get slippage, so the fill is slightly below 48." },
  { "q": "With an rr take-profit of 3, what win rate do you need to break even before costs?",
    "options": ["33.3%", "75%", "50%", "25%"],
    "answer": 3,
    "explain": "Breakeven W = 1 / (1 + R) = 1 / 4 = 25%. Costs push the real breakeven a little higher, especially when stops are tight." },
  { "q": "Why does the engine ratchet trailing stops using completed bars only?",
    "options": ["Because a bar's high and low order is unknown, and using the current bar's high could assume a favourable sequence that may not have happened", "To reduce computation time", "Because trailing stops only work on weekly data", "To avoid paying commission"],
    "answer": 0,
    "explain": "If the stop moved up to the current bar's high and then checked that bar's low, it would assume the high came first. Using completed bars avoids that hidden optimism." },
  { "q": "A strategy uses a 2% stop. Long position, stop at 98, and the next bar opens at 95 after bad news. Roughly where is the exit before costs, and what is the lesson?",
    "options": ["98: the stop guarantees the price", "96.5: the midpoint", "95: gaps fill at the open, so stops cannot cap gap losses and sizing must account for them", "The trade stays open until the close"],
    "answer": 2,
    "explain": "The market never traded at 98, so the engine fills at the open (95) with slippage on top. A stop limits gradual losses, but gap risk is controlled only through position size." }
] }
```
