---
title: Mean reversion
summary: Buying short-term weakness with RSI, Bollinger Bands and RSI(2) pullbacks, why this tends to win often but lose big occasionally, and why a trend filter matters.
minutes: 11
---

Mean reversion is the mirror image of trend following. Instead of buying strength, you **buy short-term weakness and expect price to snap back** toward a recent average. You are betting that a sharp move was an overreaction, not new information.

The two approaches can both be right on the same market, at different timescales. A market can trend over months while overshooting and correcting over days. Most mean-reversion systems live on that short timescale: they hold for a few bars, not a few months.

## Why prices might snap back

- **Liquidity provision.** When someone has to sell now (a fund meeting redemptions, a trader hitting a margin call), they accept a worse price. Buying from them is a service, and the bounce afterwards is your fee.
- **Overreaction to noise.** Short-term moves often reflect order-flow imbalances rather than real changes in value. When the imbalance clears, price drifts back.
- **Anchoring on value.** Many participants treat a recent price as "fair" and buy dips toward it, which supports prices near the average.

Notice what all three assume: that the move was *not* driven by information that permanently changed what the asset is worth. When that assumption fails, mean reversion loses badly. Most of this lesson is about that failure mode.

## The tools

### RSI

The Relative Strength Index compares average gains with average losses over $n$ bars, using Wilder's smoothing (RMA, $\alpha = 1/n$):

$$
RS = \frac{\text{RMA}_n(\text{gains})}{\text{RMA}_n(\text{losses})}, \qquad \text{RSI} = 100 - \frac{100}{1 + RS}
$$

RSI runs from 0 to 100. The classic reading is "below 30 is oversold". The `rsi-reversion` template buys when RSI(14) is below 30 and exits when it rises above 55, with a 200-SMA trend filter.

### Bollinger Bands

Bollinger Bands put a band $k$ standard deviations either side of an $n$-bar SMA (population standard deviation, defaults $n = 20$, $k = 2$):

$$
\text{upper/lower} = \text{SMA}_n \pm k\,\sigma_n, \qquad \%B = \frac{C - \text{lower}}{\text{upper} - \text{lower}}
$$

A close below the lower band means the close is more than two standard deviations below its 20-bar average. That is the same as a z-score below −2. The `bollinger-reversion` template buys on that cross and exits back at the middle band.

### RSI(2) pullbacks

Popularised by Larry Connors, this style uses a very short RSI, which swings to extremes after just two or three down days. The `rsi2-pullback` template:

- **Entry**: close above SMA 200 (the filter) **and** RSI(2) below 10 (the trigger)
- **Exit**: close above SMA 5

Holding periods are typically just a few bars, which keeps market exposure low.

## The payoff profile: win often, lose big occasionally

Mean reversion usually produces the opposite shape to trend following: **a high win rate, small average wins, and occasional large losses.** The return distribution tends to have negative skew. Here is a hypothetical 20-trade sequence, net of costs, ignoring compounding:

| Trades | Result each | Subtotal |
| --- | --- | --- |
| 16 winners | +1.5% | +24% |
| 3 ordinary losers | −2% | −6% |
| 1 gap-down loser | −12% | −12% |
| **Total** | | **+6%** |

- Win rate: 16/20 = **80%**
- Expectancy: $6\% / 20 = 0.3\%$ per trade
- Profit factor: $24 / (6 + 12) \approx 1.33$

One trade in twenty erased two-thirds of the gains: without it the total would have been +18%. That is the defining risk of the style. A strategy can feel brilliant for months, then give back much of its profit in a single gap.

The small average win also makes mean reversion **sensitive to costs**. If real-world friction were 0.1% higher per round trip than modelled, these 20 trades would lose 2% of the 6%, a third of the edge. Trend systems with large average wins are far less sensitive to the same change.

> [!WARNING]
> A high win rate feels safe, and that feeling is the danger. Before trusting a mean-reversion backtest, find its single worst trade on the Trades tab and its CVaR on the Risk tab, then imagine that loss arriving twice in a row.

## Why a trend filter helps

An oversold reading means different things in different regimes. In an uptrend, a sharp three-day drop is often a pause. In a downtrend, "oversold" can keep getting more oversold for weeks, and buying every dip means catching a falling knife.

A filter like **close above the 200-SMA** tends to remove trades in the regime where mean reversion is most dangerous. In the builder it is just a second condition in Long entry with ALL logic. The trade-offs:

- **Fewer trades**, so weaker statistics.
- **Missed bear-market rallies**, which can be sharp.
- **One more parameter** (the 200), which is one more way to overfit. Using a long, conventional value rather than a tuned one limits that risk.

Run the same rules with and without the filter. If removing it barely changes the results, it isn't doing any work, so drop it.

## Indices versus single stocks and crypto

Practitioners commonly report that short-term mean reversion has been more reliable on **broad equity indices** than on individual stocks or crypto. Treat that as a hypothesis to test, not a fact. The reasoning behind it:

- An index averages many companies, so one company's bad news is diluted. Big index moves are more often market-wide sentiment, which tends to fade.
- A single stock can gap 20% on earnings, fraud or regulation. That is information, not noise, and it may never revert.
- Crypto has had long momentum phases and sharp regime shifts, which are the conditions where "buy the dip" hurts most.

The labs below let you check this tendency on real data. Run the same template on `SPY` and on `AAPL` or `RELIANCE.NS`, and compare.

## Stops in mean reversion: the awkward trade-off

Mean reversion buys weakness, and weakness often gets a little weaker before it reverts. A tight stop therefore tends to fire on trades that would have recovered, lowering the win rate the strategy depends on. Having no stop leaves you fully exposed to the tail.

Common compromises:

- A **wide disaster stop** (for example a large ATR multiple) that only catches genuine breakdowns.
- A **time stop** through **max bars in trade**. If the bounce hasn't come within a few bars, the premise has failed, so leave.
- **Smaller position sizes**, so the occasional large loss can be survived. The [position sizing](/learn/risk-and-live-trading/position-sizing) lesson covers this.

> [!NOTE]
> Remember the engine's gap rule. If the open gaps through your stop, you are filled at the open, not at your stop price. A stop limits the damage from gradual declines, but it can't protect you from an overnight gap.

```lab
{ "template": "rsi2-pullback", "symbol": "SPY", "source": "yahoo", "interval": "1d",
  "title": "Try it: RSI(2) pullbacks on the S&P 500",
  "description": "Note the win rate and exposure on the Overview tab, then go to the Trades tab and compare the average winner with the single worst loser. On the Risk tab, check skew and CVaR. Then change the symbol to AAPL or RELIANCE.NS and re-run: does the same rule set hold up on a single stock, or do the large losses grow?" }
```

```lab
{ "template": "bollinger-reversion", "symbol": "ETHUSDT", "source": "binance", "interval": "1d",
  "title": "Try it: Bollinger reversion on Ethereum",
  "description": "This template has no trend filter. Look at the Trades tab for clusters of consecutive losses: do they line up with sustained downtrends on the price chart? Then add 'close above SMA 200' to Long entry with ALL logic, re-run, and compare max drawdown, trade count and the 95th-percentile Monte Carlo drawdown on the Risk tab." }
```

> [!KEY]
> Mean reversion tends to win often and lose rarely but heavily, and small average wins make it sensitive to costs. A trend filter removes the most dangerous regime, a time stop handles bounces that never come, and position size is your real protection against gaps. Verify on each market, and don't assume an index result carries over to single stocks or crypto.

```quiz
{ "questions": [
  { "q": "A mean-reversion backtest shows an 82% win rate and a profit factor of 1.15. What is the most important thing to check next?",
    "options": ["Whether the win rate can be pushed above 90%", "The size of the largest losses and how sensitive the profit is to slightly higher costs", "Whether RSI crossed 50 often", "The number of winning months"],
    "answer": 1,
    "explain": "A thin profit factor combined with a high win rate means small wins are barely covering occasional large losses. One extra tail loss, or slightly higher real-world friction, can wipe out the edge." },
  { "q": "Why does a 200-SMA trend filter often help a buy-the-dip strategy?",
    "options": ["It increases the number of trades", "It guarantees that every dip recovers", "It skips oversold signals in downtrends, where oversold readings tend to persist", "It removes the need for any exit rule"],
    "answer": 2,
    "explain": "In a downtrend, oversold can get more oversold. The filter keeps you to the regime where pullbacks are more often pauses. It reduces trade count, and nothing about it is guaranteed." },
  { "q": "A close crossing below the lower Bollinger Band (20, 2) is equivalent to which statement?",
    "options": ["The close is more than 2 standard deviations below its 20-bar SMA", "RSI(14) is below 30", "The 20-bar low was broken", "%B is above 1"],
    "answer": 0,
    "explain": "Lower band = SMA20 − 2σ20, so a close below it means a z-score below −2. %B would be below 0, not above 1." },
  { "q": "Your RSI(2) strategy has a 3% stop. Adding it made the win rate fall sharply and net profit drop. What best explains this?",
    "options": ["The engine applies the stop at the close only", "Stops never help any strategy", "Take-profit fills get slippage", "Mean-reversion entries often dip further before reverting, so a tight stop cuts trades that would have recovered"],
    "answer": 3,
    "explain": "Buying weakness means adverse moves straight after entry are normal. A tight stop converts many eventual winners into losers. Wider disaster stops, time stops and smaller position sizes are common alternatives. The engine checks stops intrabar against highs and lows." }
] }
```
