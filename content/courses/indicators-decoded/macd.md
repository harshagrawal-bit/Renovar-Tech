---
title: MACD
summary: The MACD line, signal line and histogram computed step by step, what the zero line really means, and why divergences are much harder to code than to spot.
minutes: 11
---

## The idea: the gap between two averages

MACD (Moving Average Convergence Divergence), developed by Gerald Appel, starts from a simple observation. When a fast EMA pulls away above a slow EMA, recent prices are rising faster than older ones, which is upward momentum. When the gap narrows, momentum is fading. MACD measures that gap and then tracks how it changes.

It has three parts:

$$
\text{MACD}_t = \text{EMA}_{12}(C)_t - \text{EMA}_{26}(C)_t
$$

$$
\text{Signal}_t = \text{EMA}_{9}(\text{MACD})_t
$$

$$
\text{Hist}_t = \text{MACD}_t - \text{Signal}_t
$$

The Lab's defaults are fast 12, slow 26 and signal 9, and every EMA uses $\alpha = 2/(n+1)$ seeded with an SMA. Read the three layers as position, smoothed position and change:

- **MACD line**: how far the fast average is above or below the slow one, which you can read as momentum.
- **Signal line**: a smoothed, slower copy of the MACD line.
- **Histogram**: the gap between them, a rough measure of whether momentum is *accelerating* or *decelerating*.

### Warm-up

EMA(26) produces its first value at bar 26. The signal line then needs 9 MACD values for its own seed, so it first appears around bar 34. Any rule that uses the signal or histogram is `NaN`, and therefore false, until then.

## What the common events mean

| Event | What it literally means | Common reading |
| --- | --- | --- |
| MACD crosses above signal | The gap between the EMAs has risen above its own recent (smoothed) value | Short-term momentum improving |
| MACD crosses above zero | EMA(12) crossed above EMA(26) | Medium-term trend turned up |
| Histogram positive but shrinking | MACD is still above signal, but the gap is closing | Upward momentum fading, not yet reversing |
| Divergence | Price and MACD disagree about new highs or lows | Possible exhaustion |

The second row is worth pausing on. **A MACD zero-line cross is exactly an EMA 12/26 crossover.** There is no extra information in it; it's the moving-average crossover from the previous lesson, drawn in a different pane.

## Worked example

Suppose yesterday's values were $\text{EMA}_{12} = 101.00$, $\text{EMA}_{26} = 100.00$ and $\text{Signal} = 0.80$. So yesterday's MACD was 1.00 and the histogram was $1.00 - 0.80 = 0.20$.

Today the close is 107.50. The EMA update is easiest in the form $\text{EMA}_t = \text{EMA}_{t-1} + \alpha\,(C_t - \text{EMA}_{t-1})$:

$$
\text{EMA}_{12} = 101.00 + \tfrac{2}{13}(107.50 - 101.00) = 101.00 + 1.00 = 102.00
$$

$$
\text{EMA}_{26} = 100.00 + \tfrac{2}{27}(107.50 - 100.00) = 100.00 + 0.5556 = 100.5556
$$

$$
\text{MACD} = 102.00 - 100.5556 = 1.4444
$$

The signal line uses $\alpha = 2/10 = 0.2$:

$$
\text{Signal} = 0.80 + 0.2\,(1.4444 - 0.80) = 0.9289, \qquad \text{Hist} = 1.4444 - 0.9289 = 0.5156
$$

| | Yesterday | Today |
| --- | --- | --- |
| MACD | 1.0000 | 1.4444 |
| Signal | 0.8000 | 0.9289 |
| Histogram | 0.2000 | 0.5156 |

One strong close lifted the MACD line by 44% and the histogram to more than 2.5 times its previous value. That shows the layers' sensitivity: the histogram is a difference of differences, so it's the most responsive part and also the noisiest.

## MACD is measured in price units

MACD is a difference between two prices, so it's in the instrument's price units. A MACD of 2.0 is large for a stock trading at 40 and tiny for one trading at 4,000. Even for one instrument, a long history across very different price levels, Bitcoin at a few hundred versus tens of thousands for example, makes old and new MACD values incomparable.

That means **fixed MACD thresholds don't transfer**. A rule like "buy when MACD is above 1.5" might be meaningful on one stock and never trigger on another. Crossover rules (MACD versus its signal, MACD versus zero) don't have this problem because both sides share the same units.

If you need a level, normalise. The Percentage Price Oscillator divides by the slow EMA:

$$
\text{PPO}_t = 100 \times \frac{\text{EMA}_{12}(C)_t - \text{EMA}_{26}(C)_t}{\text{EMA}_{26}(C)_t}
$$

You can build it in a code strategy from two `ta.ema` series.

## Divergences, and why they're hard to code

A **bearish divergence** is when price makes a higher high but MACD makes a lower high: the new price extreme arrived with less momentum behind it. A **bullish divergence** is the mirror image, with a lower low in price and a higher low in MACD. On a chart, the good ones look obvious. Turning them into honest rules is hard, for four reasons.

1. **Swing points need the future.** A swing high is usually defined as a bar whose high exceeds the highs of the $k$ bars on *each side*. You only know that once $k$ more bars have printed. Code that marks the swing at the peak bar itself, before those bars exist, has lookahead bias.
2. **Every definition is a parameter.** How many bars on each side? How far apart can the two peaks be? How big must the difference be? Each choice changes the signals, and each one is a chance to overfit.
3. **Divergences can repeat.** A strong trend can produce several divergences in a row before it turns, or turn with no divergence at all.
4. **Memory is selective.** You remember divergences that preceded reversals and forget the many that didn't. That's selection bias, and a backtest is the cure for it only if the rule is defined causally.

Here's what an honest, causal swing check looks like in the code API. The peak is `k` bars in the past, and it is confirmed only now:

```js
// Was the bar k bars ago a swing high? We can only know this now,
// after k more bars have printed below it.
function swingHighConfirmed(high, k, last) {
  const candidate = last(high, k);
  if (!Number.isFinite(candidate)) return false;
  for (let j = 0; j <= 2 * k; j++) {
    if (j === k) continue;
    const h = last(high, j);
    if (!Number.isFinite(h) || h >= candidate) return false;
  }
  return true;
}
// inside onBar: swingHighConfirmed(data.high, 3, last)
```

Any trade based on this swing happens at least `k` bars after the peak, which is the honest cost of the pattern. The Robustness tab's **lookahead integrity test** re-runs your strategy on truncated history and flags past decisions that change, a reliable way to catch a divergence rule that peeks ahead.

> [!WARNING]
> If a divergence strategy's trades always enter right at the exact top or bottom, it is almost certainly using future bars to identify the swing. Real, causal divergence signals arrive late.

## Practical pitfalls

- **Signal-line crosses are frequent.** In choppy markets MACD and its signal cross often, producing many small trades. Filters such as "only when MACD is above zero", used in the `macd-momentum` template, cut the count, but they're also more parameters.
- **MACD inherits EMA lag.** It's built from moving averages, so it confirms turns late, just less late than the slow EMA alone.
- **12, 26 and 9 are conventions,** not discovered constants. Treat them like any other parameters: test the neighbourhood, not just the defaults.

> [!KEY]
> MACD is the gap between EMA(12) and EMA(26), the signal line is a 9-period EMA of that gap, and the histogram is their difference. A zero-line cross is just an EMA crossover. Because MACD is in price units, use crossovers or a normalised version rather than fixed levels. Divergences look obvious in hindsight, but coding them honestly requires delayed, causal swing detection, and the resulting signals arrive late.

```lab
{
  "template": "macd-momentum",
  "symbol": "AAPL",
  "source": "yahoo",
  "interval": "1d",
  "title": "Try it: MACD momentum on Apple",
  "description": "Enters when MACD crosses above its signal line while MACD is above zero. On the Overview tab, look at the win rate together with the profit factor; a modest win rate can still work if winners are bigger than losers. Then go to Robustness and check the random-entry test: do these entries rank clearly above random entries with the same holding times, or are they in the middle of the pack?"
}
```

```quiz
{
  "questions": [
    {
      "q": "The MACD line crosses above zero. What has happened, exactly?",
      "options": [
        "The histogram turned positive",
        "Price crossed above its 26-period EMA",
        "MACD crossed above its signal line",
        "EMA(12) crossed above EMA(26)"
      ],
      "answer": 3,
      "explain": "MACD = EMA(12) − EMA(26), so it's positive exactly when the fast EMA is above the slow one. A zero-line cross is an EMA 12/26 crossover in a different pane."
    },
    {
      "q": "The MACD histogram is positive but has shrunk for four bars in a row. What does that tell you?",
      "options": [
        "MACD is still above its signal line, but the gap is closing: upward momentum is decelerating, without having reversed yet",
        "The trend has already reversed downward",
        "MACD has crossed below zero",
        "Volume is falling"
      ],
      "answer": 0,
      "explain": "A positive histogram means MACD is above the signal; a shrinking one means the gap is narrowing. That's deceleration, which may or may not lead to a bearish cross."
    },
    {
      "q": "Why is a MACD divergence rule hard to backtest honestly?",
      "options": [
        "MACD is undefined during divergences",
        "Confirming a swing high or low requires bars that come after it, so an honest rule can only act with a delay, and the swing definitions add many tunable parameters",
        "The engine doesn't allow MACD in code strategies",
        "Divergences only occur on weekly charts"
      ],
      "answer": 1,
      "explain": "A peak is only a peak once later bars fail to exceed it. Code that labels the peak at the peak bar uses future data. Causal detection works, but it is late and requires choices that invite overfitting."
    },
    {
      "q": "A rule 'buy when MACD is above 1.5' worked on one stock but never triggers on another. Why?",
      "options": [
        "The second stock has less volume",
        "MACD only works on indices",
        "MACD is in price units, so the same number means very different things for instruments at different price levels",
        "The signal period must be changed for each stock"
      ],
      "answer": 2,
      "explain": "MACD is a price difference. On a low-priced stock 1.5 may be unreachable, while on a high-priced one it's trivial. Use crossovers or a percentage version such as PPO for rules that transfer between instruments."
    }
  ]
}
```
