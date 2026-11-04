---
title: Overfitting, walk-forward and the Deflated Sharpe
summary: Why the best backtest from many tries is usually the luckiest, how parameter sweeps, out-of-sample tests and walk-forward analysis expose it, and how the Probabilistic and Deflated Sharpe Ratios put a number on it.
minutes: 14
---

Give an optimiser enough knobs and enough tries, and it will always find a setting that made money in the past. That's guaranteed whether or not any edge exists. **Overfitting** is what happens when your rules end up describing the *noise* in a particular stretch of history instead of a pattern that will repeat.

The trouble is that an overfitted backtest looks *better* than an honest one. This lesson covers the Robustness tools that tell them apart: the out-of-sample split, the parameter sweep, anchored walk-forward analysis, and the Probabilistic and Deflated Sharpe Ratios.

## In-sample vs out-of-sample

Split the history in two:

- **In-sample (IS):** the data you design and tune on.
- **Out-of-sample (OOS):** data the strategy has never seen, used once at the end to check it.

The Robustness tab splits 70/30 by default and reports how much each metric **degrades** from IS to OOS. If IS Sharpe is 1.10 and OOS Sharpe is 0.55, that's a 50% degradation.

Some degradation is normal and expected. You picked the parameters *because* they did well in-sample, so the in-sample number is inflated by selection. Warning signs are a collapse to zero, a change of sign, or a drawdown far beyond anything seen in-sample.

> [!WARNING]
> Out-of-sample data is only out-of-sample **the first time** you look at it. If you check the OOS result, tweak the rules and check again, the OOS period has become part of your in-sample. Decide your rules, run OOS once, and accept the answer.

## Parameter sweeps: plateaus vs spikes

A parameter sweep runs the strategy across a grid of one or two parameters and draws a heatmap of the result. You're not looking for the brightest cell. You're looking at the **shape** of the surface around it.

Two illustrative heatmaps of Sharpe for an MA crossover (fast period down the side, slow period across the top):

| Fragile spike | slow 40 | slow 50 | slow 60 |
| --- | --- | --- | --- |
| fast 10 | 0.1 | 0.2 | 0.1 |
| fast 15 | 0.2 | **1.4** | 0.0 |
| fast 20 | 0.1 | 0.3 | 0.2 |

| Robust plateau | slow 40 | slow 50 | slow 60 |
| --- | --- | --- | --- |
| fast 10 | 0.6 | 0.7 | 0.6 |
| fast 15 | 0.7 | **0.8** | 0.7 |
| fast 20 | 0.6 | 0.7 | 0.6 |

The spike's best cell is higher, but its neighbours are near zero. Nothing about markets makes 15/50 special while 15/40 and 20/50 fail, so the spike is almost certainly noise that happened to line up. The plateau's best cell is lower, but small changes don't break it, which suggests a real effect that doesn't depend on exact settings. The Lab flags spike-shaped optima for this reason.

**Prefer the middle of a plateau over the top of a spike**, even when the spike has a higher number.

## Walk-forward analysis

A single IS/OOS split tests one moment in history. **Walk-forward analysis** repeats the "optimise on the past, trade the unseen future" cycle several times. The Lab uses an **anchored** walk-forward with **5 folds**. For each fold:

1. Optimise the parameters using only the data **before** the fold. The training window always starts at the beginning of the history ("anchored") and grows with each fold.
2. Trade those parameters, unchanged, on the fold itself, which the optimiser never saw.
3. Move to the next fold and repeat.

```text
fold 1   ██████████░░░
fold 2   █████████████░░░
fold 3   ████████████████░░░
fold 4   ███████████████████░░░
fold 5   ██████████████████████░░░
         █ = training data (anchored at the start, growing)
         ░ = unseen fold; the five ░ segments are stitched into one out-of-sample equity curve
```

The stitched out-of-sample curve is the closest thing a backtest offers to "what would have happened if I had re-optimised regularly and traded honestly".

**Walk-forward efficiency** (WFE) compares the out-of-sample performance with the in-sample performance that produced it, both annualised:

$$
\text{WFE} = \frac{\text{annualised OOS return}}{\text{annualised IS return}}
$$

If the optimised parameters earned 15% a year in-sample and 9% a year on the unseen folds, WFE $= 9/15 = 60\%$. A common rule of thumb is that keeping at least about half of in-sample performance is acceptable. Efficiency near zero or negative means the optimisation was mostly fitting noise. Also check the folds individually: one great fold and four poor ones is not a robust result.

## How sure is your Sharpe? The Probabilistic Sharpe Ratio

A Sharpe ratio is an *estimate* from a finite, noisy sample. Bailey and López de Prado's **Probabilistic Sharpe Ratio** (PSR) gives the probability that the true Sharpe exceeds a benchmark $SR^{*}$ (usually 0), given how many observations you have and how non-normal the returns are:

$$
\mathrm{PSR}=\Phi\!\left(\frac{(\widehat{SR}-SR^*)\sqrt{n-1}}{\sqrt{1-\gamma_3\widehat{SR}+\frac{\gamma_4-1}{4}\widehat{SR}^2}}\right)
$$

- $\widehat{SR}$ is the **per-period** (not annualised) Sharpe estimate, and $n$ is the number of return observations.
- $\gamma_3$ is the skewness and $\gamma_4$ the kurtosis of returns. For normal returns $\gamma_3 = 0$ and $\gamma_4 = 3$.
- $\Phi$ is the standard normal cumulative distribution function.

More data ($n$) raises PSR. Negative skew and fat tails (high $\gamma_4$) lower it, because they make a Sharpe estimate less trustworthy.

**Worked example.** Three years of daily returns give $n = 756$ and a daily Sharpe of $\widehat{SR} = 0.05$ (about $0.05 \times \sqrt{252} \approx 0.79$ annualised). Skew is $-0.5$, kurtosis is 6, and $SR^{*} = 0$:

- Numerator: $0.05 \times \sqrt{755} \approx 0.05 \times 27.48 = 1.374$
- Denominator: $\sqrt{1 - (-0.5)(0.05) + \tfrac{6-1}{4}(0.05)^2} = \sqrt{1 + 0.025 + 0.003125} \approx 1.014$
- $z \approx 1.374 / 1.014 \approx 1.355$, so $\mathrm{PSR} = \Phi(1.355) \approx 0.91$

There's roughly a 91% probability that the true Sharpe is above zero. That's encouraging, but it is not certainty, even from three years of daily data.

> [!NOTE]
> Plug in the **per-period** Sharpe, not the annualised one. Using 0.79 instead of 0.05 with daily $n$ would massively overstate your confidence.

## The Deflated Sharpe Ratio: the more you try, the higher the bar

PSR assumes you tested **one** strategy. If you tried 100 parameter combinations and kept the best, its Sharpe is the maximum of 100 noisy estimates. That maximum is expected to be well above zero even if every strategy is worthless.

The **Deflated Sharpe Ratio** (DSR) keeps the PSR formula but replaces the benchmark $SR^{*}$ with the Sharpe you would *expect the best of $N$ skill-less trials to reach by luck*:

$$
SR^{*}_0 = \sqrt{V\!\left[\widehat{SR}\right]}\left((1-\gamma)\,\Phi^{-1}\!\left(1-\frac{1}{N}\right) + \gamma\,\Phi^{-1}\!\left(1-\frac{1}{N e}\right)\right)
$$

Here $N$ is the number of trials, $V[\widehat{SR}]$ is the variance of the Sharpe estimates across those trials, $\gamma \approx 0.5772$ is the Euler–Mascheroni constant and $e$ is Euler's number.

Continuing the example, suppose the trials' daily Sharpe ratios have a standard deviation of 0.02:

| Trials $N$ | Luck benchmark $SR^{*}_0$ (daily) | ≈ annualised | DSR for our 0.05 |
| --- | --- | --- | --- |
| 1 | 0 | 0 | 0.91 (plain PSR) |
| 10 | 0.031 | 0.50 | 0.69 |
| 100 | 0.051 | 0.80 | 0.49 |
| 1,000 | 0.065 | 1.03 | 0.34 |

The same backtest goes from "91% likely to be real" to a coin flip once you admit it was the best of 100 tries. The Robustness tab accounts for the number of parameter combinations it tested. The variations you tried *by hand* before that, such as other indicators, symbols and date ranges, are trials too, and only you know how many there were.

## Practical habits against overfitting

- **Fewer knobs.** Every parameter and every extra rule is another degree of freedom to fit noise. Simple rules with an economic reason behind them usually transfer better.
- **Many trades per parameter.** A five-parameter strategy with 25 trades has almost nothing left to test with.
- **Plateaus, not peaks.** Choose settings from the middle of a stable region of the sweep.
- **Across markets.** An idea that works on `INFY.NS`, `^NSEI` and `SPY` is more convincing than one tuned to a single chart.
- **Keep a log of trials.** Write down every variant you test. That count is your $N$.

> [!KEY]
> The best result from many tries is biased upward by selection. Out-of-sample tests, plateau-shaped sweeps and walk-forward efficiency show whether performance survives on unseen data. PSR asks how likely your Sharpe is to be real given the sample. The Deflated Sharpe raises that bar for every combination you tried.

```lab
{ "template": "ema-crossover", "symbol": "INFY.NS", "source": "yahoo", "interval": "1d",
  "title": "Try it: stress-test an EMA trend system on Infosys",
  "description": "Run the EMA 12/26 strategy on Infosys and open the Robustness tab. First check the in-sample/out-of-sample split and note how much Sharpe degrades. Then sweep the two EMA lengths: is the best cell part of a plateau or an isolated spike? Run the 5-fold walk-forward and read its efficiency and the stitched out-of-sample curve. Finally compare the Probabilistic Sharpe with the Deflated Sharpe: how much does the bar rise once the sweep's combinations are counted?" }
```

```quiz
{ "questions": [
  { "q": "A sweep shows the best Sharpe of 1.5 at one setting, while every neighbouring setting is below 0.2. Another region has Sharpe between 0.7 and 0.9 across a wide area. Which should you prefer?", "options": ["The 1.5 cell, because it is the highest", "Neither; sweeps are meaningless", "Whichever has more trades", "The middle of the 0.7–0.9 plateau, because its performance doesn't depend on exact settings"], "answer": 3, "explain": "An isolated spike is a signature of fitting noise. A plateau suggests a real effect that survives small changes in settings, which is far more likely to hold up on new data." },
  { "q": "In an anchored walk-forward, how are the parameters for each fold chosen?", "options": ["By optimising on the whole history", "By optimising only on data before that fold, then trading them unchanged on the fold", "By optimising on the fold itself", "Randomly"], "answer": 1, "explain": "Each fold is traded with parameters chosen only from earlier data. The training window starts at the beginning and grows. Stitching the folds together gives an honest out-of-sample curve." },
  { "q": "Why must you use the per-period (for example daily) Sharpe, not the annualised Sharpe, in the PSR formula?", "options": ["Annualised Sharpe is always negative", "PSR is only defined for weekly data", "The formula pairs the Sharpe with n, the number of per-period observations; mixing an annualised Sharpe with a daily count overstates the confidence enormously", "It makes no difference"], "answer": 2, "explain": "PSR's statistic scales the per-period Sharpe by √(n − 1). An annualised Sharpe is already about √252 times larger for daily data, so using it with a daily n inflates z by roughly that factor." },
  { "q": "You tried 200 parameter combinations and picked the best. Why does the Deflated Sharpe Ratio come out lower than the plain PSR?", "options": ["Because the best of many trials is expected to show a positive Sharpe by luck alone, so DSR raises the benchmark to that expected maximum", "Because DSR ignores skew and kurtosis", "Because DSR uses fewer observations", "Because DSR subtracts trading costs"], "answer": 0, "explain": "Selecting the maximum of many noisy estimates biases it upward. DSR replaces the zero benchmark with the Sharpe you'd expect the best of N skill-less trials to reach, so more trials means a higher bar." }
] }
```
