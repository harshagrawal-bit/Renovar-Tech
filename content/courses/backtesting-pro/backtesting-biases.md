---
title: The backtesting biases that fool everyone
summary: Lookahead, survivorship, data-snooping, missing costs and bad price data. Learn how each one inflates a backtest and how to catch it before it catches you.
minutes: 12
---

A backtest is supposed to answer one question: *what would have happened if I had traded these rules?* A bias makes it answer a different, easier question without telling you, and the answer is almost always more flattering than the truth.

None of these biases need bad intent. They creep in through a single line of code, a convenient list of stocks, or the tenth tweak on a Friday night. Here are the five that matter most, how each inflates results, and how to detect each one in the Strategy Lab.

## 1. Lookahead bias

**Lookahead bias** means using information at decision time that was not available yet. It is the most dangerous bias because it can turn a useless rule into a spectacular one.

Common forms:

- Using **tomorrow's** price to decide **today's** trade.
- Using today's high or close to decide a trade placed at today's open.
- Using **full-sample statistics**, such as the all-time maximum, the average over the whole dataset, or a model fitted on all the data, at a point in time when that history hadn't happened yet.

The Lab's event loop protects visual rules automatically: they are evaluated at the close and filled at the next open. Code strategies get more freedom. `init` receives the **full history** so it can compute indicators efficiently, which means it can also peek at the future if you index past the current bar. Here is the bug in its purest form:

```js
// BROKEN ON PURPOSE: this strategy peeks at tomorrow's close.
const params = {};

function init({ data }) {
  const n = data.close.length;
  const tomorrowUp = new Float64Array(n).fill(NaN);
  for (let i = 0; i < n - 1; i++) {
    // data.close[i + 1] is the NEXT bar's close: unknowable at bar i
    tomorrowUp[i] = data.close[i + 1] > data.close[i] ? 1 : 0;
  }
  return { tomorrowUp };
}

function onBar({ ind, position, buy, exit, last }) {
  if (position.side === "flat" && last(ind.tomorrowUp) === 1) buy();
  if (position.side === "long" && last(ind.tomorrowUp) === 0) exit();
}
```

This will typically produce a remarkably steep, smooth equity curve, even though it fills at the next open and pays costs. That is the signature of lookahead: a result too good to be true. The fix is to only ever look backward. `data.close[i] > data.close[i - 1]` is a legitimate (if weak) momentum rule. `data.close[i + 1]` never is.

A subtler version doesn't use `i + 1` at all:

```js
// Also lookahead: the maximum of the WHOLE history includes future prices.
let allTimeMax = -Infinity;
for (let i = 0; i < data.close.length; i++) allTimeMax = Math.max(allTimeMax, data.close[i]);
```

Any rule that compares today's price to `allTimeMax` "knows" how high the market will eventually go. The causal alternative is a rolling window, such as `ta.highest(data.close, 252)`, which at bar $i$ only sees bars up to $i$.

### How the lookahead integrity test catches it

The Robustness tab includes a **lookahead integrity test**, and the idea behind it is simple:

1. Run the strategy on the full history and record every decision: each entry and exit, and the bar it happened on.
2. Cut the data off at an earlier point and run it again.
3. Compare. A causal strategy must make **exactly the same decisions** on every bar before the cut, because it never knew what came after.

If any past decision changes when the future is removed, information leaked backward. In the broken example, the bar right before the cut has no "tomorrow", so `tomorrowUp` is `NaN` there instead of 0 or 1. Wherever the full run entered or exited on such a bar, the truncated run does nothing. The decisions differ and the test fails.

> [!WARNING]
> A pass means no leak was detected in the decisions the test compared. It does not mean the strategy is good. The test can't see survivorship bias, data-snooping or unrealistic costs. Those you have to guard against yourself.

## 2. Survivorship bias

**Survivorship bias** means testing on a universe chosen with today's knowledge. Suppose you take the current NIFTY 50 members and backtest them over 15 years. The companies that shrank, were dropped from the index or were delisted are missing, and the ones that grew *into* the index are all there. Your universe is pre-filtered for success.

The same trap applies to single instruments. Choosing `RELIANCE.NS` because it is a famous long-term winner, or the crypto coins that still trade today on Binance, bakes hindsight into the test. Testing on a tradable index or ETF such as `^NSEI` or `SPY` reduces the problem. The index's history includes members while they were members, losers included.

**Guard:** choose instruments with rules you could have applied at the start of the test, and confirm the idea works on several markets, not just the one you already know went up.

## 3. Data-snooping (multiple testing)

Try enough ideas on the same data and something will look excellent by pure chance. If each test has a 5% chance of a false positive, the chance that at least one of 20 independent tests looks "significant" is

$$
1 - 0.95^{20} \approx 0.64
$$

That's 64%. Every parameter tweak, extra filter, swapped symbol or adjusted date range counts as another test, even the ones you ran and forgot.

**Guards:** write the hypothesis down *before* testing. Keep out-of-sample data you don't look at until the end. Use walk-forward analysis and the Deflated Sharpe Ratio, which raises the bar as the number of trials grows (see [overfitting and walk-forward](/learn/backtesting-pro/overfitting-and-walk-forward)).

## 4. Ignoring costs

With the Lab's defaults (0.1% commission per side, 5 bps slippage on market and stop fills), a round trip costs about

$$
0.1\% + 0.1\% + 0.05\% + 0.05\% = 0.30\%
$$

Costs are paid per trade, so they hit frequent traders hardest:

| Average gross profit per trade | Approx. net after 0.30% costs | Verdict |
| --- | --- | --- |
| +1.00% | +0.70% | Costs take 30% of the edge |
| +0.50% | +0.20% | Costs take 60% of the edge |
| +0.25% | −0.05% | A gross winner becomes a net loser |

At 100 round trips a year, 0.30% per trade adds up to roughly 30 percentage points of annual drag. Real costs can be higher than the defaults: wider spreads in small caps, exchange fees, and transaction taxes such as India's securities transaction tax. Set commission and slippage for the market you actually trade, and never present a zero-cost result as your headline.

## 5. Unadjusted prices

On a 2-for-1 split, a share trading at 1,000 starts trading at 500. Nobody lost money; each holder now has twice the shares. On a raw price chart, though, it looks like a 50% crash. That fake crash can trigger stops, short signals and breakouts that never happened. Dividends cause a smaller version of the same problem: the price drops by roughly the dividend amount on the ex-date, and an unadjusted series understates the total return of buy & hold.

The Lab's Yahoo daily stock data is **adjusted for splits and dividends** by default, so past prices are scaled to line up with today's. One side effect remains. Back-adjusted prices from long ago are not the prices traders actually saw, so rules based on absolute levels ("buy above 100") are suspect. Prefer relative rules such as percentages, ratios and indicators.

## Summary: bias, symptom, check

| Bias | Typical symptom | How to check in the Lab |
| --- | --- | --- |
| Lookahead | Unrealistically smooth curve, very high win rate | Robustness → lookahead integrity test |
| Survivorship | Works only on famous winners | Test on indices and several unrelated symbols |
| Data-snooping | Great in-sample, falls apart later | Out-of-sample split, walk-forward, Deflated Sharpe |
| Ignoring costs | Many tiny trades with a thin average profit | Keep default costs and look at average trade size |
| Unadjusted prices | Huge one-bar moves on split dates | Use adjusted daily data and relative rules |

> [!KEY]
> Each bias makes the backtest answer an easier question than the one you asked. Lookahead uses the future, survivorship uses hindsight, snooping uses luck, missing costs use free trading, and unadjusted data invents crashes. Run the lookahead integrity test on every code strategy, keep realistic costs, and count every variation you try.

```lab
{ "template": "rsi2-pullback", "symbol": "SPY", "source": "yahoo", "interval": "1d",
  "title": "Try it: how much do costs matter to a short-term strategy?",
  "description": "Run the RSI(2) pullback with default costs and note the net profit and number of trades. Then set commission and slippage to zero and run it again. The difference is what costs take from this strategy. Finally, open the Robustness tab and run the lookahead integrity test: a built-in template should pass." }
```

```quiz
{ "questions": [
  { "q": "Inside init, which of these lines introduces lookahead bias?", "options": ["sig[i] = data.close[i] > data.close[i - 1] ? 1 : 0", "sig[i] = data.close[i] > ma[i] ? 1 : 0, where ma comes from ta.sma", "sig[i] = data.close[i + 1] > data.close[i] ? 1 : 0", "sig[i] = data.high[i] - data.low[i]"], "answer": 2, "explain": "Index i + 1 is the next bar, which is not known at the close of bar i. The other lines only use the current bar and earlier bars, and ta indicators are causal." },
  { "q": "You backtest a strategy on the 50 stocks in today's NIFTY 50, starting 15 years ago. What is the main problem?", "options": ["Survivorship bias: companies that fell out of the index or were delisted are missing, so the universe is pre-selected for success", "Lookahead bias in the indicators", "Daily data is too coarse", "Too few stocks to diversify"], "answer": 0, "explain": "Picking members by today's index list uses information that wasn't available 15 years ago. The losers that dropped out are excluded and the winners that grew into the index are included." },
  { "q": "You test 20 unrelated rule variations and the best has a result that would be 'significant at 5%' on its own. Why should you be cautious?", "options": ["The 5% level is too strict for trading", "Costs weren't included", "Significance doesn't apply to trading strategies", "With 20 tries, the chance that at least one looks significant by luck alone is about 64%"], "answer": 3, "explain": "This is data-snooping. 1 − 0.95^20 ≈ 0.64, so the best of many tries is expected to look good even with no real edge. Validate it out-of-sample and use a deflated benchmark." },
  { "q": "How does the lookahead integrity test decide that a strategy leaks future information?", "options": ["It checks whether the Sharpe ratio is above 3", "It re-runs on truncated history and checks whether decisions made before the cut point change", "It scans the code for the word 'future'", "It compares the strategy with buy & hold"], "answer": 1, "explain": "A causal strategy makes the same decisions on past bars no matter how much later data exists. If removing the future changes a past entry or exit, the strategy must have been using it." }
] }
```
