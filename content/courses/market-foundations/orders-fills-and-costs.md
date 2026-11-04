---
title: Orders, fills and costs
summary: Market, limit and stop orders, the bid-ask spread, slippage and commission, and why a 0.30% round trip can quietly destroy a high-turnover strategy.
minutes: 11
---

## Three basic order types

A signal says *what* you want. An order says *how* you want it executed. Three order types cover almost everything you'll need.

| Order | Instruction | Certain about | Uncertain about |
| --- | --- | --- | --- |
| **Market** | Fill now at the best available price | Getting filled | The exact price |
| **Limit** | Fill only at my price or better | The worst price you'll get | Whether you get filled at all |
| **Stop** | When price trades through my level, send a market order | That it triggers at the level | The fill price, especially after a gap |

Typical uses:

- **Market orders** for entries and signal-based exits when getting in matters more than a few basis points.
- **Limit orders** for take-profit targets: "sell if price reaches 110".
- **Stop orders** for stop-losses ("sell if price falls to 95") and for breakout entries ("buy if price rises through 120").

A **stop-limit** order combines the two: once triggered it becomes a limit order. It protects the price but can leave you unfilled exactly when you most wanted out.

## The bid-ask spread

At any moment there are two prices, not one. The **bid** is the highest price someone is willing to pay; the **ask** (or offer) is the lowest price someone is willing to sell at. The gap between them is the **spread**, and the **mid** is halfway between.

A market buy pays the ask; a market sell receives the bid. If the bid is 99.98 and the ask is 100.02, the spread is 0.04, which is 4 basis points of the 100.00 mid (1 basis point, or bp, is 0.01%). Buying and immediately selling would cost you the whole spread, about 2 bps on each side.

Spreads are tight in very liquid instruments such as large index ETFs and major currency pairs during busy hours. They widen in small stocks, outside main trading hours, around news, and whenever volatility jumps.

## Slippage

**Slippage** is the difference between the price you expected and the price you actually got. It comes from the spread, from your own order moving the price (market impact), from delays, and from gaps.

The engine models it simply: every market and stop fill is moved **against you** by a fixed number of basis points, 5 bps by default.

$$
P_{\text{buy}} = P \times (1 + s), \qquad P_{\text{sell}} = P \times (1 - s), \qquad s = \frac{5}{10{,}000} = 0.0005
$$

A buy at an open of 100.00 fills at 100.05; a sell at 100.00 fills at 99.95. **Take-profit fills get no slippage**, because a limit order by definition fills at its price or better.

## Commission

Commission is what the broker or exchange charges. The engine charges a percentage of the trade's notional value on every side, **0.1% by default**, plus an optional fixed fee per order. On a 10,000 position, 0.1% is 10 on the way in and roughly 10 on the way out. The 0.1% default is close to the standard spot taker fee on major crypto exchanges, and a deliberately cautious figure for many stock brokers.

## Why the engine fills at the next bar's open

Your rules run at the close of a bar, because that's when the bar's values become final. But by the time you know a daily close, the session is over. The first price you could realistically trade at is the **next bar's open**, so that is the default fill. In 24/7 crypto that open comes moments after the close; for stocks it is usually the next morning.

This has an honest side effect: you bear the **overnight gap**. If a stock closes at 100 and opens at 103 after good news, a buy signal from yesterday's close fills around 103.05. That's not a flaw in the engine; it's what would have happened.

Filling on the signal bar's close is available as an option, but the report flags it as optimistic, since it assumes you could both see the close and trade at it.

### Stops inside a bar

Stops are checked against each bar's high and low. Two rules keep this realistic:

- **Gaps go through stops.** Say you're long at 100 with a stop at 95, and bad news makes the next bar open at 90. Your stop is triggered at the open, so the fill is $90 \times (1 - 0.0005) = 89.955$, not 95. A 5% planned loss became a 10% real one.
- **Stop before target.** If a bar touches both your stop and your target, the engine assumes the stop came first.

## Worked example: what one round trip costs

You have a 10,000 account and a buy signal. The next open is 100.00, and by the time you exit the price is back at exactly 100.00. Price didn't move at all. What did it cost?

| Step | Slippage | Commission | Cost as % of notional |
| --- | --- | --- | --- |
| Entry (buy at the open) | fill 100.05 instead of 100.00: 0.05% | 0.1% of notional | 0.15% |
| Exit (sell at the open) | fill 99.95 instead of 100.00: 0.05% | 0.1% of notional | 0.15% |
| **Round trip** | | | **≈ 0.30%** |

So the price must move about 0.30% in your favour just to break even. On a 10,000 position that's roughly 30 lost on a trade where nothing happened. In general:

$$
c_{\text{rt}} \approx 2\,(f + s) = 2\,(0.0010 + 0.0005) = 0.0030 = 0.30\%
$$

where $f$ is commission per side and $s$ is slippage per side.

### How turnover multiplies it

One 0.30% round trip is small. The problem is repetition. If a strategy makes $N$ round trips a year, costs alone shrink the account by a factor of $(1 - 0.003)^N$:

| Round trips per year | Typical style | Equity lost to costs alone |
| --- | --- | --- |
| 2 | Slow trend filter | 0.6% |
| 12 | About monthly | 3.5% |
| 52 | About weekly | 14.5% |
| 100 | Twice a week | 26.0% |
| 250 | About daily | 52.8% |

Look at the bottom rows. A strategy that trades about once a day must overcome a cost drag of more than half its capital per year before it earns anything. Equivalently, its **average trade must earn more than 0.30% before costs** just to break even:

$$
\bar r_{\text{net}} \approx \bar r_{\text{gross}} - c_{\text{rt}}
$$

A short-term rule whose average gross trade is +0.25% looks like a winner without costs and becomes a steady loser at −0.05% per trade with them. Very short-term patterns often have average moves of this size, which is why so many of them vanish once costs are included.

> [!TIP]
> Stress-test your costs. Re-run any promising strategy with commission doubled to 0.2% and slippage at 10 bps. If the edge disappears, it was never robust enough to survive real execution.

## Costs differ by market

The defaults are a reasonable starting point, not a universal truth. Set commission and slippage to match where you would actually trade, and round up rather than down.

| Market | Where the cost mostly comes from |
| --- | --- |
| Large US stocks and ETFs | Tight spreads; many brokers charge little or no commission, but spread and impact remain |
| Indian equities | Brokerage plus statutory charges such as securities transaction tax, exchange fees, stamp duty and GST |
| Crypto spot | Exchange fees around the 0.1% level for standard accounts; spreads widen in smaller coins |
| Forex | Mostly the spread, often with no separate commission at retail brokers |
| Small or illiquid stocks | Wide spreads and market impact, often far above 5 bps |

> [!KEY]
> Every round trip pays commission and slippage on both sides, about 0.30% with the Lab's defaults. That is invisible on a single trade but compounds brutally with turnover, so always judge a strategy by its average trade after costs. The engine's next-open fills, adverse slippage and stop-first rule are there to keep backtests honest, not pessimistic.

```lab
{
  "template": "rsi2-pullback",
  "symbol": "SPY",
  "source": "yahoo",
  "interval": "1d",
  "title": "Try it: how much do costs take from a short-term strategy?",
  "description": "This Connors-style RSI(2) pullback system holds positions for only a few days, so it trades often. Run it with default costs and note the trade count, net profit and profit factor on the Overview tab. Then set commission to 0 and slippage to 0 and re-run: the gap between the two results is what costs took. Finally try commission 0.2% and slippage 10 bps to see how sensitive the edge is."
}
```

```quiz
{
  "questions": [
    {
      "q": "With default settings, your strategy sends a market buy that fills at the next bar's open of 200.00. What fill price does the engine record?",
      "options": [
        "200.00",
        "200.10",
        "200.20",
        "200.01"
      ],
      "answer": 1,
      "explain": "Slippage of 5 bps is applied against you on market fills: 200.00 × 1.0005 = 200.10. Commission of 0.1% is charged separately on the notional value."
    },
    {
      "q": "You are long with a stop-loss at 48. The next bar opens at 45 after bad overnight news. Where does the engine fill your stop?",
      "options": [
        "At exactly 48, the stop level",
        "At the bar's low",
        "At about 44.98: the gap opened through the stop, so it fills at the open minus slippage",
        "It doesn't fill until the bar closes below 48"
      ],
      "answer": 2,
      "explain": "When the open gaps through a stop, the fill is the open, here 45 × (1 − 0.0005) ≈ 44.98. Stops limit losses only when price trades through them continuously; gaps can make losses bigger than planned."
    },
    {
      "q": "A strategy makes about 150 round trips a year and its average trade earns +0.20% before costs. With the default costs, what happens?",
      "options": [
        "It loses money: each trade nets roughly 0.20% − 0.30% = −0.10%",
        "It earns roughly 0.20% × 150 = 30% a year",
        "It breaks even, because costs only apply to losing trades",
        "It earns a little less than 30%, because costs are tiny"
      ],
      "answer": 0,
      "explain": "Costs are charged on every trade, winners and losers alike. With about 0.30% per round trip, an average gross trade of +0.20% becomes about −0.10% net, and that loss compounds over 150 trades."
    },
    {
      "q": "Why does the engine apply no slippage to take-profit fills?",
      "options": [
        "Because take-profits are always filled at the bar's close",
        "Because exchanges waive fees on profitable trades",
        "Because take-profits are only checked once per day",
        "Because a take-profit is a limit order, which by definition fills at its price or better"
      ],
      "answer": 3,
      "explain": "A limit order guarantees its price (or better) and gives up certainty of being filled. Market and stop orders are the opposite: they guarantee execution and accept whatever price is available, which is why they get slippage."
    }
  ]
}
```
