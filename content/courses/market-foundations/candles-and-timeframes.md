---
title: Candles and timeframes
summary: How price data is packaged into OHLCV bars, how to read a candle, how timeframes relate, and why a bar is only known once it closes.
minutes: 10
---

## Bars: price data in boxes

Markets produce a stream of individual trades, sometimes thousands per second. Strategies rarely work on that raw stream. Instead, trades are grouped into fixed time windows called **bars**, and each bar is summarised by five numbers, known as **OHLCV**:

| Field | Meaning |
| --- | --- |
| **Open** | Price of the first trade in the window |
| **High** | Highest traded price in the window |
| **Low** | Lowest traded price in the window |
| **Close** | Price of the last trade in the window |
| **Volume** | Total quantity traded in the window (shares, contracts or coins) |

Every indicator in the Strategy Lab, from a simple moving average to ADX, is built from these five series. Get comfortable with them and everything later becomes easier.

## Reading a candle

A candlestick draws one bar. The thick **body** spans open to close; the thin **wicks** (or shadows) reach up to the high and down to the low. If the close is above the open the candle is bullish (usually green or hollow); if below, bearish (red or filled).

$$
\text{body} = |C - O|, \qquad \text{upper wick} = H - \max(O, C), \qquad \text{lower wick} = \min(O, C) - L
$$

**Worked example.** A daily bar has $O = 100$, $H = 104$, $L = 98$, $C = 103$.

- Body: $|103 - 100| = 3$, bullish because the close is above the open.
- Upper wick: $104 - 103 = 1$. Lower wick: $100 - 98 = 2$.
- Full range: $104 - 98 = 6$.

Several "blended" prices are common shorthands, and the visual builder offers them as price fields:

| Field | Formula | Value for this bar |
| --- | --- | --- |
| `hl2` | $(H + L)/2$ | 101.00 |
| `hlc3` | $(H + L + C)/3$ | 101.67 |
| `ohlc4` | $(O + H + L + C)/4$ | 101.25 |

### What a candle hides

A candle tells you *where* price went, not *in what order*. The bar above might have dipped to 98 first and then rallied to 104, or spiked to 104, collapsed to 98 and recovered to 103. You cannot tell from OHLC alone.

This matters for stops and targets. If your stop was at 99 and your target at 104, both were touched inside this bar, and the data can't say which came first. The engine resolves this conservatively: **when a stop and a target are both touched in the same bar, the stop is assumed to have been hit first.**

## Timeframes

The same market can be cut into bars of any length. The Lab supports `5m`, `15m`, `1h`, `4h` (Binance only), `1d` and `1w`. Longer bars are built from shorter ones with a simple rule:

$$
O = O_{\text{first}}, \quad H = \max_i H_i, \quad L = \min_i L_i, \quad C = C_{\text{last}}, \quad V = \sum_i V_i
$$

**Worked example.** Four hourly bars combine into one 4-hour bar:

| Hour | Open | High | Low | Close | Volume |
| --- | --- | --- | --- | --- | --- |
| 1 | 50.0 | 50.8 | 49.7 | 50.6 | 1,200 |
| 2 | 50.6 | 51.4 | 50.4 | 51.2 | 900 |
| 3 | 51.2 | 51.3 | 50.1 | 50.3 | 1,500 |
| 4 | 50.3 | 50.9 | 50.0 | 50.7 | 800 |
| **4h bar** | **50.0** | **51.4** | **49.7** | **50.7** | **4,400** |

The 4-hour bar keeps the first open, the highest high (hour 2), the lowest low (hour 1), the last close and the summed volume. Everything that happened in between, such as the drop in hour 3, is compressed away.

### Choosing a timeframe

| | Short bars (`5m`, `15m`, `1h`) | Long bars (`1d`, `1w`) |
| --- | --- | --- |
| Bars per year | Many: 24/7 crypto has 8,760 hourly bars a year | Few: about 252 daily bars for stocks, 365 for crypto, 52 weekly |
| History available | Yahoo keeps about 2 years of `1h` and about 60 days of `15m`/`5m`; Binance goes much deeper | Decades on Yahoo |
| Noise | High: much of each bar's move is random | Lower |
| Cost sensitivity | High | Lower |

The last row deserves a number. As a rough rule, if price moves behaved like a random walk, the typical size of a move would grow with the *square root* of time. If a crypto asset's typical daily move is 1.5%, its typical hourly move would be roughly

$$
\frac{1.5\%}{\sqrt{24}} \approx 0.31\%
$$

Real markets don't follow this exactly, but the order of magnitude is the point. A round trip with the Lab's default costs is about 0.30% (you'll compute this in the next lesson). On hourly bars, costs are about the same size as a typical bar's move; on daily bars, they're a much smaller fraction. Short timeframes are not wrong, but they demand a much bigger edge per trade.

## Timestamps and time zones

Most data feeds label each bar with the time it **opened**. A daily bar stamped 4 March covers the 4 March session; an hourly bar stamped 10:00 covers 10:00 to 11:00. The label tells you when the bar *started*, not when its data became available.

Time zones matter as soon as you mix markets:

- Binance crypto days run from 00:00 to 24:00 **UTC**, which is 05:30 to 05:30 in India.
- An NSE daily bar covers the 09:15 to 15:30 **IST** session.
- A US stock's daily bar covers 09:30 to 16:00 **New York** time.

So "Monday's close" means three different instants in these three markets.

## A bar is only known at its close

Here is the most important idea in this lesson. While a bar is still forming, its high, low and close keep changing. A daily bar that shows a big green candle at 11:00 can finish as a red one at 16:00. **Only once a bar has closed are its values final.**

The Strategy Lab respects this in two ways:

1. Incomplete, still-forming bars are dropped from the data, so results never change after the fact.
2. Your rules are evaluated at the close of each bar, and orders are filled at the **next bar's open**.

Breaking this principle has a name: **lookahead bias**, which means using information in a decision before it was available. Some versions are obvious, like buying at today's open because today's close is higher. Most are subtle:

- Buying at today's open because today's high ended up above yesterday's high. At the open, nobody knows where today's high will be. The honest version is a buy-stop order resting at yesterday's high, which fills only if and when price gets there.
- Placing a stop at "today's low" for an entry made at today's open.
- Using a daily indicator to trigger an intraday entry earlier on the same day.

Each of these quietly borrows from the future, and each one makes a backtest look better than reality. The Robustness tab's **lookahead integrity test** re-runs your strategy on truncated history and checks whether any past decision changes, which catches many of these mistakes in code strategies.

> [!WARNING]
> If a backtest looks too smooth to be true, check for lookahead first. A strategy that "knows" a bar's high or close before it happens will look spectacular and fail immediately in live trading.

> [!KEY]
> A bar compresses a window of trading into open, high, low, close and volume, and it says nothing about the order in which prices were reached. Bars are labelled by their start time but only known at their close, so honest strategies decide at the close and act at the next open. Shorter timeframes give you more trades and more data, but each bar's move gets small relative to costs.

```lab
{
  "template": "ema-crossover",
  "symbol": "BTCUSDT",
  "source": "binance",
  "interval": "1d",
  "title": "Try it: same rules, different timeframes",
  "description": "Run the EMA 12/26 trend template on daily Bitcoin bars and note the trade count, net profit and max drawdown on the Overview tab. Then change the interval to 4h and run it again. With the same rules on shorter bars, how much did the trade count grow, and what happened to net profit once the extra round-trip costs were charged?"
}
```

```quiz
{
  "questions": [
    {
      "q": "Four 1-hour bars have highs of 20.4, 20.9, 20.6 and 20.5 and closes of 20.2, 20.7, 20.3 and 20.4. What are the high and close of the 4-hour bar built from them?",
      "options": [
        "High 20.5, close 20.4",
        "High 20.9, close 20.7",
        "High 20.6, close 20.4",
        "High 20.9, close 20.4"
      ],
      "answer": 3,
      "explain": "The aggregated high is the maximum of the hourly highs (20.9) and the close is the last hourly close (20.4). The 20.7 close from hour 2 is just an intermediate value."
    },
    {
      "q": "A daily bar has open 50, high 55, low 45, close 52. Your long position had a stop at 46 and a take-profit at 54. How does the engine treat this bar?",
      "options": [
        "The take-profit is filled because the bar closed higher than it opened",
        "Neither is filled because the close is between the two levels",
        "The stop is assumed to be hit first, because OHLC data can't show which level was touched first",
        "Both are filled and the results are averaged"
      ],
      "answer": 2,
      "explain": "Both 46 and 54 lie inside the bar's 45 to 55 range, and OHLC data can't reveal the order. The engine conservatively assumes the stop came first so that results aren't flattered."
    },
    {
      "q": "Why can't a realistic strategy buy at today's open because today's close will be above yesterday's high?",
      "options": [
        "Today's close isn't known until the bar finishes, so the decision would use information from the future",
        "Because exchanges forbid trading at the open",
        "Because daily bars don't record a close price",
        "It can; this is a standard breakout strategy"
      ],
      "answer": 0,
      "explain": "That is lookahead bias. A bar's close only exists after the bar ends, so any decision that depends on it can only be acted on afterwards, at the next bar's open in the Lab's default setting."
    },
    {
      "q": "Why do trading costs matter more for a strategy on 5-minute bars than for the same idea on daily bars?",
      "options": [
        "Exchanges charge higher commission percentages on intraday trades",
        "Each 5-minute bar moves much less than a day does, so a fixed per-trade cost is a far bigger share of the typical move, and the strategy usually trades more often",
        "Slippage is only applied to intraday bars",
        "Daily bars are adjusted for costs while intraday bars are not"
      ],
      "answer": 1,
      "explain": "Costs per round trip are roughly fixed in percentage terms, while the typical move per bar shrinks, roughly with the square root of the bar length. Shorter bars also tend to mean more trades, so costs compound faster."
    }
  ]
}
```
