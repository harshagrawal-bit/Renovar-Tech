---
title: Volume indicators
summary: On-Balance Volume, rolling VWAP and the Money Flow Index worked out by hand, and the many ways volume data can mislead, from forex with no volume at all to exchange-specific crypto volume.
minutes: 11
---

## What volume can and can't tell you

Every indicator so far used only prices. **Volume**, the quantity traded during a bar, adds a second dimension: *how much participation* was behind a move. The classic intuition is that a rally on heavy volume has more conviction than one on light volume, and a breakout nobody trades is suspect.

That intuition is reasonable, but the evidence that simple volume rules add a reliable edge is mixed, and volume data is far messier than price data. This lesson covers three standard tools, then spends real time on the caveats, because they decide whether a volume indicator means anything at all.

## On-Balance Volume (OBV)

Joe Granville's OBV is a running total that adds the whole bar's volume on up-closes and subtracts it on down-closes:

$$
\text{OBV}_t = \text{OBV}_{t-1} + \begin{cases} V_t & \text{if } C_t > C_{t-1} \\ -V_t & \text{if } C_t < C_{t-1} \\ 0 & \text{if } C_t = C_{t-1} \end{cases}
$$

### Worked example

| Bar | Close | Volume | Close vs previous | OBV |
| --- | --- | --- | --- | --- |
| 1 | 50.0 | 1,000 | — | 0 (starting value) |
| 2 | 50.5 | 1,200 | up | 1,200 |
| 3 | 50.2 | 800 | down | 400 |
| 4 | 50.2 | 900 | unchanged | 400 |
| 5 | 51.0 | 2,000 | up | 2,400 |
| 6 | 50.7 | 600 | down | 1,800 |

Two properties follow directly from the formula.

- **The level is meaningless.** OBV depends on where the data starts. A reading of 1,800 or 2.4 million carries no information. Only its *direction*, its *slope* and its behaviour relative to price matter. In the visual builder, conditions like "OBV rising over 10 bars" make sense, while "OBV above 1,000,000" doesn't.
- **It's all-or-nothing.** Bar 5 rose by 0.8 and bar 2 by 0.5, yet both added their entire volume. A close up by a tiny amount on a huge-volume day counts as a huge up day.

## Rolling VWAP

The volume-weighted average price weights each bar's **typical price**, $\text{TP} = (H + L + C)/3$, by its volume. The Lab's `vwap` is a rolling version over the last $n$ bars (default 20):

$$
\text{VWAP}_t = \frac{\sum_{i=0}^{n-1} \text{TP}_{t-i}\, V_{t-i}}{\sum_{i=0}^{n-1} V_{t-i}}
$$

**Example** ($n = 3$): typical prices 100, 102 and 101 with volumes 1,000, 3,000 and 1,000.

$$
\text{VWAP} = \frac{100 \times 1{,}000 + 102 \times 3{,}000 + 101 \times 1{,}000}{1{,}000 + 3{,}000 + 1{,}000} = \frac{507{,}000}{5{,}000} = 101.40
$$

A plain average of the three typical prices is 101.00. The heavy-volume bar pulled VWAP toward 102: prices where more trading happened count more.

> [!NOTE]
> The VWAP that professional traders quote is usually a **session VWAP**: anchored at the open and reset every day, computed from intraday data. The Lab's rolling `vwap` is a volume-weighted moving average over a fixed number of bars. On daily bars it's a perfectly good indicator, but it is not the intraday benchmark people mean when they say "price is above VWAP".

## Money Flow Index (MFI)

MFI is often described as a volume-weighted RSI. Each bar's **raw money flow** is $\text{TP} \times V$. It counts as positive when the typical price rose from the previous bar and negative when it fell. Over the last $n$ bars (default 14):

$$
\text{MR} = \frac{\sum \text{positive money flow}}{\sum \text{negative money flow}}, \qquad \text{MFI} = 100 - \frac{100}{1 + \text{MR}}
$$

Unlike RSI, MFI uses plain sums over the window, not Wilder smoothing, and it works on typical price, not close.

**Example** ($n = 3$). The typical price before the window was 20.0.

| Bar | Typical price | Volume | Raw money flow | Direction |
| --- | --- | --- | --- | --- |
| 1 | 20.4 | 1,000 | 20,400 | positive (20.4 > 20.0) |
| 2 | 20.1 | 1,500 | 30,150 | negative (20.1 < 20.4) |
| 3 | 20.6 | 2,000 | 41,200 | positive (20.6 > 20.1) |

Positive flow is $20{,}400 + 41{,}200 = 61{,}600$ and negative flow is $30{,}150$, so $\text{MR} \approx 2.043$ and $\text{MFI} = 100 - 100/3.043 \approx 67.1$. Price ended higher, and the up bars carried more volume than the down bar, so MFI leans bullish. Conventional thresholds are 80 and 20, and they come with the same warning as RSI: high readings in a strong trend aren't sell signals.

## Volume caveats

### Forex has no real volume

Currencies trade over the counter across thousands of banks and dealers, so **there's no centralised, complete volume figure**. Yahoo reports forex volume as **0**. On `EURUSD=X` or `USDINR=X`:

- OBV never changes. It's a flat line.
- Rolling VWAP divides zero by zero, which is undefined.
- MFI has no positive or negative flow, so it's undefined too.

Undefined values are `NaN` in the Lab, and conditions on `NaN` are false, so a volume condition can silently stop a forex strategy from ever trading. Some brokers publish "tick volume", which counts price updates, but that's not available here and is only a rough proxy.

### Other traps

| Situation | The problem |
| --- | --- |
| Indices (`^NSEI`, `^GSPC`) | Nobody trades the index itself; volume is missing, aggregated, or not meaningful |
| Crypto (`BTCUSDT`) | Binance volume is Binance only, a fraction of global trading, measured in the base asset (BTC); some venues are known to report inflated volume |
| Futures (`GC=F`) | Volume is split across contract months and migrates to the next contract around rolls |
| Stocks | Volume is usually split-adjusted; event days such as index rebalances, option expiries and earnings produce spikes that don't reflect conviction |
| Intraday bars | Volume follows a strong daily pattern, typically heaviest near the open and close, so a "high-volume" 15-minute bar at the open may be completely normal |

> [!WARNING]
> Before adding any volume condition, look at the volume series for your symbol and interval. If it is zero, flat, or dominated by a few event spikes, the indicator will either do nothing or react to noise.

## Using volume in a strategy

Volume indicators are rarely used as stand-alone entry signals. They're more often tried as **filters**: take a breakout only if OBV is rising, or skip a mean-reversion entry if MFI shows heavy selling. Treat any such filter like a new parameter. It should reduce bad trades more than good ones, and the improvement should survive out of sample. If it only works with one exact lookback on one symbol, it's probably fitted noise.

> [!KEY]
> OBV is a running total whose level means nothing; only its direction and divergences from price matter. The Lab's VWAP is a rolling volume-weighted average, not the intraday session benchmark, and MFI is RSI's logic applied to volume-weighted typical price. Volume data is only as good as its source: forex has none on Yahoo, crypto volume is exchange-specific, and event spikes distort everything, so check the data before trusting the indicator.

```lab
{
  "template": "donchian-breakout",
  "symbol": "BTCUSDT",
  "source": "binance",
  "interval": "1d",
  "title": "Try it: does a volume filter improve a breakout?",
  "description": "Run the Donchian breakout on Bitcoin as-is and note net profit, trade count and max drawdown on the Overview tab. Then add a long-entry condition 'OBV rising over 10 bars' in the visual builder and re-run. Did the filter remove mostly losing trades, or just fewer trades of every kind? Check the Robustness tab before believing any improvement. For contrast, try the filtered version on EURUSD=X, where Yahoo volume is 0, and see what happens."
}
```

```quiz
{
  "questions": [
    {
      "q": "A stock's OBV reads 2.4 million. What can you conclude from that number alone?",
      "options": [
        "Buyers outnumber sellers by 2.4 million shares",
        "The stock is overbought",
        "2.4 million shares were traded today",
        "Almost nothing: OBV's level depends on where the data starts; only its direction and slope relative to price carry information"
      ],
      "answer": 3,
      "explain": "OBV is a cumulative sum from an arbitrary starting point. The same stock would show a different level with a different start date. What matters is whether it's rising or falling and whether it confirms price."
    },
    {
      "q": "You add 'MFI(14) below 20' to a strategy on EURUSD=X with Yahoo data, and it stops trading entirely. Why?",
      "options": [
        "Yahoo forex volume is 0, so money flow is undefined (NaN) and conditions on NaN are always false",
        "MFI can never fall below 20 in forex",
        "Forex markets close on weekends",
        "MFI only works on weekly bars"
      ],
      "answer": 0,
      "explain": "With zero volume every raw money flow is zero, so the money ratio is 0 ÷ 0. The Lab treats undefined values as NaN, and any condition using NaN is false, so the entry never fires."
    },
    {
      "q": "How does the Lab's 20-bar rolling vwap on daily bars differ from the VWAP that intraday traders quote?",
      "options": [
        "They are identical",
        "The Lab's version ignores volume",
        "The intraday VWAP is anchored at the session open and resets daily; the Lab's version is a volume-weighted average over the last 20 bars",
        "The intraday VWAP uses only closing prices"
      ],
      "answer": 2,
      "explain": "Session VWAP is an execution benchmark computed from the day's intraday trades. A rolling n-bar VWAP is a volume-weighted moving average. It's useful, but it's a different quantity."
    },
    {
      "q": "Which statement best describes how MFI differs from RSI?",
      "options": [
        "MFI is bounded from −100 to 0",
        "MFI weights each bar's movement by volume using typical price, and sums flows over the window instead of using Wilder smoothing",
        "MFI uses only volume and ignores price",
        "There is no difference; they are the same formula"
      ],
      "answer": 1,
      "explain": "MFI keeps RSI's ratio structure, 100 − 100/(1 + ratio), but builds it from typical price × volume, classifies bars by the change in typical price, and uses simple sums over n bars."
    }
  ]
}
```
