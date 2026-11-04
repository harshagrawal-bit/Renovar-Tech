---
title: Publishing to the Community
summary: How to present a public bot honestly, what to check before you trust anyone else's, how to read PSR and Deflated Sharpe, and the etiquette of forking.
minutes: 12
---

Publishing a bot to the Community means other people will read it, re-run it, fork it into their own Lab and possibly trade something like it. They see only what you show them: not the fifty variants you discarded, not the date windows you didn't pick, not your doubts. That puts a responsibility on you as a publisher, and a matching one on you as a reader.

This lesson covers both sides.

## The gallery problem

Any gallery of backtests is biased. People publish their best-looking results, and the best-looking result out of many attempts is partly luck by construction. That is the same selection effect you met in [Regime filters and confluence](/learn/strategy-playbook/regime-filters-and-confluence), now spread across a whole community. Assume a gallery's headline numbers are inflated until the robustness evidence says otherwise.

That means two habits:

- **As a publisher**, show the evidence that separates your result from luck, including the parts that look less impressive.
- **As a reader**, look past the equity curve to that evidence, and re-run it yourself.

## How to present a bot honestly

| Include | Why it matters |
| --- | --- |
| **The rules in plain English**: market, entry, exit, filter, risk and sizing | A reader should be able to predict every trade without opening the builder |
| **Market, interval and date window**, and why you chose that window | Prevents cherry-picking a favourable period |
| **Assumptions**: commission, slippage, fill timing, direction, sizing | `fillAt: "close"` or zero costs can manufacture an edge |
| **How many variants you tried**, and over which parameter ranges | Lets readers judge the Deflated Sharpe and the risk of overfitting |
| **Robustness evidence**: out-of-sample split, walk-forward efficiency, sweep shape, monkey-test percentile, lookahead integrity, PSR and Deflated Sharpe | Shows what holds up, beyond the in-sample curve |
| **Known weaknesses**: the regimes where it fails, max drawdown, Monte Carlo 95th-percentile drawdown, longest losing streak | Sets honest expectations for anyone who forks it |
| **A clear disclaimer** | It's a hypothetical backtest, not a promise |

A description that makes this easy for readers might look like the template below. Fill the blanks from your own report and never round in your own favour:

```text
Idea: Buy pullbacks in an uptrend on a broad index; exit on a short-term bounce.
Rules: Long when close > SMA 200 AND RSI(2) < 10. Exit when close > SMA 5.
       No stop; max 10 bars in trade. Long only, 100% of equity.
Market: SPY, daily bars, [start]–[end] (full available history).
Costs: 0.1% commission per side, 5 bps slippage, fills at next open.
Variants tried: RSI threshold 5–20 (4 values), exit SMA 3–10 (4 values): 16 total.
Robustness: OOS (last 30%) Sharpe __ vs in-sample __; walk-forward efficiency __%;
            monkey test __th percentile; lookahead integrity: pass; PSR __; DSR __.
Weaknesses: max drawdown __%, Monte Carlo 95th-percentile drawdown __%,
            longest losing streak __ trades; worst losses come from overnight gaps.
Disclaimer: Hypothetical backtest on historical data. Not financial advice.
            Past results do not guarantee future performance.
```

Compare that with "Insane returns, 85% win rate, just clone and run it!" One invites scrutiny. The other invites people to lose money.

## What readers should check before trusting a public bot

| Check | Where | Red flag |
| --- | --- | --- |
| **Trade count** | Overview | Too few trades to judge. With 20 trades, a 60% win rate has a 95% range of roughly 39%–81% |
| **Fill timing and costs** | Settings and report flags | Fills at the close, or costs set to zero |
| **In-sample vs out-of-sample** | Robustness | Metrics collapse on the unseen 30% |
| **Walk-forward efficiency** | Robustness | Well below about 50%: re-optimised parameters keep failing on the next fold |
| **Parameter sweep** | Robustness | A lone "spike" optimum surrounded by poor results |
| **Random-entry percentile** | Robustness | Random entries with the same trade count and holding times did about as well |
| **Lookahead integrity** | Robustness | Any failure disqualifies the result |
| **PSR and Deflated Sharpe** | Robustness | Low PSR, or a large drop from PSR to Deflated Sharpe |
| **Concentration** | Trades | One or two trades produce most of the profit |
| **Date window** | Market settings | A suspiciously convenient start or end. Re-run it over the full history |

The Community lets you **re-run** a bot on fresh data and **fork** it into your own Lab. Use both. A bot whose edge only exists over the publisher's exact window has told you something important.

> [!TIP]
> Do your own out-of-sample check. If a bot was published some time ago, the data since then is genuinely unseen by the publisher. Re-run it and look only at the period after publication. That is the cleanest test a reader can do.

## Reading PSR and Deflated Sharpe

A Sharpe ratio is an estimate, and estimates from short or fat-tailed samples are noisy. The **Probabilistic Sharpe Ratio** estimates the probability that the *true* Sharpe is above a benchmark $SR^*$, given the sample's length, skewness $\hat\gamma_3$ and kurtosis $\hat\gamma_4$:

$$
\text{PSR}(SR^*) = \Phi\!\left( \frac{(\widehat{SR} - SR^*)\,\sqrt{n-1}}{\sqrt{1 - \hat\gamma_3\,\widehat{SR} + \frac{\hat\gamma_4 - 1}{4}\,\widehat{SR}^{2}}} \right)
$$

Here $\widehat{SR}$ is the per-period (not annualised) Sharpe and $n$ is the number of return observations. Negative skew and fat tails (high kurtosis) enlarge the denominator and lower your confidence.

**Worked example.** A strategy has a daily Sharpe of 0.05 (about $0.05 \times \sqrt{252} \approx 0.79$ annualised) with roughly normal returns, so $\hat\gamma_3 = 0$, $\hat\gamma_4 = 3$, and the denominator is about 1.0006. Against $SR^* = 0$:

- **One year** ($n = 252$): $z \approx 0.05 \times \sqrt{251} \approx 0.79$, so PSR ≈ **79%**.
- **Five years** ($n = 1{,}260$): $z \approx 0.05 \times \sqrt{1259} \approx 1.77$, so PSR ≈ **96%**.

The Sharpe is identical, but confidence is very different. A short track record with a good-looking Sharpe hasn't proved much.

The **Deflated Sharpe Ratio** goes one step further. It raises the benchmark from zero to the Sharpe you would expect from the *best* of all the variants tried if none of them had any edge. A big drop from PSR to Deflated Sharpe means much of the result can be explained by the search itself.

## Forking etiquette

Forking is how a community learns. Do it well:

- **Credit the original.** Link to the bot you forked and name its author.
- **Say what you changed and why.** "Added a 200-SMA filter because losses clustered in downtrends" helps everyone. A silent copy helps no one.
- **Don't republish near-duplicates.** Re-tuning a parameter on the same data and publishing the "improved" version adds to the overall trial count and to the gallery's selection bias.
- **Count your own trials.** Your fork's Deflated Sharpe should reflect the variants *you* tried on top of the original.
- **Share negative findings respectfully.** "This fails out of sample on ETHUSDT" is a valuable contribution. Make it about the evidence, not the person.

## No guarantees

Everything in the Community is a hypothetical simulation on historical data. It is **not financial advice** and not a recommendation to trade anything. Avoid words like "guaranteed", "risk-free" or "passive income" in your descriptions, because no backtest supports them. Readers remain responsible for their own decisions, and the honest framing is "here is what these rules did in the past, and here is how much of that I believe."

> [!WARNING]
> A well-presented bot is not a safe bot. Even a strategy that passes every check can fail live through regime change, crowding or costs. Treat public bots as research to verify, never as signals to follow.

```lab
{ "template": "donchian-breakout", "symbol": "ETHUSDT", "source": "binance", "interval": "1d",
  "title": "Try it: audit a bot as a skeptical reader",
  "description": "Pretend this was published by a stranger. Work down the reader checklist: trade count on the Overview tab, concentration of profit on the Trades tab, then on the Robustness tab the out-of-sample degradation, walk-forward efficiency (does it stay above about 50%?), the sweep's shape, the monkey-test percentile, lookahead integrity and the gap between PSR and Deflated Sharpe. Would you trust it? Write down why." }
```

```lab
{ "template": "stoch-oversold", "symbol": "EURUSD=X", "source": "yahoo", "interval": "1d",
  "title": "Try it: write an honest description",
  "description": "Run this strategy, then write a description using the template in this lesson. Fill every blank from the report, including the weaknesses and the Monte Carlo 95th-percentile drawdown. If any number makes you want to leave a line out, that is exactly the line your readers need. Finish with the disclaimer." }
```

> [!KEY]
> Publish so that readers can predict your trades, see your assumptions and judge the evidence: rules, market and window, costs and fills, number of variants tried, robustness results and known weaknesses. As a reader, check trade count, out-of-sample results, walk-forward efficiency, PSR and Deflated Sharpe before you trust anything. Credit what you fork, and never present a backtest as a guarantee: it is not financial advice.

```quiz
{ "questions": [
  { "q": "A public bot shows a Sharpe of 2.1 from 14 trades, fills at the close and doesn't mention how many variants were tried. What is the most important takeaway?",
    "options": ["It is excellent, so fork and trade it", "Only the Sharpe matters, so the rest is irrelevant", "The evidence is weak: too few trades, an optimistic fill assumption and an unknown search size", "It must have lookahead bias"],
    "answer": 2,
    "explain": "Fourteen trades can't support strong conclusions, close fills are flagged as optimistic, and without the trial count you can't judge how much the result reflects the search. None of this proves lookahead. Run the integrity test to check." },
  { "q": "Two strategies have the same daily Sharpe of 0.05 with normal returns. One has 1 year of data, the other 5 years. How do their PSRs (vs zero) compare?",
    "options": ["The 5-year strategy's PSR is higher (about 96% vs 79%)", "They are equal because the Sharpe is equal", "The 1-year strategy's PSR is higher because it is more recent", "PSR doesn't depend on the number of observations"],
    "answer": 0,
    "explain": "PSR scales the Sharpe by √(n − 1). More observations mean more confidence that the true Sharpe is above the benchmark: about 0.79 → 79% for one year and 1.77 → 96% for five years." },
  { "q": "A bot's PSR is 97% but its Deflated Sharpe is 40%. What does this suggest?",
    "options": ["The bot has lookahead bias", "The bot trades too rarely", "Costs were set too high", "Once you account for how many variants were tried, much of the result could be explained by the search itself"],
    "answer": 3,
    "explain": "The Deflated Sharpe raises the benchmark to the Sharpe expected from the best of N no-edge trials. A large drop means the result is less impressive than it looks given the search effort." },
  { "q": "You fork a bot, re-tune its RSI threshold on the same data and get a better Sharpe. What is the most responsible way to publish it?",
    "options": ["Publish it as a new original bot without mentioning the source", "Credit the original, explain the change and why, include your own trial count and show out-of-sample evidence that the improvement holds", "Publish it only if the Sharpe is above 2", "Don't mention the change, so readers aren't confused"],
    "answer": 1,
    "explain": "Re-tuning on the same data is another trial, and it can easily fit noise. Crediting the source, explaining the change, counting trials and showing out-of-sample evidence lets readers judge whether the 'improvement' is real." }
] }
```
