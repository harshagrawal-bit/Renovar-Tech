---
title: RSI and momentum oscillators
summary: RSI with Wilder's smoothing worked out by hand, plus Stochastic, Williams %R and Rate of Change, and why overbought is not a sell signal.
minutes: 12
---

## Momentum: measuring the push

Moving averages tell you where price has been on average. **Momentum indicators** ask a different question: *how hard has price been pushing, and in which direction?* Most are scaled to a fixed range such as 0 to 100, which makes them easy to read and dangerously easy to over-interpret.

## RSI: the share of movement that was up

The Relative Strength Index, introduced by J. Welles Wilder in 1978, compares the size of recent up-moves with recent down-moves.

**Step 1: split each change into a gain and a loss.**

$$
\Delta_t = C_t - C_{t-1}, \qquad G_t = \max(\Delta_t, 0), \qquad L_t = \max(-\Delta_t, 0)
$$

**Step 2: seed the averages.** The first average gain is the simple mean of the first $n$ gains, and likewise for losses.

**Step 3: smooth with Wilder's method.** After the seed, each new value is folded in with weight $1/n$:

$$
\text{AG}_t = \frac{(n-1)\,\text{AG}_{t-1} + G_t}{n}, \qquad \text{AL}_t = \frac{(n-1)\,\text{AL}_{t-1} + L_t}{n}
$$

This is an exponential average with $\alpha = 1/n$, often called RMA. It's much slower than a standard EMA of the same length: Wilder's 14 behaves like a standard EMA of about 27, since $1/14 = 2/(27+1)$.

**Step 4: convert to a 0 to 100 scale.**

$$
\text{RS}_t = \frac{\text{AG}_t}{\text{AL}_t}, \qquad \text{RSI}_t = 100 - \frac{100}{1 + \text{RS}_t}
$$

If $\text{AL}_t = 0$, RSI is 100. A little algebra gives a more intuitive form:

$$
\text{RSI}_t = 100 \times \frac{\text{AG}_t}{\text{AG}_t + \text{AL}_t}
$$

RSI is simply the **percentage of recent average movement that was upward**. RSI 70 means 70% of the smoothed movement was up. It says nothing about whether the price is cheap or expensive.

### Worked example

The default period is 14; we'll use $n = 5$ to keep the numbers short. Closes: 100, 102, 101, 104, 103, 106.

| Change | +2 | −1 | +3 | −1 | +3 |
| --- | --- | --- | --- | --- | --- |
| Gain | 2 | 0 | 3 | 0 | 3 |
| Loss | 0 | 1 | 0 | 1 | 0 |

Seed: $\text{AG} = (2+0+3+0+3)/5 = 1.6$ and $\text{AL} = (0+1+0+1+0)/5 = 0.4$. So $\text{RS} = 4$ and $\text{RSI} = 100 - 100/5 = 80$.

The next close is 104, a change of −2. Apply Wilder smoothing:

$$
\text{AG} = \frac{4 \times 1.6 + 0}{5} = 1.28, \qquad \text{AL} = \frac{4 \times 0.4 + 2}{5} = 0.72
$$

$\text{RS} = 1.28 / 0.72 \approx 1.778$, so $\text{RSI} = 100 - 100/2.778 = 64.0$. One down bar knocked 16 points off. Short periods make RSI jumpy; RSI(2), used in the Connors-style pullback template, can swing from above 90 to below 10 in a couple of bars.

## Overbought is not a sell signal

The textbook reading is that RSI above 70 is **overbought** and below 30 is **oversold**. The words suggest "too high, so it will fall". The formula says something else: above 70 simply means up-moves have dominated recently.

That's exactly what a strong uptrend looks like. In a powerful trend, RSI can stay above 70 for weeks while price keeps rising, and selling every time it crosses 70 means repeatedly stepping in front of the trend. In a crash, "oversold" can become more oversold. Practitioners often observe that RSI's typical range itself shifts with the trend, spending more time in the upper half during uptrends and the lower half during downtrends.

Two honest ways to use RSI:

- **As a pullback trigger inside a trend.** Buy oversold readings only when a slower filter says the long-term trend is up. The `rsi-reversion` template requires price above its 200-day SMA; `rsi2-pullback` does the same with RSI(2).
- **As a momentum gauge.** Treat RSI above 50 as "up-moves dominate" and use it to confirm or filter other signals rather than to fade them.

> [!WARNING]
> Different platforms compute RSI differently: Wilder smoothing versus an EMA or SMA, and different seeds. If your RSI doesn't match a chart elsewhere, check the smoothing before anything else. The Lab uses Wilder's smoothing seeded with a simple average.

## Stochastic oscillator: where did we close in the range?

The Stochastic asks where the close sits within the recent high-low range. With $\text{HH}_n$ the highest high and $\text{LL}_n$ the lowest low of the last $n$ bars:

$$
\%K_{\text{raw}} = 100 \times \frac{C_t - \text{LL}_n}{\text{HH}_n - \text{LL}_n}
$$

The Lab then smooths: $\%K$ is the SMA of the raw values over `kSmooth` bars, and $\%D$ is the SMA of $\%K$ over `dPeriod` bars. Defaults are 14, 3 and 3.

**Example.** Over the last 14 bars the high is 110 and the low is 100, and today closes at 108: raw $\%K = 100 \times 8/10 = 80$. If the last three raw values were 70, 75 and 80, then $\%K = 75$. If the last three $\%K$ values were 65, 70 and 75, then $\%D = 70$.

The Stochastic measures *location*, not speed. It is near 100 whenever price closes near the top of its range, which in a trend can happen bar after bar. If the range collapses to zero ($\text{HH} = \text{LL}$), it's undefined.

## Williams %R

Williams %R is the same idea, inverted and unsmoothed:

$$
\%R = -100 \times \frac{\text{HH}_n - C_t}{\text{HH}_n - \text{LL}_n}
$$

It runs from −100 to 0. With the numbers above, $\%R = -100 \times 2/10 = -20$, near the top of the range. It always equals raw $\%K - 100$, so it carries no information the Stochastic doesn't.

## Rate of Change (ROC)

ROC is the plainest momentum measure: the percentage change over $n$ bars.

$$
\text{ROC}_t = 100 \times \frac{C_t - C_{t-n}}{C_{t-n}}
$$

If price is 110 today and was 100 ten bars ago, ROC(10) = 10%. It's unbounded, unsmoothed and honest about what it is. A positive ROC over a long window is a common, simple trend filter. One quirk is the **base effect**: ROC can change sharply because of the old price leaving the window, not today's price.

## Side by side

| Indicator | Range | What it measures | Lab defaults |
| --- | --- | --- | --- |
| RSI | 0 to 100 | Share of smoothed movement that was up | period 14 |
| Stochastic | 0 to 100 | Close's location in the n-bar range, smoothed | 14, 3, 3 |
| Williams %R | −100 to 0 | Same location, inverted and raw | period 14 |
| ROC | Unbounded (%) | Percentage change over n bars | period 10 |

## Practical pitfalls

- **Thresholds are parameters.** 70/30, 80/20 and 90/10 are conventions. Optimising them is curve-fitting unless the result holds across markets and periods.
- **Bounded indicators saturate.** Once RSI is at 95, it can't tell you how much stronger the trend has become.
- **Mean-reversion signals have a particular risk shape.** Buying weakness often wins small and frequently, then occasionally loses large when weakness keeps going. Check MAE and the worst trades, not just the win rate.

> [!KEY]
> RSI is the share of recent smoothed movement that was upward, computed with Wilder's slow $1/n$ smoothing. Overbought means strong, not expensive, so fading it in a strong trend is risky without a trend filter. Stochastic and %R measure where the close sits in its range, and ROC measures raw percentage change. All are weak signals on their own and must be validated.

```lab
{
  "template": "rsi-reversion",
  "symbol": "HDFCBANK.NS",
  "source": "yahoo",
  "interval": "1d",
  "title": "Try it: RSI mean reversion with a trend filter",
  "description": "Buys when RSI(14) drops below 30 while price is above its 200-day SMA, and exits when RSI rises above 55. On the Trades tab, compare the win rate with the size of the worst losses, and check MAE to see how far trades went against you before recovering. Then open Robustness and look at the random-entry test: do these entries beat random entries with the same holding times?"
}
```

```lab
{
  "template": "stoch-oversold",
  "symbol": "EURUSD=X",
  "source": "yahoo",
  "interval": "1d",
  "title": "Try it: Stochastic oversold turns on EUR/USD",
  "description": "Forex has no meaningful volume, but the Stochastic only needs high, low and close. Run the template and compare max drawdown and net profit with buy & hold on the Overview tab. Then scan the Trades tab: how many entries came during steady declines, where oversold readings kept getting more oversold?"
}
```

```quiz
{
  "questions": [
    {
      "q": "With Wilder smoothing, the current average gain is 0.9 and the current average loss is 0.3. What is the RSI?",
      "options": [
        "66.7",
        "75.0",
        "90.0",
        "30.0"
      ],
      "answer": 1,
      "explain": "RS = 0.9 / 0.3 = 3, so RSI = 100 − 100/(1 + 3) = 75. Equivalently, 100 × 0.9/(0.9 + 0.3) = 75: three quarters of the recent smoothed movement was upward."
    },
    {
      "q": "During a strong rally, a stock's RSI(14) stays above 70 for five weeks. What is the most accurate interpretation?",
      "options": [
        "The stock is overvalued and should be sold",
        "The indicator is malfunctioning",
        "RSI above 70 guarantees a pullback within 14 bars",
        "Up-moves have strongly dominated recent movement, which is what a strong trend looks like; it is not by itself evidence of a coming reversal"
      ],
      "answer": 3,
      "explain": "RSI measures the share of recent movement that was up, not value. In persistent trends it can stay overbought for a long time, which is why fading RSI without a trend filter is risky."
    },
    {
      "q": "Your RSI(14) values differ from those on another charting site for the same data. What is the most likely cause?",
      "options": [
        "One of the sites uses the high instead of the close",
        "RSI is random and never matches between platforms",
        "The other site smooths gains and losses differently (for example a standard EMA or SMA instead of Wilder's 1/n) or seeds the average differently",
        "The other site uses a 0 to 1 scale"
      ],
      "answer": 2,
      "explain": "RSI's smoothing method and seed are the usual sources of mismatch. Wilder's α = 1/14 is much slower than an EMA's α = 2/15, so the values can differ noticeably."
    },
    {
      "q": "Williams %R(14) reads −10. What does that tell you?",
      "options": [
        "The close is near the top of the 14-bar high-low range; the raw Stochastic %K would be 90",
        "Price has fallen 10% over 14 bars",
        "The close is near the bottom of its 14-bar range",
        "Momentum is negative, so the trend is down"
      ],
      "answer": 0,
      "explain": "%R = raw %K − 100, so −10 corresponds to a raw %K of 90: the close sits 90% of the way up the recent range. The minus sign is a convention, not a sign of falling prices."
    }
  ]
}
```
