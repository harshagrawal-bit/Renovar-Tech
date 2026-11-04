---
title: Market types and their data quirks
summary: Stocks, ETFs, indices, forex, futures and crypto, including how they trade, how their symbols work, and the data traps such as adjusted prices, rolls and missing volume that can fool a backtest.
minutes: 11
---

## Same engine, different markets

The Strategy Lab runs the same engine on every market, but the markets themselves are not the same. Each one has its own trading hours, quoting conventions and data quirks, and a strategy that ignores them can produce numbers that look precise and mean little.

| Market | Example symbols | Source | When it trades |
| --- | --- | --- | --- |
| US stocks and ETFs | `SPY`, `QQQ`, `AAPL` | yahoo | 09:30 to 16:00 New York time, Mon to Fri |
| Indian stocks | `RELIANCE.NS`, `HDFCBANK.NS`, `TCS.NS` | yahoo | 09:15 to 15:30 IST, Mon to Fri |
| Indices | `^GSPC`, `^NSEI`, `^NSEBANK` | yahoo | Calculated during their exchange's hours |
| Forex | `EURUSD=X`, `USDINR=X` | yahoo | About 24 hours a day, Mon to Fri |
| Futures | `GC=F` (gold), `CL=F` (crude oil) | yahoo | Nearly 24 hours, Sun evening to Fri, with a short daily break |
| Crypto | `BTCUSDT`, `ETHUSDT` | binance | 24/7, every day of the year |

## Stocks and ETFs

A **stock** is a share of ownership in a company. An **ETF** (exchange-traded fund) is a fund that holds a basket, such as the S&P 500 for `SPY` or the Nasdaq-100 for `QQQ`, and trades like a single stock. ETFs are often the easiest way to backtest "the market" because they are actually tradable and their prices include the effect of dividends once adjusted.

On Yahoo, Indian shares listed on the National Stock Exchange carry a `.NS` suffix: `RELIANCE.NS` is Reliance Industries on NSE. Exchange sessions mean stocks have **overnight and weekend gaps**: news that arrives after the close shows up as a jump at the next open, and next-open fills, stops included, absorb that jump.

## Indices are not tradable prices

An index such as `^NSEI` (NIFTY 50) or `^GSPC` (S&P 500) is a *calculated number*, a weighted average of its members' prices. You cannot buy the index itself; you trade it through an index ETF, futures or options.

Two consequences matter for backtests:

- **Most headline indices are price indices.** `^GSPC` and `^NSEI` ignore dividends. Buy & hold on the index therefore understates what an investor in a tracking fund actually earned. Comparing a strategy on `^GSPC` with one on `SPY` is not apples to apples.
- **Index volume is often missing or not meaningful**, because nobody trades the index directly.

## Forex

Currency pairs are quoted as *base/quote*. `EURUSD=X` at 1.0850 means one euro costs 1.0850 US dollars. `USDINR=X` at 85.00 means one US dollar costs 85 rupees, so when `USDINR=X` *rises*, the rupee is *weakening*. Small moves are counted in **pips**: 0.0001 for most pairs, such as EUR/USD, and 0.01 for yen pairs, such as USD/JPY.

Forex trades over the counter between banks and dealers, not on one central exchange, so **there is no single, complete volume figure**. Yahoo reports forex volume as 0. Any volume-based indicator on a forex pair is meaningless, a point the volume lesson returns to.

## Futures

A **futures contract** is an agreement to buy or sell something, such as 100 troy ounces of gold for COMEX gold futures, at a set date in the future. Each contract expires, so long price histories are stitched together from successive contracts into a **continuous** series like `GC=F`.

The stitching causes the main futures trap: **rolls**. When the series switches from an expiring contract to the next one, the two contracts usually trade at different prices. If the series isn't back-adjusted, that difference can show up as a jump in the chart that no trader actually earned or lost. Be sceptical of signals and trades that cluster around roll dates.

The Lab treats `GC=F` as a plain price series. It doesn't model contract size, exchange margin or roll costs, so read futures results as a test of the *price pattern*, not of a complete futures trading operation.

## Crypto

Crypto spot markets trade **24/7, all year**. Binance daily bars run from 00:00 to 24:00 UTC. `BTCUSDT` is priced in USDT, a stablecoin designed to track the US dollar, not in dollars themselves. Binance offers deep intraday history and is the only source for `4h` bars in the Lab. Yahoo's `BTC-USD` is a different data source, so its prices won't match Binance's exactly.

Because there are no closing hours, crypto has no overnight gaps, but liquidity varies a lot between busy and quiet hours, and weekends can be thin. A year also contains about 365 daily bars rather than the roughly 252 of a stock exchange, which matters whenever returns are annualised or periods are counted in bars.

## Splits, dividends and adjusted prices

Corporate actions change a stock's price without changing the total value of what shareholders hold. If raw prices were used as they were traded, a backtest would see moves that never happened.

**Split.** A stock trades at 200 and splits 2-for-1: every share becomes two, each worth about 100. Raw data shows a 50% "crash" overnight. Adjusted data divides all earlier prices by 2, so 200 becomes 100 and the series is continuous.

**Dividend.** A stock closes at 100 the day before it goes ex-dividend, then pays a dividend of 2. It will tend to open around 98 because the 2 has left the company. Adjustment multiplies every earlier price by a factor

$$
\text{factor} = 1 - \frac{D}{C_{\text{prev}}} = 1 - \frac{2}{100} = 0.98
$$

so the previous close becomes 98 and the drop disappears. The adjusted series now behaves like a **total-return** series, as if dividends were reinvested.

Daily stock prices in the Lab are adjusted for splits and dividends by default. That is usually what you want, but know the side effects:

- **Old prices aren't the prices that actually traded.** A stock that actually traded at 100 a decade ago may show 60 in adjusted history.
- **History gets rescaled.** Each new dividend shifts all earlier adjusted prices slightly.
- **Percentage rules are unaffected; absolute-price rules are not.** "RSI below 30" or "price 5% above its 50-day SMA" behave the same. "Buy when price is above 50" or a stop fixed at a currency amount do not.

> [!NOTE]
> Indices like `^GSPC` and `^NSEI` are not dividend-adjusted, while ETFs like `SPY` are. That difference alone can make an index-based buy & hold benchmark look noticeably weaker over long periods.

## A data-quirk checklist

| Quirk | Where | What to do |
| --- | --- | --- |
| Zero or missing volume | Forex, many indices | Don't use volume indicators there |
| Overnight and weekend gaps | Stocks, indices, futures | Expect stops and entries to fill at the gapped open |
| Roll jumps | Continuous futures (`GC=F`, `CL=F`) | Inspect large single-bar moves before trusting a result |
| Limited intraday history | Yahoo: about 2 years of `1h`, about 60 days of `15m` and `5m` | Test intraday crypto ideas on Binance; test stock ideas on daily bars first |
| Time zones | Everywhere | Crypto days are UTC; NSE bars are IST; US bars are New York time |
| Odd sessions and holidays | Exchange markets | Different holiday calendars, plus special short sessions such as NSE's Diwali Muhurat trading, can produce unusual bars |
| Bad prints | Any free data source | Look at the chart; check outlier trades in the Trades tab |
| Survivorship bias | Stock lists | Testing only today's index members ignores companies that failed or were dropped |

The last row is subtle. If you backtest across today's NIFTY 50 members over the past 15 years, you're testing companies already known to have done well enough to be in the index *today*. Companies that collapsed and were removed are missing, which biases results upward.

> [!KEY]
> Every market has its own hours, conventions and data traps. Stocks gap overnight and are dividend-adjusted, indices are calculated price-only series, forex has no real volume, futures series contain rolls, and crypto never closes. Before trusting a backtest, ask what the data actually represents and whether your rules depend on something it gets wrong.

```lab
{
  "template": "sma-crossover",
  "symbol": "^NSEI",
  "source": "yahoo",
  "interval": "1d",
  "title": "Try it: one strategy, three very different markets",
  "description": "Run the 50/200 Golden Cross on the NIFTY 50 index and note exposure, trade count and max drawdown on the Overview tab. Then switch the symbol to RELIANCE.NS, and finally to BTCUSDT with source binance, and compare. The rules are the same, but behaviour differs a lot. Keep in mind that ^NSEI is a price index without dividends, so its buy & hold benchmark understates what an index investor actually earned."
}
```

```quiz
{
  "questions": [
    {
      "q": "A stock closes at 50 the day before going ex-dividend, and the dividend is 1.00. What adjustment factor is applied to earlier prices?",
      "options": [
        "0.95",
        "1.02",
        "0.99",
        "0.98"
      ],
      "answer": 3,
      "explain": "factor = 1 − D / C_prev = 1 − 1/50 = 0.98. Every earlier price is multiplied by 0.98, so the ex-dividend drop doesn't look like a loss and the series reflects total return."
    },
    {
      "q": "Over 20 years, buy & hold on ^GSPC shows a lower return than buy & hold on SPY. What is the main reason?",
      "options": [
        "SPY uses leverage",
        "^GSPC is a price index that ignores dividends, while SPY's adjusted prices include them",
        "^GSPC is quoted in a different currency",
        "Yahoo applies trading costs to indices"
      ],
      "answer": 1,
      "explain": "Headline indices like ^GSPC and ^NSEI track price only. The ETF's dividend-adjusted series behaves like a total-return series, which over long periods makes a noticeable difference."
    },
    {
      "q": "You add an On-Balance Volume condition to a EURUSD=X strategy using Yahoo data. What should you expect?",
      "options": [
        "Better signals, because forex is the most liquid market",
        "The same signals as on a stock",
        "Meaningless or missing signals, because Yahoo reports forex volume as 0 and there is no centralised forex volume",
        "Signals only during the London session"
      ],
      "answer": 2,
      "explain": "Forex trades over the counter with no central exchange, so there is no complete volume figure, and Yahoo reports 0. Volume-based indicators have nothing to work with."
    },
    {
      "q": "You backtest a stock-picking rule on the stocks that are in the NIFTY 50 today, going back 15 years. What bias does this introduce?",
      "options": [
        "Survivorship bias: companies that failed or were removed are missing, so results are likely too optimistic",
        "Lookahead bias in the indicator formulas",
        "No bias, because the index is diversified",
        "A pessimistic bias, because large companies grow slowly"
      ],
      "answer": 0,
      "explain": "Today's index members are, by construction, survivors. Testing only them over the past silently excludes the losers that were dropped along the way, which inflates historical results."
    }
  ]
}
```
