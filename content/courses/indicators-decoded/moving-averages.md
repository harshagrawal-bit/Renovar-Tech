---
title: Moving averages
summary: SMA, EMA, WMA and HMA computed by hand, the unavoidable trade-off between lag and smoothness, and what moving-average crossovers really do.
minutes: 11
---

## Why average at all?

Prices are noisy. A single day's close mixes information with random jostling. A **moving average** (MA) replaces each price with the average of recent prices, smoothing away some of the noise so the underlying direction is easier to see.

The price of smoothing is **lag**. An average of the last 20 days is partly about what happened 20 days ago, so it always trails turning points. Every moving average is a different answer to one question: *how much lag will you accept for how much smoothness?*

## Simple moving average (SMA)

The SMA gives equal weight to the last $n$ closes:

$$
\text{SMA}_t = \frac{1}{n}\sum_{i=0}^{n-1} C_{t-i}
$$

It's easy to understand but has a quirk called the **drop-off effect**. When an unusual price leaves the window $n$ bars later, the SMA jumps even though nothing happened today. You'll see this in the worked example.

## Exponential moving average (EMA)

The EMA updates recursively, blending today's close with yesterday's EMA:

$$
\text{EMA}_t = \alpha\,C_t + (1 - \alpha)\,\text{EMA}_{t-1}, \qquad \alpha = \frac{2}{n+1}
$$

The Strategy Lab **seeds** the EMA with the SMA of the first $n$ values, so the first EMA value appears at bar $n$ and the recursion runs from there. For common periods: $\alpha = 2/13 \approx 0.154$ for $n = 12$, $2/21 \approx 0.095$ for $n = 20$, and $2/27 \approx 0.074$ for $n = 26$.

Weights decay geometrically: the latest close gets $\alpha$, the one before $\alpha(1-\alpha)$, and so on. Old prices never fully drop out, so there is no drop-off jump. Why $2/(n+1)$? It gives the EMA the same *average age* of data as an $n$-period SMA, $(n-1)/2$ bars, which makes the two directly comparable.

## Weighted moving average (WMA)

The WMA uses linearly declining weights: $n$ for the newest close, $n-1$ for the one before, down to 1 for the oldest:

$$
\text{WMA}_t = \frac{\sum_{i=0}^{n-1} (n - i)\,C_{t-i}}{n(n+1)/2}
$$

Weighting recent prices more heavily cuts the lag on a steady trend from $(n-1)/2$ bars to $(n-1)/3$.

## Hull moving average (HMA)

The HMA attacks lag directly by combining two WMAs and then smoothing the result:

$$
\text{HMA}_t = \text{WMA}_{\sqrt{n}}\Big(2\,\text{WMA}_{n/2}(C) - \text{WMA}_{n}(C)\Big)
$$

with $n/2$ and $\sqrt{n}$ rounded to whole numbers. For $n = 20$, that means WMA(10), WMA(20) and finally WMA(4). The inner term $2\,\text{WMA}_{n/2} - \text{WMA}_n$ overshoots: it extrapolates the recent slope, cancelling most of the lag. The short outer WMA then smooths the result. On a perfectly steady trend, HMA(20) lags by under one bar. The cost is **overshoot**: at sharp turns the HMA swings past price before coming back.

## Worked example

Take six closes and a period of $n = 3$. For the EMA, $\alpha = 2/(3+1) = 0.5$. For the WMA, the weights are 3, 2, 1, summing to 6.

| Bar | Close | SMA(3) | EMA(3) | WMA(3) |
| --- | --- | --- | --- | --- |
| 1 | 22 | — | — | — |
| 2 | 24 | — | — | — |
| 3 | 23 | 23.00 | 23.00 (seed = SMA) | 23.17 |
| 4 | 25 | 24.00 | 24.00 | 24.17 |
| 5 | 27 | 25.00 | 25.50 | 25.67 |
| 6 | 26 | 26.00 | 25.75 | 26.17 |

A few calculations to check:

- EMA, bar 5: $0.5 \times 27 + 0.5 \times 24.00 = 25.50$. Bar 6: $0.5 \times 26 + 0.5 \times 25.50 = 25.75$.
- WMA, bar 6: $(3 \times 26 + 2 \times 27 + 1 \times 25)/6 = 157/6 \approx 26.17$.
- SMA, bar 6: $(25 + 27 + 26)/3 = 26.00$.

Now look at bar 6. Price *fell* from 27 to 26, yet the SMA *rose* from 25.00 to 26.00. That's the drop-off effect: the low close of 23 from bar 3 left the window. The EMA rose more gently, because 26 is still above its previous value. The WMA, which weights the latest bars most, sits highest. This toy series is too short for the differences to look dramatic, but the mechanics are exactly what happens on real charts.

## Lag versus smoothness

On a steady linear trend, each average settles at a constant distance behind price. For $n = 20$:

| Average | Weighting | Lag on a steady trend | Character |
| --- | --- | --- | --- |
| SMA | Equal | $(n-1)/2 = 9.5$ bars | Simple and transparent; jumps when old prices drop out |
| EMA | Exponential | $(n-1)/2 = 9.5$ bars | Same average lag, reacts about twice as strongly to the newest bar, no drop-off jumps |
| WMA | Linear | $(n-1)/3 \approx 6.3$ bars | Less lag, more noise |
| HMA | Combined WMAs | Under 1 bar | Very responsive; noisiest, overshoots at turns |

A common belief is that an EMA "has less lag" than an SMA of the same period. On a steady trend, they lag equally. What differs is the response to a *sudden* move: the newest close gets weight $2/(n+1)$ in the EMA versus $1/n$ in the SMA, almost double, so the EMA bends sooner after a shock.

There's no free lunch here. Less lag always means more noise passing through, and more noise means more false signals.

## Crossovers

A **crossover** is the moment one line moves from below another to above it. Formally, `crossesAbove` is true on bar $t$ when

$$
\text{fast}_{t-1} \le \text{slow}_{t-1} \quad \text{and} \quad \text{fast}_t > \text{slow}_t
$$

The classic examples are price crossing its own MA, or a fast MA crossing a slow one, as in the famous 50/200-day "golden cross".

Because both averages lag, a crossover confirms a trend *after* it has started and exits *after* it has turned. You give up the beginning and the end of every move and hope to capture the middle. When markets trend for a long time, the middle can be large. When they move sideways, the lines weave around each other and produce **whipsaws**: a string of small losing trades, each paying costs. Whether a crossover system makes money depends on how much of each kind of market it meets, which no indicator can tell you in advance.

> [!WARNING]
> Choosing MA periods is the easiest way to overfit. Test 50 combinations of fast and slow lengths and one will look great by chance. Use the Robustness tab's parameter sweep and look for a broad plateau of decent results, not a single bright spike.

## Practical pitfalls

- **Warm-up.** SMA(200) needs 200 bars before its first value. The Lab computes indicators on the full history, so your test window isn't shortened, but on short histories, such as about 60 days of Yahoo `15m` data, a long MA can consume much of the data.
- **Seed dependence.** An EMA's early values depend on where the data starts. After a few multiples of $n$ bars the seed's influence fades, but two platforms with different start dates can disagree slightly.
- **Periods are timeframe-specific.** A 50-period MA on hourly bars covers about two days of crypto trading, not 50 days.
- **Absolute price levels.** MAs are in price units, so rules like "fast MA 2 points above slow MA" don't transfer between instruments. Use percentages instead.

> [!KEY]
> Every moving average trades lag for smoothness. SMA and EMA have the same average lag on a steady trend, but the EMA reacts faster to shocks, while WMA and HMA cut lag at the cost of noise and overshoot. Crossovers are late by design: they can only catch the middle of a trend and they whipsaw in ranges, so validate them across markets and parameter neighbourhoods, never on one lucky setting.

```lab
{
  "template": "sma-crossover",
  "symbol": "^NSEI",
  "source": "yahoo",
  "interval": "1d",
  "title": "Try it: the Golden Cross on the NIFTY 50",
  "description": "Run the 50/200 SMA crossover on the NIFTY 50. On the Overview tab, compare max drawdown and exposure with buy & hold: the slow crossover may sit out part of a long decline, but it also re-enters late. Then open the Robustness tab's parameter sweep and check whether neighbouring period pairs give similar results or whether the default is an isolated spike."
}
```

```lab
{
  "template": "ema-crossover",
  "symbol": "BTCUSDT",
  "source": "binance",
  "interval": "1d",
  "title": "Try it: a faster EMA 12/26 crossover on Bitcoin",
  "description": "This version uses faster EMAs plus a 2×ATR trailing stop. On the Trades tab, look at the exit-reason breakdown (crossover signal versus trailing stop) and the win/loss streaks. Runs of small losses usually line up with sideways stretches on the chart, which is the whipsaw cost of a trend-following MA system."
}
```

```quiz
{
  "questions": [
    {
      "q": "What smoothing factor α does the Lab use for a 9-period EMA?",
      "options": [
        "1/9 ≈ 0.111",
        "1/10 = 0.1",
        "2/10 = 0.2",
        "2/9 ≈ 0.222"
      ],
      "answer": 2,
      "explain": "α = 2/(n + 1) = 2/10 = 0.2. Note that 1/n is Wilder's smoothing (used by RSI, ATR and ADX), which is a different, slower average."
    },
    {
      "q": "Today's close is lower than yesterday's, yet the 20-day SMA rose. What is the most likely explanation?",
      "options": [
        "The close that dropped out of the window (20 bars ago) was even lower than today's close",
        "The SMA is computed from the high, not the close",
        "The SMA was seeded incorrectly",
        "Smoothing always makes the SMA move opposite to price"
      ],
      "answer": 0,
      "explain": "The SMA changes by (new close − dropped close)/n. If the price leaving the window was lower than today's close, the SMA rises even though price fell today: the drop-off effect."
    },
    {
      "q": "On a long, perfectly steady uptrend, how does the lag of a 20-period EMA compare with a 20-period SMA?",
      "options": [
        "The EMA has no lag",
        "The EMA lags about twice as much",
        "The EMA lags about a third as much",
        "They lag by about the same amount, 9.5 bars, though the EMA reacts more strongly to a sudden new move"
      ],
      "answer": 3,
      "explain": "With α = 2/(n + 1), the EMA's average data age equals the SMA's, (n − 1)/2 = 9.5 bars. The EMA's advantage is the larger weight on the newest bar, so it bends sooner after a shock."
    },
    {
      "q": "A 20/50 MA crossover strategy makes many small losing trades during a year when the market moved sideways. What is happening?",
      "options": [
        "The indicator is broken and needs a shorter period",
        "Whipsaws: in a range the lagging averages cross back and forth, and each cross triggers a trade that loses a little and pays costs",
        "The engine is filling at the wrong price",
        "Crossover systems only work on weekly data"
      ],
      "answer": 1,
      "explain": "Whipsaws are an inherent cost of trend-following with lagging averages. Shortening the periods usually makes them more frequent, not less. Accepting them is the price of being positioned when a long trend does arrive."
    }
  ]
}
```
