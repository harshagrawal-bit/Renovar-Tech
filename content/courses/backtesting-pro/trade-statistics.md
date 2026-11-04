---
title: Trade statistics that actually matter
summary: Win rate, payoff ratio, profit factor, expectancy, SQN and MAE/MFE, and why a handful of trades can't tell you whether an edge is real.
minutes: 12
---

The equity curve shows the result. The trade list shows how the strategy got there. Two strategies can end with the same profit, one from frequent small wins and the other from rare big ones, and they will feel completely different to trade and fail in different ways.

This lesson covers the numbers you can read from the **Trades** tab and the Overview KPIs. It also explains why a few dozen trades are only enough to tell you *something*, and rarely enough to settle the question.

## The four core numbers

Let $W$ be the win rate (the fraction of trades that made money), $\bar{G}$ the average winning trade and $\bar{L}$ the average losing trade, written as a positive number.

**Win rate** $W$ is the most quoted and least informative of the four. A 90% win rate is worthless if the 10% of losers are huge.

**Payoff ratio** compares the average win with the average loss:

$$
b = \frac{\bar{G}}{\bar{L}}
$$

**Profit factor** is gross profit divided by gross loss:

$$
\text{PF} = \frac{\sum \text{wins}}{\sum \lvert\text{losses}\rvert} = \frac{W\,\bar{G}}{(1-W)\,\bar{L}}
$$

A PF above 1 means the strategy made money over the test, and below 1 means it lost.

**Expectancy** is the average result per trade:

$$
E = W\cdot\bar{G} - (1-W)\cdot\bar{L}
$$

Expectancy is the core of it. If it is positive *after costs* and the estimate is reliable, the strategy should make money over enough trades. Everything else describes the shape of how it gets there.

## Win rate and payoff are a trade-off

Setting $E = 0$ gives the **break-even win rate** for a given payoff ratio:

$$
W^{*} = \frac{1}{1+b}
$$

| Payoff ratio $b$ | Break-even win rate (before costs) |
| --- | --- |
| 0.5 | 66.7% |
| 1 | 50.0% |
| 2 | 33.3% |
| 3 | 25.0% |

Trend-following systems usually sit at the bottom of this table: low win rates and big payoffs. Mean-reversion systems sit at the top: high win rates and small payoffs. Neither is better. What matters is how far the actual win rate sits above the break-even line, and whether it stays there after costs.

> [!TIP]
> Express results in **R-multiples**: each trade's profit or loss divided by the initial risk (the distance to the stop). A trade that risked 2% and made 5% is +2.5R. In R terms, expectancy reads directly as "how many units of risk I earn per trade on average", which makes it easy to compare strategies with different stop sizes.

## SQN: edge relative to noise

Van Tharp's **System Quality Number** compares the average trade with how variable trades are:

$$
\text{SQN} = \sqrt{N}\;\frac{\text{mean}(R)}{\text{stdev}(R)}
$$

Here $R$ is each trade's result (in R-multiples or percent) and $N$ is the number of trades. If that looks like a t-statistic, it is one. SQN answers "how many standard errors is the average trade above zero?" Tharp offered rough bands, with values near 2 as average and 3 or more as excellent. Treat these as heuristics, not laws. SQN isn't one of the headline KPIs on the report, but you can compute it from the trade list.

## Worked example

A strategy makes 40 trades: 16 winners averaging +3.0% and 24 losers averaging −1.5%.

- **Win rate:** $16/40 = 40\%$
- **Payoff ratio:** $3.0 / 1.5 = 2.0$, so the break-even win rate is $1/3 = 33.3\%$
- **Profit factor:** $(16 \times 3.0) / (24 \times 1.5) = 48 / 36 \approx 1.33$
- **Expectancy:** $0.40 \times 3.0 - 0.60 \times 1.5 = 1.20 - 0.90 = +0.30\%$ per trade

So far it looks fine. Now the noise. With 16 trades at +3.0 and 24 at −1.5, the sample standard deviation of trade returns is about 2.23%. Then:

$$
\text{SQN} = \sqrt{40}\times\frac{0.30}{2.23} \approx 6.32 \times 0.134 \approx 0.85
$$

The average trade is less than one standard error above zero. With these 40 trades, you **can't distinguish this strategy from one with no edge at all.** If the same per-trade behaviour held for 200 trades, the statistic would be about $\sqrt{200}\times 0.134 \approx 1.9$, getting closer to convincing.

## Why 30+ trades matter (and why 30 isn't magic)

The uncertainty in an average shrinks with the square root of the sample size. The standard error of the mean trade is $\text{stdev}(R)/\sqrt{N}$, so to halve the uncertainty you need four times as many trades.

- **Fewer than about 30 trades:** results are dominated by a few outliers. Removing one big winner can flip the conclusion.
- **30 or more:** a common minimum for averages to start behaving, but as the example shows, a modest edge can still be invisible at 40.
- **More is better:** test longer histories, more markets, or both, rather than trusting a short, spectacular sample.

Losing streaks are part of the same story. With a 40% win rate, the chance of 5 losses in a row starting at any given trade is $0.6^5 \approx 7.8\%$. Over 100 trades, a simulation of independent trades puts the *typical* longest losing streak at about 8, and a run of at least 6 shows up almost 9 times in 10. Know what to expect before it happens, so a normal streak doesn't scare you out of a sound strategy.

## MAE and MFE: what happened *inside* each trade

For every trade, the Trades tab shows:

- **MAE (maximum adverse excursion):** the worst unrealised loss during the trade.
- **MFE (maximum favourable excursion):** the best unrealised gain during the trade.

They show whether your exits fit the way prices actually moved:

| Pattern you see | What it suggests |
| --- | --- |
| Winners rarely have an MAE beyond about 2%, but your stop is at 6% | Losers are allowed to run much further than winners ever need. A tighter stop might cut losses without killing many winners |
| Many losers had a large MFE first | Trades were well in profit and then reversed. A target or trailing stop might keep more of those gains |
| Winners' MFE is far above their final gain | Exits are late and give back a lot of open profit |
| Many winners dipped close to the stop before working | The stop is about as tight as it can be. Tightening it would turn winners into losers |

> [!WARNING]
> Tuning stops to fit the MAE of past trades is itself a form of curve-fitting. Look for broad patterns, change one thing at a time, and check that the improvement survives the out-of-sample and walk-forward tests.

## Practical pitfalls

- **Win rate and PF ignore position size and timing.** A strategy with a strong PF can still have an unbearable drawdown if its losers cluster together.
- **Averages hide outliers.** Check the P&L histogram. If one trade made half the profit, the strategy depends on that trade happening again.
- **Exit reason breakdown matters.** If most profit comes from trades closed with reason `end`, the result depends on where the test window happened to stop.
- **Costs move the break-even line.** Each round trip costs about 0.3% with the defaults. A strategy with a +0.3% expectancy before costs has nothing left after them.

> [!KEY]
> Expectancy $E = W\bar{G} - (1-W)\bar{L}$ is the core number. Win rate and payoff ratio trade off against each other through the break-even line $W^{*} = 1/(1+b)$. SQN tells you whether the edge stands out from the noise, which takes more trades than intuition suggests. MAE and MFE show whether your stops and targets fit how trades actually move.

```lab
{ "template": "rsi-reversion", "symbol": "RELIANCE.NS", "source": "yahoo", "interval": "1d",
  "title": "Try it: dissect a mean-reversion trade list",
  "description": "Run RSI mean reversion on Reliance Industries and open the Trades tab. Note the win rate, the average win versus the average loss, and the number of trades: is it comfortably above 30? Compute the expectancy from the averages. Then sort trades by MAE and MFE: do winners dip far before recovering, and do losers show big open profits that slipped away?" }
```

```quiz
{ "questions": [
  { "q": "A strategy wins 30% of trades. Its average win is 4% and its average loss is 1.5%. What is its expectancy per trade, before costs?", "options": ["−0.15%", "+0.15%", "+1.20%", "+2.50%"], "answer": 1, "explain": "E = 0.30 × 4 − 0.70 × 1.5 = 1.20 − 1.05 = +0.15% per trade. That is positive but thin: with about 0.3% round-trip costs it would turn negative." },
  { "q": "Your payoff ratio is 3 (average win three times the average loss). What win rate do you need to break even before costs?", "options": ["75%", "50%", "33.3%", "25%"], "answer": 3, "explain": "W* = 1/(1 + b) = 1/(1 + 3) = 25%. Above that, expectancy is positive. This is why trend followers can be profitable with low win rates." },
  { "q": "A strategy has 12 trades, a profit factor of 2.4 and an SQN of 1.1. What is the most reasonable conclusion?", "options": ["The edge is proven because PF is above 2", "SQN is irrelevant when PF is high", "The sample is too small and noisy to separate the edge from luck; test on more data", "The strategy should be traded with more size"], "answer": 2, "explain": "With 12 trades, one or two outliers can create a high profit factor. An SQN of about 1 means the average trade is only about one standard error above zero, which is statistically weak." },
  { "q": "In the Trades tab you notice that many losing trades were up 4–5% (MFE) before reversing into losses. What does this suggest investigating?", "options": ["Adding a profit target or trailing stop that captures some of those open gains", "Removing the stop loss", "Increasing position size", "Nothing; MFE doesn't relate to exits"], "answer": 0, "explain": "Large MFE on losers means trades were often well in profit before turning. An exit that locks in part of those moves could improve results. Validate the change out-of-sample so you don't just fit the past." }
] }
```
