---
title: Drawdowns and recovery
summary: Max drawdown, drawdown duration, the underwater chart, the Ulcer index and recovery factor, and why losses hurt more than equal-sized gains help.
minutes: 11
---

Most traders who abandon a strategy don't do it because the CAGR was too low. They do it during a drawdown, when the account is well below its peak, months have passed without a new high, and every new loss feels like proof the edge is gone.

Drawdown statistics describe that experience. They tell you how deep the holes were, how long you were stuck in them, and how much total pain the strategy put you through. You need them to decide whether you could actually stick with a strategy, and how much capital to give it.

## What a drawdown is

A **drawdown** at time $t$ is how far equity sits below its highest point so far:

$$
\text{DD}_t = \frac{E_t}{\max_{s \le t} E_s} - 1
$$

It is zero at a new equity high and negative everywhere else. The **maximum drawdown** is the deepest point over the whole test:

$$
\text{MaxDD} = \min_t \, \text{DD}_t
$$

The **underwater chart** on the Overview tab plots $\text{DD}_t$ over time. The line sits at zero whenever you make a new high and dips below it otherwise. Read it for **shape**, not just depth:

- Many shallow, short dips suggest steady behaviour.
- One deep, narrow spike is a single crash.
- Long, wide basins mean months or years without progress. These are often harder to live through than a sharp drop.

## Duration: how long you're underwater

The **drawdown duration** is the time from a peak until equity regains that peak. The report's **max drawdown duration** (Risk tab) is the longest such stretch. If equity hasn't recovered by the end of the test, the drawdown is still open, and its duration so far counts.

Depth and duration are different risks. A 15% drawdown that lasts three years can do more damage to your discipline than a 25% drop that recovers in three months.

## The asymmetry of losses

After losing a fraction $d$, you need a gain $g$ to get back to even:

$$
(1-d)(1+g) = 1 \quad\Longrightarrow\quad g = \frac{1}{1-d} - 1
$$

| Loss | Gain needed to recover |
| --- | --- |
| 10% | 11.1% |
| 20% | 25.0% |
| 25% | 33.3% |
| 33% | 49.3% |
| 50% | 100% |
| 75% | 300% |
| 90% | 900% |

Small losses are almost symmetric. Large ones are not. A 50% drawdown needs a double just to break even, and at a 10% CAGR that takes over seven years ($\ln 2 / \ln 1.1 \approx 7.3$). This is why risk management focuses on keeping drawdowns *moderate*. Past a certain depth, the maths of recovery works against you.

Volatility itself also costs you something. A strategy that alternates +10% and −10% doesn't break even: $1.10 \times 0.90 = 0.99$, a 1% loss every two periods. At ±50% it's $1.5 \times 0.5 = 0.75$. Bigger swings mean more compounding drag.

## Ulcer index: depth *and* duration in one number

Max drawdown only captures the single worst point. The **Ulcer index** (Risk tab) measures the overall pain of being underwater. It is the root mean square of the drawdowns, in percent, over every bar:

$$
\text{UI} = \sqrt{\frac{1}{N}\sum_{t=1}^{N} \left(100 \cdot \text{DD}_t\right)^2}
$$

Because each drawdown is squared, deep drawdowns weigh heavily. Because the average runs over every bar, long drawdowns weigh heavily too. Two strategies with the same max drawdown can have very different Ulcer indexes: one dipped once and recovered quickly, the other sat 10–20% underwater for years.

## Recovery factor

**Recovery factor** compares what a strategy earned with its worst hole:

$$
\text{Recovery factor} = \frac{\text{Net profit}}{\text{Max drawdown (in currency)}}
$$

A value of 3 means the strategy earned three times its worst peak-to-trough loss over the test. Below 1, the worst drawdown was bigger than everything it made. Recovery factor grows with test length, because profits accumulate while the max drawdown doesn't necessarily grow, so only compare it between tests of similar length.

## A worked example

A short equity series (think of each point as the equity at the end of a month):

| Point | Equity | Running peak | Drawdown |
| --- | --- | --- | --- |
| 0 | 100 | 100 | 0.00% |
| 1 | 110 | 110 | 0.00% |
| 2 | 99 | 110 | −10.00% |
| 3 | 88 | 110 | −20.00% |
| 4 | 95 | 110 | −13.64% |
| 5 | 104 | 110 | −5.45% |
| 6 | 112 | 112 | 0.00% |

- **Max drawdown:** −20%, from 110 down to 88.
- **Gain needed from the trough:** $110 / 88 - 1 = 25\%$, which matches the table above.
- **Drawdown duration:** the peak at point 1 is regained at point 6, so 5 periods underwater.
- **Ulcer index:** $\sqrt{(0 + 0 + 10^2 + 20^2 + 13.64^2 + 5.45^2 + 0)/7} = \sqrt{715.7/7} \approx \sqrt{102.2} \approx 10.1$.
- **Recovery factor:** net profit $= 112 - 100 = 12$, max drawdown in currency $= 110 - 88 = 22$, so $12 / 22 \approx 0.55$.

Note the recovery factor below 1. Over this short window, the strategy's worst hole was almost twice its net gain.

> [!WARNING]
> Your backtest's maximum drawdown is the worst thing that happened on **one** historical path. It is not the worst that can happen. Live drawdowns frequently exceed backtested ones. Use the Monte Carlo 95th-percentile drawdown on the Risk tab as a more realistic planning number, and size the strategy so that even that figure is survivable for you.

## Practical pitfalls

- **Drawdown in percent depends on sizing.** At 100% of equity per trade, drawdowns are the strategy's raw drawdowns. Halve the position size and the drawdowns roughly halve. Lower sizing is the simplest drawdown control there is.
- **Intrabar drawdowns are hidden.** Equity is marked at each close, so the underwater chart on daily bars won't show a deep intraday dip that recovered by the close. The MAE column in the Trades tab shows how far each trade went against you inside its life.
- **Max drawdown grows with time.** A longer test gives the market more chances to produce a bad stretch. Compare max drawdowns between tests of similar length, or use Calmar or the Ulcer index.
- **Don't optimise drawdown in isolation.** A strategy that is rarely in the market will have tiny drawdowns and tiny returns. Read drawdown metrics next to CAGR and exposure.

> [!KEY]
> A drawdown measures how far you are below your last peak. Max drawdown is the deepest hole, duration is how long you're stuck in it, the Ulcer index combines depth and duration, and recovery factor compares profit with the worst hole. Losses compound against you (−50% needs +100%), so plan around a drawdown worse than the backtest's.

```lab
{ "template": "supertrend-trend", "symbol": "ETHUSDT", "source": "binance", "interval": "1d",
  "title": "Try it: read the underwater chart of a trend rider",
  "description": "Run the Supertrend strategy on Ethereum. On the Overview tab, study the underwater (drawdown) chart: are the dips narrow spikes or long basins? Then open the Risk tab and note the max drawdown duration and the Ulcer index. Finally, compare the backtest's max drawdown with the Monte Carlo 95th-percentile drawdown: that gap is the extra pain you should plan for." }
```

```quiz
{ "questions": [
  { "q": "After a 40% drawdown, what gain do you need to get back to your previous peak?", "options": ["About 66.7%", "40%", "50%", "80%"], "answer": 0, "explain": "g = 1/(1 − 0.40) − 1 = 1/0.6 − 1 ≈ 0.667. You are working from a smaller base, so you need much more than 40% back." },
  { "q": "Two strategies have the same 20% maximum drawdown. Strategy X has an Ulcer index of 4, Strategy Y has 11. What does that tell you?", "options": ["X had a deeper worst drawdown", "Y made more money", "Y spent much more time deeper underwater; its drawdowns were longer and/or deeper on average", "The Ulcer index only measures volatility, so nothing"], "answer": 2, "explain": "The Ulcer index is the root mean square of all drawdowns over every bar, so it rises with both depth and duration. With the same maximum, Y's higher Ulcer index means its drawdowns were more persistent or more frequently deep." },
  { "q": "Equity goes 100 → 130 → 104 → 140. What is the maximum drawdown?", "options": ["−26%", "−20%", "−4%", "+40%"], "answer": 1, "explain": "The running peak is 130 when equity falls to 104, so DD = 104/130 − 1 = −20%. The drawdown is measured from the peak, not from the starting capital." },
  { "q": "Your backtest shows a maximum drawdown of 18%. What is the most sensible way to use that number when planning to trade the strategy?", "options": ["Expect drawdowns to stay below 18%", "Set a stop that closes the strategy at exactly 18%", "Ignore it; only CAGR matters", "Treat it as one historical path's worst case, and plan for something worse, such as the Monte Carlo 95th-percentile drawdown"], "answer": 3, "explain": "The backtest is a single path through history. Resampling the trades shows how much worse drawdowns could plausibly be. Size positions so that the worse case is still survivable." }
] }
```
