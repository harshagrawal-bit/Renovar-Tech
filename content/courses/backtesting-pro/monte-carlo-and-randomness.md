---
title: Monte Carlo and the monkey test
summary: Resample your trades to see the range of outcomes your strategy could have produced, and race it against random entries to see whether its timing adds anything.
minutes: 12
---

Your backtest produced one equity curve. It is the result of one particular sequence of trades on one historical path. If the same trades had arrived in a different order, or the market had dealt a slightly different hand, the curve would look different, sometimes very different.

This lesson covers two tools that put the single result in context:

- **Monte Carlo resampling** (Risk tab) asks: *given trades like these, what range of outcomes was plausible?*
- **The random-entry "monkey" test** (Robustness tab) asks: *does this strategy's timing beat random timing with the same trading pattern?*

## Monte Carlo by bootstrap

The Lab's Monte Carlo uses the **bootstrap**. Take your list of $N$ trade returns and build a new, imaginary history by drawing $N$ trades at random **with replacement**: the same trade can be drawn twice and another not at all. Compound them into an equity path. Repeat 1,000 times.

For resample $b$ with drawn returns $r^{(b)}_1,\dots,r^{(b)}_N$:

$$
E^{(b)}_N = E_0 \prod_{k=1}^{N}\left(1 + r^{(b)}_k\right)
$$

Each resample is a plausible alternative history built from trades your strategy actually produced. Together, the 1,000 paths show the spread of luck around your single backtest.

### What the Risk tab shows

- **Percentile fan.** At each trade number, the 5th, 25th, 50th, 75th and 95th percentiles of equity across all paths. A wide fan means the outcome depends heavily on luck. A narrow fan rising above the start means the result is more dependable.
- **5th-percentile return.** 95% of resamples ended *better* than this. Treat it as a bad-but-plausible outcome, not a worst case.
- **95th-percentile max drawdown.** Only 5% of resamples had a *deeper* drawdown. It's a more useful planning number than the backtest's own max drawdown.
- **Probability of loss.** The share of resamples that ended below starting equity:

$$
P(\text{loss}) \approx \frac{1}{B}\sum_{b=1}^{B}\mathbf{1}\!\left\{E^{(b)}_N < E_0\right\}, \qquad B = 1{,}000
$$

If 87 of 1,000 resamples end below the start, $P(\text{loss}) \approx 8.7\%$.

## A worked example with five trades

Suppose a strategy made five trades: $+4\%, -2\%, +3\%, -1\%, +2\%$.

- **Actual result:** $1.04 \times 0.98 \times 1.03 \times 0.99 \times 1.02 \approx 1.0601$, so $+6.01\%$, with a max drawdown of 2.0%.
- **One resample:** $-2\%, -2\%, +3\%, -1\%, -2\%$ (the −2% was drawn three times and the +4% never). The product is $\approx 0.9597$, a loss of about $4.03\%$.
- **Another resample:** $+4\%, +4\%, +3\%, +2\%, -1\%$. The product is $\approx 1.1250$, a gain of $12.50\%$.

There are $5^5 = 3{,}125$ equally likely ways to draw five trades with replacement. Counting them exactly, 452 end below the start, so $P(\text{loss}) \approx 14.5\%$. That's for a strategy whose actual result was a gain, with three winners out of five trades. Small samples hide a lot of luck, and the bootstrap makes it visible.

### Bootstrap vs shuffle

A simpler method just **shuffles** the order of the actual trades. Multiplication doesn't care about order, so every shuffle ends at exactly the same final equity, and only the path and the drawdowns change. Our five trades in the order $-2\%, -1\%, +4\%, +3\%, +2\%$ still end at $+6.01\%$, but the max drawdown deepens from 2.0% to about 2.98%. Shuffling measures **sequence risk**. Bootstrapping measures that and **sampling risk** too, and that is why the Lab uses it.

> [!WARNING]
> Monte Carlo assumes trades are **independent** and that future trades look like past ones. Real trades cluster: trend followers lose repeatedly in choppy markets, and mean-reversion systems can take several big losses in a crash. Resampling also can't fix an overfitted strategy. If the trades came from a curve-fitted backtest, Monte Carlo will faithfully resample curve-fitted trades. Treat the fan as a *minimum* estimate of uncertainty.

## The random-entry ("monkey") test

Suppose your long-only strategy made money on `QQQ` over a decade when the index mostly rose. Was that skill, or would *any* long position held for similar stretches have done the same? Buy & hold doesn't answer this, because it is always in the market while your strategy might be invested only 40% of the time.

The monkey test builds the right comparison. The Robustness tab generates **300 random strategies** that each make **the same number of trades with the same holding times** as yours, but enter on random bars. They are exposed to the market about as much as you are. The only thing they lack is your entry logic.

Your **percentile rank** is the share of monkeys your strategy beat:

$$
\text{rank} = \frac{\#\{\text{monkeys with a worse result than yours}\}}{300}
$$

If your strategy returned 18% and 246 of the 300 monkeys did worse, your rank is $246/300 = 82\%$.

### Reading the rank

| Percentile rank | Interpretation |
| --- | --- |
| Around 50% | Your timing looks no better than random timing with the same exposure |
| 80–90% | Better than most monkeys, but about 1 in 10 to 1 in 5 skill-less strategies would score this well by chance |
| 95%+ | Random timing rarely does this well. That's evidence your entries add something, but not proof |
| Below 20% | Your entries may be systematically *worse* than random, which is sometimes a clue that the opposite signal is interesting |

If a strategy has no real skill, its rank is essentially a uniform random number. That means the rank works like a p-value: a 95th-percentile result happens by chance about 5% of the time. If you tested 30 variations and kept the one with a 96% rank, you have rediscovered data-snooping.

> [!TIP]
> The monkey test and buy & hold answer different questions. "Did I beat buy & hold?" asks whether trading was worth it at all. "Did I beat the monkeys?" asks whether **my timing** mattered once exposure is held equal. A strategy can lose to buy & hold yet beat the monkeys, because it times well but sits out too often. It can also beat buy & hold yet rank around 50%, because it just happened to dodge one crash.

## Practical pitfalls

- **Few trades, wide fan.** With 15 trades, Monte Carlo results are dominated by how often the biggest winner gets redrawn. Make the trade count bigger first.
- **Don't read the median as a forecast.** The 50th-percentile path is the middle of a distribution built from past trades. It isn't a prediction.
- **Resolution of 300 monkeys.** Each monkey is about 0.33 percentage points of rank. Differences between 96% and 97% are noise.
- **Strong trends flatter everyone.** In a big bull run, most long monkeys make money too. That's exactly why you compare against them instead of against zero.

> [!KEY]
> Your backtest is one path. Monte Carlo bootstrapping shows the spread of plausible outcomes from the same kinds of trades: the 5th-percentile return, the 95th-percentile drawdown and the probability of loss. The monkey test holds exposure equal and asks whether your entries beat random ones. Both assume the future resembles the past, and neither can rescue an overfitted strategy.

```lab
{ "template": "macd-momentum", "symbol": "QQQ", "source": "yahoo", "interval": "1d",
  "title": "Try it: Monte Carlo and the monkeys on the Nasdaq-100",
  "description": "Run MACD momentum on QQQ. On the Risk tab, read the Monte Carlo fan: how far apart are the 5th and 95th percentile paths, and what is the probability of loss? Compare the 95th-percentile drawdown with the backtest's max drawdown. Then open the Robustness tab, run the random-entry test, and ask: does the percentile rank suggest the MACD timing adds anything beyond simply being long a rising index?" }
```

```quiz
{ "questions": [
  { "q": "What is the key difference between bootstrapping trades and simply shuffling their order?", "options": ["Shuffling uses random numbers and bootstrapping doesn't", "Bootstrapping always gives a higher final return", "Bootstrapping draws with replacement, so the final return varies; shuffling keeps the same trades, so only the path and drawdown change", "There is no difference"], "answer": 2, "explain": "Compounding is order-independent, so every shuffle ends at the same final equity. Drawing with replacement changes which trades appear and how often, so it captures sampling luck as well as sequence luck." },
  { "q": "The Risk tab shows a 95th-percentile max drawdown of 31%, while the backtest's own max drawdown was 19%. How should you interpret this?", "options": ["Across resampled trade sequences, deeper drawdowns than 19% were quite plausible. Plan and size for something closer to 31%", "The backtest is wrong", "Drawdowns can never exceed 19%", "The strategy will lose 31%"], "answer": 0, "explain": "The backtest's drawdown is the one that happened on one path. The 95th-percentile figure says that only 5% of resamples were worse than 31%, which makes it a more realistic planning number." },
  { "q": "Your strategy ranks at the 55th percentile against 300 random-entry strategies with the same number of trades and holding times. What does that suggest?", "options": ["The strategy has a strong edge", "Its entry timing doesn't look meaningfully better than random entries with the same exposure", "It must have lookahead bias", "It beat buy & hold"], "answer": 1, "explain": "A rank near 50% is what you would expect from a strategy with no timing skill. Any profit it made is likely explained by being in the market, not by when it entered." },
  { "q": "Why can't Monte Carlo resampling rescue an overfitted strategy?", "options": ["Because it only uses 1,000 samples", "Because it ignores costs", "Because it can only be run on daily data", "Because it resamples the strategy's own trades; if those trades came from a curve-fitted backtest, the resamples inherit the same unrealistic edge"], "answer": 3, "explain": "Monte Carlo measures the luck within a set of trades, assuming they are representative. If the trades are flattering because of overfitting or bias, every resample is flattering too. Use out-of-sample tests and walk-forward analysis for overfitting." }
] }
```
