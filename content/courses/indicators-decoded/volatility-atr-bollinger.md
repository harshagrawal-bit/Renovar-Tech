---
title: Volatility with ATR, Bollinger, Keltner and Donchian
summary: True Range and Wilder's ATR, Bollinger Bands with %B and bandwidth, Keltner and Donchian channels, and how to use ATR to set stop distances and position sizes.
minutes: 12
---

## Why volatility matters

Direction gets all the attention, but **volatility**, how much price typically moves, quietly controls everything else: how far away a sensible stop is, how large a position you can afford, and whether a "big move" is big at all. A 2% day is dramatic for a utility stock and routine for Bitcoin. Volatility indicators give you a ruler in the instrument's own units.

## True Range

The simplest measure of a bar's movement is its range, $H - L$. But it misses **gaps**: if a stock closes at 100 and the next bar trades between 105 and 108, the range is 3 while the real movement since the last close was 8. Wilder's **True Range** fixes this by including the previous close:

$$
\text{TR}_t = \max\Big(H_t - L_t,\; |H_t - C_{t-1}|,\; |L_t - C_{t-1}|\Big)
$$

| Case | Previous close | High | Low | Three candidates | TR |
| --- | --- | --- | --- | --- | --- |
| Normal bar | 100 | 103 | 99 | 4, 3, 1 | 4 |
| Gap up | 100 | 108 | 105 | 3, 8, 5 | 8 |

## Average True Range (ATR)

ATR is the Wilder-smoothed average of TR, seeded with the simple mean of the first $n$ values (default $n = 14$):

$$
\text{ATR}_t = \frac{(n-1)\,\text{ATR}_{t-1} + \text{TR}_t}{n}
$$

**Example.** Yesterday's ATR(14) was 3.00, and today is the gap bar with TR = 8:

$$
\text{ATR} = \frac{13 \times 3.00 + 8}{14} = \frac{47}{14} \approx 3.357
$$

One violent bar raised ATR by about 12%, and it will take many quiet bars to bring it back down. ATR is in price units: 3.36 on a 100 stock means a typical bar spans about 3.4% of price. To compare instruments, use ATR as a percentage of price.

## Bollinger Bands

Bollinger Bands wrap a moving average in a volatility envelope based on the **standard deviation of closes**:

$$
\text{Mid}_t = \text{SMA}_n(C)_t, \qquad \sigma_t = \sqrt{\frac{1}{n}\sum_{i=0}^{n-1}\big(C_{t-i} - \text{Mid}_t\big)^2}
$$

$$
\text{Upper}_t = \text{Mid}_t + k\,\sigma_t, \qquad \text{Lower}_t = \text{Mid}_t - k\,\sigma_t
$$

Defaults are $n = 20$ and $k = 2$. Note the $\frac{1}{n}$: the Lab uses the **population** standard deviation, as John Bollinger specifies, not the sample version that divides by $n - 1$. Two derived outputs are useful:

$$
\%B_t = \frac{C_t - \text{Lower}_t}{\text{Upper}_t - \text{Lower}_t}, \qquad \text{Bandwidth}_t = \frac{\text{Upper}_t - \text{Lower}_t}{\text{Mid}_t}
$$

$\%B$ places the close within the bands: 0 at the lower band, 0.5 at the middle, 1 at the upper band, and outside 0 to 1 when price is beyond them. Bandwidth measures how wide the bands are relative to price; some platforms show it multiplied by 100.

### Worked example

Use $n = 5$, $k = 2$ and closes 20, 22, 21, 23, 24.

- Mean: $110 / 5 = 22$.
- Squared deviations: $4, 0, 1, 1, 4$, summing to 10. Population variance: $10/5 = 2$, so $\sigma = \sqrt{2} \approx 1.414$.
- Bands: upper $= 22 + 2 \times 1.414 = 24.83$, lower $= 22 - 2.83 = 19.17$.
- $\%B$ for the last close of 24: $(24 - 19.17)/(24.83 - 19.17) = 4.83/5.66 \approx 0.85$.
- Bandwidth: $5.66 / 22 \approx 0.257$.

With the sample standard deviation ($\div 4$), $\sigma$ would be about 1.581 and the bands noticeably wider, a common reason two platforms' bands disagree.

> [!NOTE]
> You may hear that price stays inside 2-sigma bands about 95% of the time. That figure assumes independent, normally distributed prices, and markets are neither. Treat a band touch as "unusually far from the recent average", not as a statistically rare event that must reverse.

**The squeeze.** Volatility tends to cluster: calm periods and wild periods each persist for a while. Bandwidth at a multi-month low marks an unusually calm stretch, and calm stretches are often followed by larger moves. But a squeeze says nothing about *direction*.

## Keltner channels

Keltner channels replace standard deviation with ATR. In its modern form, the middle line is a moving average of price, typically a 20-period EMA, and the bands sit a multiple of ATR away:

$$
\text{Upper} = \text{Mid} + m \cdot \text{ATR}, \qquad \text{Lower} = \text{Mid} - m \cdot \text{ATR}
$$

Lab defaults: period 20, multiplier 2, ATR period 10. Because ATR changes more slowly than the standard deviation of closes, Keltner channels are smoother than Bollinger Bands. When the Bollinger Bands contract inside the Keltner channels, many traders call that a squeeze.

## Donchian channels

Donchian channels are the simplest of all. The upper line is the highest high of the last $n$ bars, the lower line is the lowest low, and the middle is halfway between. They're the basis of the famous Turtle rules: buy a 20-bar high, exit on a 10-bar low.

One trap catches almost everyone. If the channel **includes the current bar**, as causal indicators in the Lab do, then the close can never be above the upper line, because the close can't exceed the bar's own high, which is part of the channel. A rule like "close crosses above the 20-bar high" then never fires. Compare against the **previous bar's** channel instead, using `offset: 1` in the visual builder.

## Comparing the envelopes

| Indicator | Width is based on | Character |
| --- | --- | --- |
| Bollinger | Standard deviation of closes | Reacts quickly to volatility changes; typical for mean-reversion rules |
| Keltner | ATR | Smoother; includes gaps via True Range |
| Donchian | Highest high and lowest low | No averaging; steps up and down; typical for breakout rules |

## Using ATR for stops and position size

ATR's most practical use is **scaling risk to the market's own noise**. A stop placed $m \times \text{ATR}$ from entry is equally "far" in noise terms on a quiet stock and a wild one. You can then size the position so each trade risks a fixed fraction of equity:

$$
\text{units} = \frac{\text{risk fraction} \times \text{equity}}{m \times \text{ATR}}
$$

**Example.** Equity 10,000, risking 1% (100) per trade with a $2 \times \text{ATR}$ stop. Both stocks trade at 150.

| | Stock A | Stock B |
| --- | --- | --- |
| ATR | 2.50 | 6.00 |
| Stop distance ($2 \times$ ATR) | 5.00 | 12.00 |
| Units ($100 \div$ stop distance) | 20 | 8.33 |
| Position value | 3,000 (30% of equity) | 1,250 (12.5% of equity) |

Both trades risk 100 if the stop fills at its level, but the volatile stock gets a much smaller position. Two cautions: a gap can jump past the stop, so the planned risk is not the maximum loss; and ATR itself lags, so it can understate risk at the start of a volatility spike.

In the Lab, the visual builder supports ATR-based stop-losses, take-profits and trailing stops. Sizing there is a percentage of equity, so an ATR stop changes your exit, not your size. For risk-based sizing like the table above, see the `code-volatility-breakout` template.

> [!KEY]
> True Range captures gaps, and ATR is its Wilder-smoothed average in price units. Bollinger Bands use population standard deviation around an SMA, Keltner uses ATR around an average, and Donchian uses raw highs and lows. For breakouts, compare against the previous bar's channel. ATR's best job is practical: placing stops relative to noise and sizing positions so each trade risks a similar amount.

```lab
{
  "template": "bollinger-reversion",
  "symbol": "RELIANCE.NS",
  "source": "yahoo",
  "interval": "1d",
  "title": "Try it: Bollinger Band reversion on Reliance",
  "description": "Buys when the close crosses below the lower band and exits at the middle band. On the Trades tab, look at the P&L histogram and MAE. Mean-reversion systems often show many small wins and a few large losses, so check whether that's true here. Then compare max drawdown with buy & hold on the Overview tab."
}
```

```lab
{
  "template": "donchian-breakout",
  "symbol": "GC=F",
  "source": "yahoo",
  "interval": "1d",
  "title": "Try it: Turtle-style breakout on gold futures",
  "description": "Buys a 20-bar high breakout, exits on a 10-bar low, with a 2×ATR stop. On the Trades tab, check the exit-reason breakdown (channel exit versus ATR stop) and the win/loss streaks. Breakout systems usually depend on a few large winners, so see how much of the total profit came from the best handful of trades. Remember that GC=F is a continuous futures series that may contain roll jumps."
}
```

```quiz
{
  "questions": [
    {
      "q": "Yesterday's close was 50. Today's high is 47 and low is 45 after a gap down. What is today's True Range?",
      "options": [
        "2",
        "3",
        "5",
        "50"
      ],
      "answer": 2,
      "explain": "TR = max(H − L, |H − C_prev|, |L − C_prev|) = max(2, 3, 5) = 5. The gap from 50 down to 45 counts as real movement, which a plain high-minus-low range would miss."
    },
    {
      "q": "A stock's Bollinger %B is 1.2. What does that mean?",
      "options": [
        "The close is above the upper band, by 20% of the band width",
        "The close is 1.2 standard deviations above the middle band",
        "The bands are 1.2% wide",
        "The close is 20% above the middle band"
      ],
      "answer": 0,
      "explain": "%B = (C − Lower)/(Upper − Lower). A value of 1 is exactly at the upper band, so 1.2 is beyond it by 0.2 band widths. With k = 2, that is 2.8 standard deviations above the middle, not 1.2."
    },
    {
      "q": "Your equity is 20,000 and you risk 0.5% per trade with a stop 2.5 × ATR away. ATR is 4.00. How many units should you buy?",
      "options": [
        "25",
        "40",
        "5",
        "10"
      ],
      "answer": 3,
      "explain": "Risk = 0.5% × 20,000 = 100. Stop distance = 2.5 × 4.00 = 10. Units = 100 / 10 = 10. If the stop fills at its level, the loss is 100, or more if price gaps through it."
    },
    {
      "q": "A rule 'close crosses above Donchian(20) upper' never triggers a single trade. What is the most likely reason?",
      "options": [
        "Donchian channels only work on futures",
        "The channel includes the current bar, whose high is at least the close, so the close can never exceed it; compare with the previous bar's channel (offset 1)",
        "The period is too short",
        "Donchian channels are smoothed with an EMA, so they lag too much"
      ],
      "answer": 1,
      "explain": "When the current bar is part of the 20-bar high, the close can at most equal it. Breakout rules need the channel as it stood before this bar, which is what offset 1 provides."
    }
  ]
}
```
