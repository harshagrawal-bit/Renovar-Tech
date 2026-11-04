---
title: "Reading the report: return and risk-adjusted metrics"
summary: Total return, CAGR, volatility, Sharpe, Sortino, Calmar and exposure, what each one measures and how to compare a strategy fairly with buy & hold.
minutes: 12
---

A backtest report can show dozens of numbers. A few of them carry most of the information, provided you know what each one measures and what it leaves out. This lesson covers the headline KPIs on the **Overview** tab: how much you made, how bumpy the ride was, and whether the return was worth the risk.

The theme of the lesson: **return alone means nothing.** A 40% return earned with an 80% drawdown is a different thing from a 40% return earned with a 10% drawdown, even though the headline number is the same.

## How much did it make?

**Total return** is the simplest number: final equity over starting equity.

$$
R_{\text{total}} = \frac{E_{\text{end}}}{E_0} - 1
$$

Total return can't be compared across tests of different lengths. 60% over 2 years and 60% over 10 years are very different results. **CAGR** (compound annual growth rate) fixes that by asking: what constant yearly return would have produced the same final equity?

$$
\text{CAGR} = \left(\frac{E_{\text{end}}}{E_0}\right)^{1/Y} - 1
$$

Here $Y$ is the length of the test in years. CAGR is the number to compare across strategies, markets and periods.

## How bumpy was it?

**Volatility** is the standard deviation of periodic returns, scaled to a year. If $\sigma_r$ is the standard deviation of per-bar returns and $P$ is the number of bars per year (about 252 for daily stock data, since stock markets are closed on weekends and holidays):

$$
\sigma_{\text{annual}} = \sigma_r \sqrt{P}
$$

The $\sqrt{P}$ comes from the fact that, for independent returns, variance adds up over time, so standard deviation grows with the square root of time.

Volatility treats up-moves and down-moves alike, and it says nothing about *how deep* a losing stretch went. That's why it is never the only risk number on the report.

## Was the return worth the risk?

### Sharpe ratio

The **Sharpe ratio** asks how much return you earned above a risk-free alternative, per unit of volatility. The report uses the `riskFreeRate` setting (default 4% a year), converted to a per-bar rate $r_f$:

$$
\text{Sharpe} = \frac{\bar{r} - r_f}{\sigma_r}\sqrt{P}
$$

Here $\bar{r}$ is the mean per-bar return. The ratio is computed per bar and then annualised by $\sqrt{P}$. Two consequences:

- A strategy that earns less than the risk-free rate has a **negative** Sharpe, even if it made money.
- The risk-free rate is subtracted on every bar, including bars where you are in cash. A strategy that sits out a lot has to earn its keep while it is invested.

### Sortino ratio

Sharpe penalises upside volatility as much as downside volatility, and most traders don't mind surprise gains. The **Sortino ratio** replaces $\sigma_r$ with the **downside deviation**, which only counts returns that fall below the target:

$$
\text{DD}_{\text{down}} = \sqrt{\frac{1}{N}\sum_{t=1}^{N}\min\!\left(0,\; r_t - r_f\right)^2},
\qquad
\text{Sortino} = \frac{\bar{r} - r_f}{\text{DD}_{\text{down}}}\sqrt{P}
$$

Note that the sum runs over **all** $N$ bars. Good bars contribute zero but still count in the denominator. A common mistake is to compute it from the losing bars alone, either dividing by the number of losing bars or taking their standard deviation around their own mean. That gives a different number, which is one reason Sortino ratios from different tools often can't be compared.

If Sortino is much higher than Sharpe, much of the volatility is on the upside. Trend-following strategies with a few big winners often look like this.

### Calmar ratio

The **Calmar ratio** compares growth with the worst peak-to-trough loss (the next lesson covers drawdowns in depth):

$$
\text{Calmar} = \frac{\text{CAGR}}{\lvert \text{Max drawdown} \rvert}
$$

It answers a very practical question: how many years of typical growth did the worst drawdown wipe out? A Calmar of 0.5 means the worst drawdown was about as large as two years of typical growth.

### Exposure

**Exposure** is the share of bars on which you held a position. A strategy with 30% exposure leaves capital idle 70% of the time. That capital could earn interest or run another strategy. Exposure also explains a lot of comparisons with buy & hold: a strategy that is out of the market half the time will usually have lower volatility and lower drawdowns, and often a lower return.

## A worked example

A strategy runs for 5 years on daily stock data and turns a starting equity of 10,000 into 16,105.10.

- **Total return:** $16{,}105.10 / 10{,}000 - 1 = 61.05\%$.
- **CAGR:** $1.61051^{1/5} - 1 = 10.0\%$ (because $1.10^5 = 1.61051$).

Its daily returns have a mean of 0.045% and a standard deviation of 1.0%. With $P = 252$ and a 4% risk-free rate:

- Per-day risk-free rate: $4\% / 252 \approx 0.0159\%$.
- **Volatility:** $1.0\% \times \sqrt{252} \approx 1.0\% \times 15.87 = 15.9\%$.
- **Sharpe:** $\dfrac{0.045\% - 0.0159\%}{1.0\%} \times 15.87 \approx 0.0291 \times 15.87 \approx 0.46$.
- With a daily downside deviation of 0.70%, **Sortino** $\approx \dfrac{0.0291\%}{0.70\%} \times 15.87 \approx 0.66$.
- With a maximum drawdown of 25%, **Calmar** $= 10\% / 25\% = 0.40$.

Now compare it with a hypothetical buy & hold of the same market:

| Metric | Strategy | Buy & hold (illustrative) |
| --- | --- | --- |
| CAGR | 10.0% | 12.0% |
| Volatility | 15.9% | 20.0% |
| Sharpe | 0.46 | ≈ 0.50 |
| Max drawdown | 25% | 40% |
| Calmar | 0.40 | 0.30 |
| Exposure | 55% | 100% |

Neither column wins outright. Buy & hold grew faster and has a slightly better Sharpe. The strategy had a much shallower worst drawdown, a better Calmar, and left capital free 45% of the time. Which one is "better" depends on what you can live with, and that is exactly why the report shows several metrics instead of one.

> [!TIP]
> The benchmark on the report is buy & hold of the same instrument over the same window, **with no costs**. Beating it after costs is hard, especially in strong bull markets. A strategy can still be useful without beating it, for example by cutting drawdowns or freeing capital, but be honest about which of those it actually does.

## Pitfalls when reading these numbers

- **Short tests produce noisy ratios.** A Sharpe from two years of data has a wide margin of error. The [overfitting and walk-forward](/learn/backtesting-pro/overfitting-and-walk-forward) lesson shows how to measure that uncertainty with the Probabilistic Sharpe Ratio.
- **$\sqrt{P}$ assumes independent returns.** Strategies whose returns are strongly autocorrelated (smoothed or illiquid assets, for example) can show a misleadingly high annualised Sharpe.
- **Sharpe hides tail risk.** A strategy that collects small gains and occasionally takes a huge loss can show an attractive Sharpe until the loss arrives. Always read Sharpe next to max drawdown and the skew and kurtosis on the Risk tab.
- **Different markets have different $P$.** Crypto trades every day of the year, while stocks trade about 252 days. Compare annualised figures, not per-bar figures, across markets.
- **One number never decides.** The Verdict tab's grade is a summary. Read its warnings and follow the links to the lessons behind them.

> [!KEY]
> Use CAGR to compare growth and volatility to measure bumpiness. Sharpe gives return per unit of total risk, Sortino return per unit of downside risk, and Calmar growth per unit of worst-case pain. Read them together, alongside exposure and the buy & hold benchmark, before concluding anything.

```lab
{ "template": "sma-crossover", "symbol": "^NSEI", "source": "yahoo", "interval": "1d",
  "title": "Try it: Golden Cross vs buy & hold on the NIFTY 50",
  "description": "Run the 50/200 SMA crossover on the NIFTY 50. On the Overview tab, compare its CAGR, Sharpe, Sortino, Calmar and max drawdown with buy & hold, and note the exposure. Does the strategy earn more, or does it mainly cut risk? Then change the risk-free rate in the settings to 0 and watch how the Sharpe ratio moves." }
```

```quiz
{ "questions": [
  { "q": "Strategy A returned 80% over 8 years and Strategy B returned 50% over 3 years. Which number should you compare?", "options": ["Total return, so A is better", "Exposure", "Win rate", "CAGR, which converts both to an equivalent yearly growth rate"], "answer": 3, "explain": "Total returns over different horizons can't be compared directly. A: 1.8^(1/8) − 1 ≈ 7.6% a year. B: 1.5^(1/3) − 1 ≈ 14.5% a year. B grew faster per year." },
  { "q": "Why is a strategy's Sortino ratio often higher than its Sharpe ratio?", "options": ["Sortino uses a higher risk-free rate", "Sortino only penalises volatility below the target, so upside swings don't count against it", "Sortino ignores losing trades", "Sortino is not annualised"], "answer": 1, "explain": "The downside deviation only counts returns below the target, while Sharpe's standard deviation counts both directions. If much of the volatility is upside, the downside deviation is smaller and Sortino comes out higher." },
  { "q": "A strategy has a CAGR of 9% and a maximum drawdown of 30%. What is its Calmar ratio?", "options": ["0.30", "3.33", "0.09", "2.70"], "answer": 0, "explain": "Calmar = CAGR / |max drawdown| = 9% / 30% = 0.30. Its worst drawdown equalled more than three years of typical growth." },
  { "q": "With a 4% risk-free rate, a strategy makes 3% a year with low volatility. What is true about its Sharpe ratio?", "options": ["It is very high because volatility is low", "It is exactly zero", "It is negative, because the return is below the risk-free rate", "Sharpe ignores the risk-free rate"], "answer": 2, "explain": "Sharpe measures excess return over the risk-free rate. Earning 3% when cash earns 4% is a negative excess return, so the Sharpe is negative however smooth the curve is." }
] }
```
