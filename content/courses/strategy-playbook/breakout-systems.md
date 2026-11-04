---
title: Breakout systems
summary: Range and volatility breakouts, the Turtle experiment, why most breakouts fail, and how ATR stops keep the failures small.
minutes: 11
---

A breakout system waits for price to **leave a well-defined range** and then trades in the direction of the escape. If trend following is a philosophy, a breakout is one of its most concrete triggers: "the trend has started" becomes "price just did something it hasn't done in N bars."

Breakouts are popular because the rules are objective and the risk is easy to define. Their main problem is that most of them don't follow through.

## Why breakouts might work

- **A range is a temporary agreement.** While price is trapped between support and resistance, buyers and sellers roughly agree on value. A break suggests that new information or a new imbalance has arrived.
- **Stops cluster at obvious levels.** Many traders place stops just beyond recent highs and lows. When price reaches them, those stops become market orders that push price further in the breakout direction.
- **Volatility clusters.** Quiet periods tend to be followed by quiet periods and active by active, and transitions from quiet to active often begin with a range break. This is a tendency, not a timetable.

## Two families of breakout

### Range breakouts

Go long when the close exceeds the highest high of the previous $n$ bars:

$$
C_t > \max(H_{t-n}, \dots, H_{t-1})
$$

Note the indices: the channel ends at bar $t-1$. In the builder that means comparing `close` with the Donchian `upper` output (or `highest`) **with `offset: 1`**.

> [!WARNING]
> Indicators are causal, so a Donchian channel computed at bar $t$ includes bar $t$'s own high, and a close can never exceed a high that includes itself. If you compare `close crossesAbove donchian.upper` with no offset, the condition will essentially never be true. Always compare against the previous bar's channel.

### Volatility breakouts

Instead of a fixed price level, a volatility breakout asks whether price has moved **unusually far, measured in units of recent volatility**:

$$
C_t > \text{reference}_t + k \cdot \text{ATR}_{n}
$$

The reference can be the prior close, today's open or a moving average. A **Keltner channel** (an EMA plus or minus a multiple of ATR) gives you this directly in the builder: `close crossesAbove keltner.upper`. The `code-volatility-breakout` template implements a range-expansion version with risk-based sizing. Open it in the code editor to read its exact rules.

Because the threshold scales with volatility, the same rule adapts to a quiet forex pair and to a volatile crypto pair.

## The Turtle experiment

In 1983, the commodity traders Richard Dennis and William Eckhardt argued about whether successful trading could be taught. To settle it, Dennis recruited a group of novices, trained them on a fully specified rule set and gave them money to trade. They became known as the "Turtles". The rules were later published and became the best-known breakout system in history. The core of it:

| Element | Turtle rule |
| --- | --- |
| Entry (System 1) | Break of the 20-day high (long) or 20-day low (short) |
| Exit (System 1) | Opposite 10-day breakout |
| Entry / exit (System 2) | 55-day breakout / 20-day opposite breakout |
| Volatility unit | **N**: a smoothed 20-day average true range |
| Stop | 2N from entry |
| Sizing | Position size set so that a 1N move equals 1% of account equity |
| Pyramiding | Up to 4 units in total, adding one every ½N of favourable movement |

The lasting lesson isn't the 20 or the 55. It is that the system was **complete**: entries, exits, stops and sizing were all defined in advance, and sizing was based on volatility. Many Turtles reportedly struggled to follow the rules through long losing streaks, which is a reminder that psychology is a design constraint too.

The Lab's `donchian-breakout` template is a simplified System 1: a 20-bar breakout entry, a 10-bar-low exit and a 2×ATR stop. It doesn't pyramid (the engine holds one position at a time) and it ignores the original "skip a signal after a winning breakout" filter.

## False breakouts

Most breakouts fail. Price pokes above the range, triggers the entry and falls back inside. This is not a bug you can fully engineer away. **Breakout systems have the same payoff shape as trend following**: many small losses from failed breaks, paid for by a minority that turn into large trends.

You can reduce false breakouts, but each fix has a cost:

| Fix | How | Cost |
| --- | --- | --- |
| Wait for the close | The engine already does this: signals use completed bars | Later entry |
| Longer lookback | 55 bars instead of 20 | Fewer trades, later entries |
| Volatility buffer | Keltner upper instead of raw high, or a $k \cdot \text{ATR}$ buffer in code | Misses some genuine moves |
| Volume confirmation | In code, require volume above its average, e.g. `ta.sma(data.volume, 20)` | One more parameter to overfit |
| Trend-strength filter | Require ADX above a threshold | Fewer trades, extra parameter |

The most honest fix is **sizing**. Accept that you'll suffer strings of failed breakouts, and size each trade so that a long string is survivable.

## ATR stops

The **Average True Range** measures typical bar size, including gaps:

$$
TR_t = \max\big(H_t - L_t,\; |H_t - C_{t-1}|,\; |L_t - C_{t-1}|\big), \qquad \text{ATR}_t = \text{RMA}_n(TR)
$$

An ATR stop sits a multiple of ATR from entry, so it is wide when the market is volatile and tight when it is quiet. For a breakout, that matters: a stop inside the normal noise will be hit by noise.

### Worked example: a gold breakout

Gold (`GC=F`) has spent weeks in a range. The previous bar's 20-bar high is 2,050. Today closes at 2,058, which is a breakout signal.

1. **Fill.** Tomorrow opens at 2,064 (a small gap up). With 5 bps of slippage, the fill is $2{,}064 \times 1.0005 \approx 2{,}065.03$.
2. **Stop.** ATR(14) is 30, so a 2×ATR stop sits 60 below entry: about **2,005**. Risk per unit is $60 / 2{,}065 \approx 2.9\%$ of price.
3. **Channel exit.** The 10-bar low is 1,990, below the stop, so the ATR stop is the active exit for now. As the trend develops, the 10-bar low rises and eventually becomes the tighter of the two.
4. **Cost of the gap.** You bought 15 points (half an ATR) above the breakout level. Breakouts often gap, and the next-open fill makes the backtest pay for that honestly.

If the next bar instead opens at 1,995, below the stop, the engine fills you at the open (minus slippage), not at 2,005. Gaps make real losses larger than planned.

> [!TIP]
> On the Robustness tab, sweep the channel length (for example 10 to 60). A real breakout effect should give a broad plateau of acceptable results. A single bright cell surrounded by poor ones is the "spike" optimum the report warns about.

## Practical pitfalls

- **Missing offset.** Comparing against a channel that includes the current bar, as covered above.
- **Fragile lookbacks.** If 20 bars works and 18 and 22 don't, you've found noise, not an effect.
- **Single-market evidence.** Breakout systems were traditionally run across many markets at once. One market's result is a small and possibly lucky sample.
- **Ignoring exit reasons.** If nearly every trade ends on the stop, your stop may be too tight for the market's normal volatility.

```lab
{ "template": "donchian-breakout", "symbol": "GC=F", "source": "yahoo", "interval": "1d",
  "title": "Try it: a simplified Turtle system on gold",
  "description": "Start with the Trades tab: look at the exit-reason breakdown (how many trades ended on the 2×ATR stop versus the 10-bar-low exit) and at the P&L histogram's right tail. Then go to Robustness: is the random-entry ('monkey') percentile high enough to suggest the entries beat chance, and does the parameter sweep show a plateau or a spike?" }
```

```lab
{ "template": "code-volatility-breakout", "symbol": "BTCUSDT", "source": "binance", "interval": "4h",
  "title": "Try it: a volatility breakout on Bitcoin (4h)",
  "description": "Read the code first and write down, in plain English, the entry, the exit and how position size is calculated. Run it and check the trade count and costs: 4-hour bars generate many trades, so commission and slippage matter. On the Robustness tab, check the in-sample/out-of-sample split: how much do the metrics degrade on the unseen 30%?" }
```

> [!KEY]
> Breakout systems enter when price leaves a range, either a fixed N-bar range or a volatility-scaled one. Most breakouts fail, so the strategy relies on a few large trends, just like trend following. Compare against the previous bar's channel, use ATR-based stops so noise doesn't knock you out, and size positions so you can survive the inevitable strings of false breakouts.

```quiz
{ "questions": [
  { "q": "Your builder rule is 'close crossesAbove donchian(20).upper' with no offset, and the backtest shows zero trades. Why?",
    "options": ["Donchian channels need 200 bars of warm-up", "The channel at bar t includes bar t's high, which the close can never exceed", "Breakouts only work on weekly data", "The commission is too high"],
    "answer": 1,
    "explain": "Indicators are causal and include the current bar. The upper channel is at least today's high, and the close is at most today's high. Compare against the previous bar's channel with offset 1." },
  { "q": "Which part of the Turtle rules has the most lasting relevance for you?",
    "options": ["The exact 20-day and 55-day lookbacks", "That the traders were novices", "That the system fully specified entries, exits, stops and volatility-based sizing in advance", "That it only traded commodities"],
    "answer": 2,
    "explain": "The specific numbers aren't magic. What made the system teachable and testable was its completeness, especially sizing by volatility (N) so that each position carried comparable risk." },
  { "q": "Entry fills at 150.00, ATR(14) is 4.00 and you use a 2×ATR stop. The next bar opens at 139.00. Ignoring slippage, where does the stop fill?",
    "options": ["139.00, because the open gapped through the stop", "142.00", "146.00", "150.00"],
    "answer": 0,
    "explain": "The stop is 150 − 2 × 4 = 142. The open at 139 is already below it, so the engine fills at the open, 139, and applies slippage adversely on top. Gaps can make losses larger than the stop distance suggests." },
  { "q": "A breakout system wins only 35% of its trades but has a profit factor of 1.6. What best describes this?",
    "options": ["It is broken, because most trades lose", "It must be overfitted", "It is a mean-reversion system", "A normal breakout profile: many failed breakouts paid for by a few large winners"],
    "answer": 3,
    "explain": "Failed breakouts are expected. What matters is whether the winners are large enough to outweigh them after costs. A profit factor of 1.6 says they were in this sample. Robustness checks tell you whether that is likely to persist." }
] }
```
