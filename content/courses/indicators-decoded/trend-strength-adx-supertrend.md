---
title: Trend strength with ADX, Supertrend and Parabolic SAR
summary: How +DI, −DI and ADX are built, how Supertrend and Parabolic SAR trail price, and how to think about trending versus ranging regimes without fooling yourself.
minutes: 12
---

## Two different questions

"Is the market trending?" hides two separate questions: **which way** is price moving, and **how strongly**? Most indicators blur the two. Wilder's Directional Movement system separates them cleanly. The +DI and −DI lines answer *which way*, and ADX answers *how strongly*, deliberately ignoring direction.

## Directional movement

Compare each bar with the previous one. The **up move** is how much further the high reached, and the **down move** is how much further the low fell:

$$
\text{up}_t = H_t - H_{t-1}, \qquad \text{down}_t = L_{t-1} - L_t
$$

Only the larger of the two counts, and only if it's positive:

$$
\text{DM}^+_t = \begin{cases} \text{up}_t & \text{if } \text{up}_t > \text{down}_t \text{ and } \text{up}_t > 0 \\ 0 & \text{otherwise} \end{cases}
\qquad
\text{DM}^-_t = \begin{cases} \text{down}_t & \text{if } \text{down}_t > \text{up}_t \text{ and } \text{down}_t > 0 \\ 0 & \text{otherwise} \end{cases}
$$

Next, $\text{DM}^+$, $\text{DM}^-$ and True Range are each smoothed with Wilder's method over $n$ bars (default 14), written here with a tilde. Dividing by ATR turns directional movement into a percentage of typical movement:

$$
\text{DI}^+ = 100 \times \frac{\widetilde{\text{DM}}^+}{\text{ATR}}, \qquad \text{DI}^- = 100 \times \frac{\widetilde{\text{DM}}^-}{\text{ATR}}
$$

Finally, the **directional index** DX measures how one-sided the movement is, and **ADX** smooths it once more with Wilder's method:

$$
\text{DX}_t = 100 \times \frac{|\text{DI}^+_t - \text{DI}^-_t|}{\text{DI}^+_t + \text{DI}^-_t}, \qquad \text{ADX}_t = \frac{(n-1)\,\text{ADX}_{t-1} + \text{DX}_t}{n}
$$

In the Lab, the `adx` indicator returns all three lines as `adx`, `plusDI` and `minusDI`.

## Worked example

The previous bar had high 50.0, low 48.0 and close 49.0. Today's bar has high 51.5, low 48.5 and close 51.0. Coming into today, the smoothed values ($n = 14$) were: ATR 2.00, smoothed $\text{DM}^+$ 0.60, smoothed $\text{DM}^-$ 0.30, and ADX 25.0.

**Raw values today.** Up move $= 51.5 - 50.0 = 1.5$ and down move $= 48.0 - 48.5 = -0.5$, so $\text{DM}^+ = 1.5$ and $\text{DM}^- = 0$. True Range $= \max(3.0,\ 2.5,\ 0.5) = 3.0$.

**Smoothing.** Each value moves $1/14$ of the way toward today's raw value:

| | Before | Today's raw value | After: (13 × before + raw) / 14 |
| --- | --- | --- | --- |
| ATR | 2.0000 | 3.0 | 2.0714 |
| Smoothed $\text{DM}^+$ | 0.6000 | 1.5 | 0.6643 |
| Smoothed $\text{DM}^-$ | 0.3000 | 0 | 0.2786 |

**Indicators.** $\text{DI}^+ = 100 \times 0.6643 / 2.0714 = 32.07$ and $\text{DI}^- = 100 \times 0.2786 / 2.0714 = 13.45$. Then

$$
\text{DX} = 100 \times \frac{32.07 - 13.45}{32.07 + 13.45} = 40.91, \qquad \text{ADX} = \frac{13 \times 25.0 + 40.91}{14} = 26.14
$$

A strong up bar pushed DX to about 41, but ADX only rose from 25.0 to 26.1. ADX is smoothed twice, so it's **slow**: it needs roughly $2n$ bars just to warm up, and it confirms trends well after they begin.

## Reading ADX

- **ADX has no direction.** A steady crash produces a high ADX just like a steady rally. Use +DI versus −DI for direction.
- **Levels are conventions.** Readings below about 20 are commonly read as weak or no trend, and above about 25 as trending. These are rules of thumb, not laws.
- **A falling ADX means weakening, not reversing.** ADX turning down from a high level says the trend has become less one-sided. Price may keep drifting the same way.

The `adx-trend` template combines both ideas: enter long when ADX is above 25 and $\text{DI}^+ > \text{DI}^-$, and exit when $\text{DI}^+$ drops below $\text{DI}^-$.

## Supertrend

Supertrend draws a single line that sits below price in an uptrend and above it in a downtrend, acting like a trailing stop that flips sides. It starts with bands around the bar's midpoint:

$$
\text{basic upper} = \frac{H + L}{2} + m \cdot \text{ATR}_n, \qquad \text{basic lower} = \frac{H + L}{2} - m \cdot \text{ATR}_n
$$

Lab defaults are $n = 10$ and $m = 3$. The key is the **ratchet**: during an uptrend the active lower band can only move up. If today's basic lower band is below yesterday's final band, yesterday's value is kept. The trend flips down when the close falls below the final lower band, at which point the line jumps above price to the final upper band, which can then only move down. The `direction` output is 1 in an uptrend and −1 in a downtrend.

**Worked example** (uptrend, $m = 3$):

| Day | Midpoint | ATR | Basic lower | Final lower band | Close | Direction |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | — | — | — | 95.00 | 97.00 | up |
| 2 | 100.00 | 2.00 | 94.00 | 95.00 (kept) | 99.00 | up |
| 3 | 102.50 | 2.10 | 96.20 | 96.20 (raised) | 101.80 | up |
| 4 | 97.50 | 2.30 | 90.60 | 96.20 (kept) | 95.80 | **flips down** |

On day 4 the basic band fell to 90.60, but the ratchet held the line at 96.20, so a close of 95.80 was enough to flip the trend. Without the ratchet, the line would have retreated as price dipped and volatility rose, which is exactly what a trailing stop must not do.

## Parabolic SAR

Wilder's Parabolic SAR ("stop and reverse") also trails price, but it *accelerates* as a trend extends:

$$
\text{SAR}_{t+1} = \text{SAR}_t + \text{AF}_t\,(\text{EP}_t - \text{SAR}_t)
$$

$\text{EP}$ is the extreme point of the current trend (the highest high in an uptrend). The acceleration factor AF starts at `step` (0.02), rises by 0.02 each time a new extreme is made, and is capped at `max` (0.20). In an uptrend, SAR is also never allowed above the lows of the previous two bars. When price touches SAR, the position reverses: the new SAR starts at the old EP and AF resets.

**Example.** SAR is 100.00, EP is 110 and AF is 0.02. Next bar: $\text{SAR} = 100 + 0.02 \times (110 - 100) = 100.20$. That bar makes a new high of 112, so EP becomes 112 and AF rises to 0.04. The following bar: $\text{SAR} = 100.20 + 0.04 \times (112 - 100.20) = 100.672$. Each new high makes the SAR close in faster.

Because SAR always holds a position, long or short, it takes every whipsaw in a sideways market.

## Trend versus range regimes

| | Trending regime | Ranging regime |
| --- | --- | --- |
| Typical signs | ADX elevated or rising; Supertrend rarely flips; price holds on one side of a long MA | ADX low or falling; frequent Supertrend and SAR flips; price weaves around its MAs |
| Approaches that suit it | Trend-following: crossovers, breakouts, Supertrend | Mean reversion: RSI pullbacks, Bollinger reversion |
| How those approaches get hurt | Whipsaws when the trend ends | Getting run over when a new trend starts |

It's tempting to build one strategy that switches between modes. Be careful. **Regime indicators lag too**: by the time ADX confirms a trend, part of it is over, and by the time it confirms a range, the range may be ending. A regime filter also adds parameters, such as the ADX threshold and its period, which are one more place to overfit.

> [!TIP]
> If you add a regime filter, judge it on the Robustness tab, not the Overview. A filter that genuinely helps should improve walk-forward results and survive a parameter sweep across nearby thresholds, not just raise in-sample profit.

> [!KEY]
> The +DI and −DI lines measure direction, and ADX measures how one-sided movement is, regardless of direction, slowly and with heavy lag. Supertrend and Parabolic SAR are trailing stops that flip sides: Supertrend ratchets with ATR, and SAR accelerates as a trend extends. Both suffer in ranges. Regime detection is useful but late, so validate any regime filter out of sample.

```lab
{
  "template": "adx-trend",
  "symbol": "QQQ",
  "source": "yahoo",
  "interval": "1d",
  "title": "Try it: ADX trend strength on the Nasdaq-100",
  "description": "Goes long when ADX is above 25 and +DI is above −DI, and exits when +DI falls below −DI. On the Overview tab, compare exposure and max drawdown with buy & hold: how much of the market's time does it sit out? Then use the Robustness parameter sweep to see whether the ADX threshold and period sit on a plateau or a spike."
}
```

```lab
{
  "template": "supertrend-trend",
  "symbol": "ETHUSDT",
  "source": "binance",
  "interval": "4h",
  "title": "Try it: Supertrend on 4-hour Ethereum",
  "description": "Goes long or short on Supertrend direction flips. On 4h bars it trades far more often than on daily bars, so watch the trade count and the win/loss streaks on the Trades tab, especially the runs of quick reversals during sideways periods. Then check the walk-forward analysis on the Robustness tab to see how the out-of-sample folds hold up."
}
```

```quiz
{
  "questions": [
    {
      "q": "Price has fallen steadily for two months. ADX(14) reads 45 and has started to decline. What does this tell you?",
      "options": [
        "A strong uptrend is beginning",
        "A strong trend (down, according to −DI above +DI) is becoming less one-sided; it doesn't by itself mean price will reverse",
        "The market is in a range",
        "ADX above 40 always signals an imminent reversal"
      ],
      "answer": 1,
      "explain": "ADX ignores direction: a steady decline produces a high ADX. A falling ADX from a high level means the movement is less one-sided than before. Price may still keep drifting down."
    },
    {
      "q": "During a Supertrend uptrend, today's basic lower band is below yesterday's final lower band, and the close stays above it. What happens to the Supertrend line?",
      "options": [
        "It drops to today's basic lower band",
        "It flips to the upper band",
        "It resets to the bar's midpoint",
        "It stays at yesterday's level, because in an uptrend the lower band can only ratchet up"
      ],
      "answer": 3,
      "explain": "The ratchet keeps the trailing line from retreating when volatility rises or price dips. It only moves up in an uptrend, or flips when the close falls below it."
    },
    {
      "q": "A Parabolic SAR uptrend begins with AF = 0.02 (step 0.02, max 0.20). Price then makes three new extreme highs. What is the AF now?",
      "options": [
        "0.02",
        "0.06",
        "0.08",
        "0.20"
      ],
      "answer": 2,
      "explain": "AF rises by the step each time a new extreme point is set: 0.02, then 0.04, 0.06 and 0.08 after three new highs. It keeps rising with further highs until it reaches the 0.20 cap."
    },
    {
      "q": "You add 'ADX above 20' as a filter to a breakout strategy, and in-sample profit improves. What is the most honest next step?",
      "options": [
        "Check whether the improvement holds out of sample and across nearby thresholds (walk-forward, parameter sweep), since the filter lags and adds parameters that can be overfit",
        "Publish it; higher profit proves the filter works",
        "Raise the threshold until profit is highest",
        "Remove the stop-loss, because the filter now handles risk"
      ],
      "answer": 0,
      "explain": "Regime filters are parameters too. An improvement that disappears out of sample, or only appears at one exact threshold, is probably noise that was fitted rather than an edge."
    }
  ]
}
```
