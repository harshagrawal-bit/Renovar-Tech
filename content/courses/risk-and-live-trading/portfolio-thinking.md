---
title: Portfolio thinking
summary: Why a single strategy is fragile, how correlation determines the benefit of combining strategies, and how to find diversification that is real rather than cosmetic.
minutes: 11
---

So far you've treated each strategy on its own. Professionals rarely trade that way. A single strategy is a single bet on a single kind of market behaviour, and even a good one will spend long stretches losing. Combining several strategies whose bad stretches *don't happen at the same time* is the most reliable way to smooth an equity curve. It is often called the only free lunch in finance.

The key word is *don't happen at the same time*. That is what correlation measures.

## Why one strategy is fragile

- **Regime dependence.** Trend systems struggle in chop, and mean-reversion systems struggle in crashes. Any single style has seasons when it doesn't work.
- **Hidden overfitting.** Despite every robustness check, some of your edge may be luck. One strategy means one roll of that die.
- **Market-specific shocks.** A rule change, an exchange outage, a delisting or a structural shift in one market can break a strategy permanently.
- **The discipline problem.** Long underwater periods are where traders abandon systems. A smoother combined curve is easier to stick with, as the [previous lessons](/learn/risk-and-live-trading/risk-of-ruin-and-psychology) showed.

## Correlation in one paragraph

The correlation $\rho$ between two return series runs from −1 to +1. At +1, they move in lockstep. At 0, they are unrelated. At −1, one rises exactly when the other falls. For strategies, what matters is the correlation of **strategy returns**, not of the underlying prices. A trend system and a mean-reversion system on the *same* index can have low correlation, because they are in the market at different times and profit from different behaviour.

## The math of combining

For two strategies with volatilities $\sigma_1$ and $\sigma_2$ and weights $w_1$ and $w_2$:

$$
\sigma_p = \sqrt{w_1^2\sigma_1^2 + w_2^2\sigma_2^2 + 2\,w_1 w_2\,\rho\,\sigma_1\sigma_2}
$$

The expected return of the mix is just the weighted average of the two. **Volatility, however, falls below the weighted average whenever $\rho < 1$.** Take two strategies that each have 20% volatility, split 50/50:

| Correlation $\rho$ | Portfolio volatility |
| --- | --- |
| +1.0 | 20.0% |
| +0.5 | 17.3% |
| 0.0 | 14.1% |
| −0.5 | 10.0% |

### Worked example

Strategies A and B each expect an 8% annual return with 20% volatility, so each has a return-to-volatility ratio of 0.40. Their correlation is 0.2. A 50/50 mix:

$$
\sigma_p = \sqrt{0.25 \cdot 400 + 0.25 \cdot 400 + 2 \cdot 0.25 \cdot 0.2 \cdot 400} = \sqrt{240} \approx 15.5\%
$$

The expected return is still 8%, but volatility drops to 15.5%, so the ratio rises from 0.40 to $8 / 15.5 \approx 0.52$. That is about 30% more return per unit of risk, without finding any new edge.

### Many strategies and the correlation floor

With $N$ strategies of equal volatility $\sigma$, equal weights and an average pairwise correlation $\rho$:

$$
\sigma_p = \sigma\sqrt{\rho + \frac{1-\rho}{N}}
$$

| $N$ | $\rho = 0$ | $\rho = 0.3$ | $\rho = 0.6$ |
| --- | --- | --- | --- |
| 1 | 20.0% | 20.0% | 20.0% |
| 2 | 14.1% | 16.1% | 17.9% |
| 5 | 8.9% | 13.3% | 16.5% |
| 10 | 6.3% | 12.2% | 16.0% |
| ∞ | 0% | 11.0% | 15.5% |

As $N$ grows, the second term vanishes and volatility approaches a floor of $\sigma\sqrt{\rho}$. **Correlation, not the number of strategies, sets the limit.** Ten strategies with a correlation of 0.6 are barely better than two. If all your strategies have the same Sharpe ratio, combining them can raise the Sharpe by at most a factor of $1/\sqrt{\rho}$, which is only about 1.29× at $\rho = 0.6$.

> [!WARNING]
> Correlations measured in calm periods tend to rise in sell-offs, just when you need diversification most. Check whether your strategies' drawdowns overlapped during the worst episodes in the data, not only their average correlation.

## Where real diversification comes from

| Source | Example | Why it can help |
| --- | --- | --- |
| **Different markets** | `SPY`, `GC=F`, `EURUSD=X`, `BTCUSDT` | Different economic drivers |
| **Different styles** | Trend following plus mean reversion | Different payoff profiles that tend to thrive in different regimes |
| **Different timeframes** | A daily system plus an hourly system | Different holding periods respond to different flows |
| **Different directions** | Long-only plus long/short | Some returns available in falling markets |

Watch out for **fake diversification**:

- The same trend system on `SPY` and `QQQ`. Both are large-cap US equity indices, so they usually move together.
- `^NSEI` and `^NSEBANK`. Banks are a large part of the NIFTY 50.
- The same strategy with slightly different parameters. That is one bet entered twice.

## Allocating between strategies

The simplest robust choices:

- **Equal weight**: easy, and hard to overfit.
- **Inverse-volatility weight**: give each strategy capital in proportion to $1/\sigma_i$, so that each contributes similar volatility. With A at 10% volatility and B at 30%, the weights are $\frac{1/10}{1/10 + 1/30} = 75\%$ and 25%. Each then contributes 7.5% of standalone volatility.

Resist optimising weights on backtest returns. Mean-variance optimisation is notoriously sensitive to estimated returns and tends to pile capital into whatever happened to perform best in-sample, which is overfitting at the portfolio level.

## Doing this with the Lab

The Lab tests one strategy on one instrument at a time, and each run assumes it has the whole account. Combining runs is your job:

1. **Run each candidate separately** with the same date window.
2. **Compare the Returns tab side by side.** Look at annual returns and monthly heatmaps. Do the bad years and months line up, or do they offset each other?
3. **Compare the underwater charts** on the Overview tab. Overlapping deep drawdowns mean the strategies share a weakness.
4. **Check correlation and beta** on the Risk tab. These are measured against buy and hold of the same instrument. A strategy with low beta to its own market adds more diversification to a portfolio that already holds that market.
5. **Split capital** when you go live. Two strategies each tested at 100% of equity can't both run at 100%.

> [!TIP]
> Add a strategy to your portfolio only if it has its own plausible edge *and* its drawdowns don't overlap much with what you already run. An uncorrelated strategy with no edge lowers volatility but drags down returns: a 50/50 mix with a zero-return, uncorrelated strategy of equal volatility cuts the return-to-risk ratio by about 30%.

```lab
{ "template": "supertrend-trend", "symbol": "GC=F", "source": "yahoo", "interval": "1d",
  "title": "Try it: a trend strategy on gold",
  "description": "Run this and note the annual returns on the Returns tab and the timing of the deepest drawdowns on the Overview tab. Then open the next lab (a mean-reversion strategy on the S&P 500) with the same date window. Did the two struggle in the same years? On the Risk tab, compare each strategy's correlation and beta to its own buy-and-hold benchmark." }
```

```lab
{ "template": "rsi2-pullback", "symbol": "SPY", "source": "yahoo", "interval": "1d",
  "title": "Try it: a mean-reversion strategy on the S&P 500",
  "description": "Compare this run's annual returns and underwater chart with the gold trend run. Write down the years when both lost money: those are the periods where your 'portfolio' wouldn't have been diversified. Then swap the symbol to QQQ and notice how similar the results stay, which is a reminder of what fake diversification looks like." }
```

> [!KEY]
> Combining strategies lowers volatility whenever their returns are less than perfectly correlated, and the correlation floor $\sigma\sqrt{\rho}$ caps the benefit. Seek diversification across markets, styles and timeframes, watch for correlations that jump in crises, keep allocation simple (equal or inverse-volatility weights), and only add strategies that have their own edge.

```quiz
{ "questions": [
  { "q": "Two strategies each have 20% volatility, combined 50/50 with correlation 0. What is the portfolio volatility?",
    "options": ["20%", "10%", "About 14.1%", "About 17.3%"],
    "answer": 2,
    "explain": "σp = √(0.25·400 + 0.25·400 + 0) = √200 ≈ 14.1%. At ρ = 0.5 it would be about 17.3%, and at ρ = −0.5 it would be 10%." },
  { "q": "You run 10 strategies with an average pairwise correlation of 0.6. Why is adding an 11th similar strategy nearly pointless for risk reduction?",
    "options": ["Volatility is already close to the floor σ√ρ, which depends on correlation, not on the number of strategies", "The Lab can only test 10 strategies", "Correlation increases with each new strategy", "Volatility always falls by 1/N"],
    "answer": 0,
    "explain": "σp = σ√(ρ + (1 − ρ)/N). With ρ = 0.6, the floor is σ√0.6 ≈ 0.77σ, and at N = 10 you are already at 0.8σ. Only lower-correlation additions help much." },
  { "q": "Which pair offers the most genuine diversification?",
    "options": ["A trend system on SPY and the same system on QQQ", "A trend system on GC=F and a mean-reversion system on SPY", "An RSI(14) strategy and an RSI(13) strategy on the same stock", "A trend system on ^NSEI and the same system on ^NSEBANK"],
    "answer": 1,
    "explain": "Different markets and different styles give different drivers and payoff profiles. The other pairs trade highly related markets or are essentially the same bet twice. Verify it in the Lab by comparing the Returns tabs, though, because correlations can change." },
  { "q": "Strategy A has 10% volatility and strategy B has 40%. Using inverse-volatility weights, what share of capital goes to A?",
    "options": ["20%", "50%", "25%", "80%"],
    "answer": 3,
    "explain": "Weights ∝ 1/σ: 1/10 = 0.10 and 1/40 = 0.025. A's share = 0.10 / 0.125 = 80%. Each then contributes 8% of standalone volatility (0.8 × 10% and 0.2 × 40%)." }
] }
```
