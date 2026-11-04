---
title: Trend following
summary: Why prices sometimes keep moving in one direction, how MA crossovers, Donchian channels and Supertrend try to capture that, and the lopsided payoff you sign up for.
minutes: 11
---

Trend following is the simplest systematic idea there is: **buy what has been going up, sell what has been going down, and stay with it until it stops.** You don't predict tops or bottoms. You accept being late at both ends in exchange for catching the middle of large moves.

It sounds too simple to work. Whether it works on a given market is exactly what you will test. First, though, it helps to understand why trends might exist at all, because a strategy without a reason is just a pattern you found in noise.

## Why trends might exist

Markets are not perfectly efficient at absorbing information, and the inefficiencies tend to push in one direction for a while.

- **Underreaction.** Investors anchor on old prices and update their views slowly. Good news gets priced in over weeks rather than minutes, so the price drifts in the direction of the news.
- **Herding and overreaction.** Once a move is visible, late buyers chase it. Rising prices attract attention, attention attracts money, and money moves prices further.
- **The disposition effect.** People sell winners too early to lock in gains and hold losers hoping to get even. Both habits slow the price's adjustment to new information.
- **Slow flows.** Pension funds rebalance gradually, central-bank cycles last for years, and new mine or oil-field supply takes a long time to arrive. Large players can't move their size in a day.
- **Forced selling.** Margin calls and risk limits make losers sell into falling markets, which pushes prices further down.

Academic research on "time-series momentum" has documented trend persistence across many futures markets over long histories. It has also documented long stretches of poor performance. Both facts matter to you.

## The three classic tools

### Moving-average crossovers

A moving average smooths price. A crossover system goes long when a fast average crosses above a slow one and exits (or reverses) on the opposite cross.

$$
\text{SMA}_t = \frac{1}{n}\sum_{i=0}^{n-1} C_{t-i}
\qquad
\text{EMA}_t = \alpha\, C_t + (1-\alpha)\,\text{EMA}_{t-1},\quad \alpha = \frac{2}{n+1}
$$

The price of smoothness is **lag**. An $n$-bar SMA is centred $\frac{n-1}{2}$ bars in the past, so a 200-SMA "lives" about 100 bars behind the market. That is why the famous 50/200 golden cross often fires long after a bottom. An EMA weights recent bars more heavily ($\alpha \approx 0.154$ for a 12-EMA), so it reacts faster, at the cost of more false signals.

### Donchian channels

The Donchian channel tracks the highest high and lowest low of the last $n$ bars:

$$
U_t = \max(H_{t-n+1}, \dots, H_t) \qquad L_t = \min(L_{t-n+1}, \dots, L_t)
$$

A close above the prior bar's upper channel is a new $n$-bar high, which is the most literal definition of "the trend is up". This is the basis of the Turtle system you will meet in [Breakout systems](/learn/strategy-playbook/breakout-systems).

### Supertrend

Supertrend draws a line a fixed number of ATRs from the bar's midpoint ($\text{hl2}$):

$$
\text{band}_{\text{upper}} = \text{hl2} + m \cdot \text{ATR}_n \qquad \text{band}_{\text{lower}} = \text{hl2} - m \cdot \text{ATR}_n
$$

In an uptrend the lower band acts as a trailing line that can only ratchet up. When the close falls through it, the direction flips to −1 and the upper band takes over. The defaults are $n = 10$ and $m = 3$. Because the distance is measured in ATRs, the line automatically sits further away in volatile markets.

## The payoff profile: lose often, win big

Trend following has a recognisable shape. **Most trades are small losses or small wins, and a few large winners pay for everything.** Win rates below 50% are common. That is fine, as long as the average winner is several times the average loser.

Here is a hypothetical ten-trade sequence. The numbers are for illustration and we ignore compounding.

| Trades | Result each | Subtotal |
| --- | --- | --- |
| 6 losers | −2% | −12% |
| 3 small winners | +3% | +9% |
| 1 big winner | +25% | +25% |
| **Total** | | **+22%** |

- Win rate: 4/10 = **40%**
- Average win: 34/4 = 8.5%. Average loss: 2%. The payoff ratio is 4.25.
- Expectancy per trade: $0.4 \times 8.5\% - 0.6 \times 2\% = 2.2\%$
- Profit factor: $34 / 12 \approx 2.83$

Now remove the one big winner. The other nine trades sum to **−3%**. The whole result rests on a single trade. That is not a flaw in the example. It is how trend following works, and it has two consequences.

1. **Never cap the right tail casually.** Add a fixed +10% take-profit to this sequence and the big winner becomes +10%, so the total falls from +22% to +7%. Targets suit mean reversion. In trend following they usually cut off the trades that matter.
2. **Missing one trade can ruin a year.** If you override the system and skip the signal that becomes the big winner, you keep all the losses and none of the payoff.

> [!WARNING]
> Don't judge a trend system by its win rate. A 35% win rate with a profit factor well above 1 can be healthy, while a 70% win rate can hide a disaster. Look at expectancy, profit factor and the size of the largest winners relative to the average loss.

## Whipsaw: the cost of being in the game

In a sideways market, averages tangle and crossovers fire back and forth. Each false signal costs the default round-trip friction (about 0.1% commission plus 0.05% slippage per side, so roughly 0.3%) **plus** the adverse price move caused by the lag. Five whipsaws that lose 2% each cost roughly 10% over a few months, and nothing in the rules can tell you in advance which crossover is real.

Every parameter choice trades whipsaw against lag:

| Faster settings (e.g. EMA 12/26, Supertrend mult 2) | Slower settings (e.g. SMA 50/200, Supertrend mult 4) |
| --- | --- |
| Earlier entries, earlier exits | Later entries, more profit given back at the end |
| More trades, more whipsaw, higher costs | Fewer trades, fewer false signals |
| Larger sample, so statistics are more reliable | Small sample: a 50/200 cross may trade only a handful of times per decade |

There is no free setting. Choose based on the market's character and your cost budget, then confirm on the Robustness tab that nearby parameters behave similarly.

## Practical pitfalls

- **Testing on one great trend.** A backtest window that happens to contain one huge bull run makes almost any trend system look brilliant. Check the Returns tab for how evenly the gains spread across years.
- **Too few trades.** Slow crossovers on daily bars can produce single-digit trade counts. No statistic computed from eight trades means much.
- **Long-only in a falling market.** A long-only trend system simply sits in cash during downtrends. That protects capital but earns nothing. Whether to enable shorts is a separate decision with its own risks.
- **Comparing exposure-blind.** A trend system invested 50% of the time with lower drawdowns is a different product from buy and hold, not just a worse or better one. Check exposure on the Overview tab.

> [!TIP]
> On the Trades tab, find the three largest winning trades. Then ask: if those three had been half as large, would the strategy still beat its costs? That tells you how dependent you are on the right tail.

```lab
{ "template": "sma-crossover", "symbol": "^NSEI", "source": "yahoo", "interval": "1d",
  "title": "Try it: the Golden Cross on the NIFTY 50",
  "description": "Run the 50/200 crossover and check the trade count on the Overview tab first: how many decisions is the result really based on? Then open the Trades tab and compare the largest winner with the average loser. Finally look at the drawdown chart: does the strategy avoid the deepest buy-and-hold drawdowns, and what does it give up in strong recoveries?" }
```

```lab
{ "template": "supertrend-trend", "symbol": "BTCUSDT", "source": "binance", "interval": "1d",
  "title": "Try it: Supertrend on Bitcoin",
  "description": "Supertrend flips between long and short. On the Trades tab, look at the P&L histogram: is it skewed, with many small losses and a long right tail? Check the win/loss streaks to see how long the whipsaw periods lasted. On the Robustness tab, sweep the multiplier and see whether results change smoothly or collapse at nearby values." }
```

> [!KEY]
> Trend following accepts many small losses and late entries in exchange for occasional large winners. Judge it by expectancy and profit factor, not win rate. Protect the right tail rather than capping it, and expect whipsaw in sideways markets as the ongoing cost of the approach.

```quiz
{ "questions": [
  { "q": "A trend system has a 38% win rate. What else do you need to know to tell whether it has an edge?",
    "options": ["Nothing: below 50% means it loses money", "The ratio of average win to average loss, net of costs", "Only the number of trades", "The RSI value at each entry"],
    "answer": 1,
    "explain": "Expectancy = W × average win − (1 − W) × average loss. With W = 0.38, an average win more than about 1.6× the average loss makes expectancy positive before costs. Win rate alone tells you nothing about profitability." },
  { "q": "Why does a 50/200 SMA crossover usually signal well after a market bottom?",
    "options": ["The engine delays signals by one bar", "SMAs ignore the close price", "A 200-bar SMA is centred about 100 bars in the past, so it reacts slowly", "Crossovers only work on weekly data"],
    "answer": 2,
    "explain": "An n-bar SMA lags by about (n − 1)/2 bars. The slow average must turn up before the cross can happen, which takes a long time with n = 200. The next-open fill adds only one bar of delay." },
  { "q": "In the ten-trade example, adding a fixed +10% take-profit changed the total from +22% to +7%. What general lesson does this illustrate?",
    "options": ["Take-profits always improve risk-adjusted returns", "Take-profits increase whipsaw", "The engine applies slippage to take-profit fills", "Capping winners can remove the few large trades that a trend system depends on"],
    "answer": 3,
    "explain": "Trend following earns most of its profit from a few outsized winners. A fixed target turns those into ordinary winners while leaving the losers untouched. (In the engine, take-profit limit fills actually get no slippage.)" },
  { "q": "You switch from EMA 12/26 to SMA 50/200 on the same market. Which change should you most expect?",
    "options": ["Fewer trades, fewer false signals, and more profit given back before exits", "More trades and more whipsaw", "A higher win rate guaranteed", "No change, because both are moving averages"],
    "answer": 0,
    "explain": "Slower averages filter more noise, so there are fewer trades and fewer whipsaws, but they react later at both ends. Fewer trades also means weaker statistical evidence. Nothing is guaranteed: verify it in the Lab." }
] }
```
