---
title: From backtest to paper trading
summary: Why live results drift from backtests, a step-by-step paper-trading protocol, the metrics to watch, kill-switch rules, and how to use the Lab's current signal.
minutes: 12
---

A backtest is a model of trading. Live trading is the real thing, and the two will differ. The only questions are by how much, and in which direction (almost always the worse one).

Paper trading means following your strategy in real time without real money. It is the cheapest way to measure that gap. It won't prove your strategy has an edge, because the sample is too short. What it will do is catch execution problems, data problems and your own behavioural problems before they cost you anything.

## Why live results differ

| Source of drift | What happens | How the Lab already models it |
| --- | --- | --- |
| **Costs and slippage** | Real spreads, commissions and fills differ from assumptions, especially at the open and in thin markets | Commission 0.1% per side and slippage 5 bps by default, both adjustable |
| **Latency and fills** | You can't always trade exactly at the open price, orders can partly fill, and auctions behave differently | Fills at the next bar's open, the earliest realistic point after a close-based signal |
| **Data differences** | Backtests on daily stocks use prices adjusted for splits and dividends, while you trade unadjusted prices. Your broker's feed can differ slightly too | Incomplete bars are dropped, so signals never use a bar that is still forming |
| **Regime change** | The market's behaviour shifts: volatility, trendiness, correlations | Not modelled. The Robustness tab shows how sensitive you are |
| **Alpha decay** | Edges get crowded or arbitraged away once widely known | Not modelled |
| **Overfitting** | The backtest flattered a lucky parameter choice | Out-of-sample split, walk-forward, Deflated Sharpe |
| **You** | Skipped signals, late orders, discretionary overrides | Not modelled, and often the largest source of drift |

Overfitting and behaviour often account for more of the gap than costs do. Costs are the easiest to measure, though, so start there.

## Worked example: a few basis points of slippage

A strategy averages **+0.50% per trade before costs** and trades about 40 times a year.

- **Backtest costs** (defaults): $2 \times (0.10\% + 0.05\%) = 0.30\%$ per round trip, so the net is **+0.20% per trade**, roughly 8% a year before compounding.
- **Live reality**: your actual slippage averages 15 bps per side, not 5. Costs become $2 \times (0.10\% + 0.15\%) = 0.50\%$ per round trip, so the net is **0.00% per trade**.

Ten extra basis points per side erased the entire edge. Strategies with small average trades (high-frequency, mean reversion, intraday) are the most exposed. Before going further, re-run your backtest with doubled or tripled slippage. If it can't survive that, it won't survive the market.

## The current signal

The Lab shows a **current signal**: what your rules say on the **latest completed bar**. Read it in light of the engine's timing:

- Signals are evaluated at a bar's close and filled at the **next bar's open**. A long signal on today's completed daily bar means "buy at the next open".
- Bars that are still forming are dropped, so a daily signal appears only after the day's bar is complete. A condition that looks "about to trigger" during the day is not a signal yet. That is correct, because the backtest never acted on unfinished bars either.
- If you trade from a code strategy, check that it passes the **lookahead integrity test** on the Robustness tab. If past decisions change when history is truncated, the strategy is peeking at the future, and its current signal can't be trusted.

## A paper-trading protocol

1. **Freeze the strategy.** Save the exact rules and settings (costs, sizing, direction, fill mode). Nothing changes during the paper period.
2. **Write down expectations.** From the report: trades per month, win rate, average trade, exposure, the longest losing streak and the Monte Carlo 95th-percentile drawdown.
3. **Run the routine at every bar close.** Re-run the strategy in the Lab, read the current signal and log it before the next session opens.
4. **Record realistic fills.** For each signal, log the price you could actually have traded at the next open (from your broker's quotes, including the spread) next to the price the Lab assumes.
5. **Log everything.** Date, signal, intended action, realistic fill, the Lab's fill, the difference in basis points, and any deviation you made with the reason.
6. **Set a minimum duration** in both time and trades, for example three months *and* 20–30 trades, whichever comes later. Slow strategies need patience. Fast ones need extra scrutiny of costs.
7. **Decide with criteria you wrote in advance**, not with how the last week felt.

> [!WARNING]
> Don't modify the rules during the paper period, even if a change "obviously" helps. Every edit resets the experiment and turns your paper results into more in-sample fitting.

## Metrics to monitor

| Metric | Compare with | Red flag |
| --- | --- | --- |
| Slippage per fill | Your modelled bps | Consistently more than 2–3× the assumption |
| Signal agreement | Your log vs a fresh Lab re-run | Any mismatch: a data issue, a bug or lookahead |
| Trade frequency | Backtest trades per month | Far more or far fewer than expected |
| Win rate, average trade | Backtest values plus or minus sampling error | Outside a wide band after enough trades |
| Drawdown | Monte Carlo 95th-percentile drawdown | Exceeded |
| Exposure | Backtest exposure | Materially different time in market |

### Be careful with small samples

With $n$ trades, the standard error of a win rate $p$ is $\sqrt{p(1-p)/n}$. If the backtest win rate is 60% and you've paper-traded 30 trades:

$$
SE = \sqrt{\frac{0.6 \times 0.4}{30}} \approx 0.089 \quad\Rightarrow\quad 95\% \text{ range} \approx 60\% \pm 17.5\% = 42.5\% \text{ to } 77.5\%
$$

A 45% paper win rate after 30 trades is disappointing, but it is *not* statistical proof that the edge is gone. Even after 100 trades the range is still about 50% to 70%. Paper trading is far better at catching **execution and process** problems than at confirming an edge.

## Kill-switch rules

A kill switch is a rule, written before you start, that pauses trading as soon as it triggers, with no renegotiation. It exists because in the moment you will always find a reason to keep going, or to quit too early. Examples:

- **Drawdown:** pause if the drawdown exceeds the Monte Carlo 95th-percentile drawdown.
- **Losing streak:** pause after a streak whose probability is under 1% at the backtest win rate (see the streak table in the previous lesson).
- **Execution:** pause if average slippage over 10 or more fills exceeds three times the assumption, then re-test with the realistic cost.
- **Integrity:** pause on any mismatch between your logged signals and a fresh Lab re-run until it is explained.
- **Structural change:** pause if the instrument's trading hours, tick size, fees or listing change.

A kill switch means **pause and investigate**, not "the strategy is dead". After a pause, restart only with a written explanation, and treat any rule change as a brand-new strategy that needs fresh out-of-sample evidence.

> [!NOTE]
> Paper trading flatters you in two ways. There is no market impact, and there is no fear. Your first weeks with real money, even at very small size, will teach you things paper can't. When you do go live, start smaller than you think necessary. Nothing in the Academy is financial advice: the decision, and the risk, are yours.

```lab
{ "template": "rsi-reversion", "symbol": "^NSEI", "source": "yahoo", "interval": "1d",
  "title": "Try it: read the current signal and stress the costs",
  "description": "Run the template and find the current signal for the latest completed bar: what would you do at the next open? Then stress-test the costs: set slippage to 15 and then 25 bps and re-run. How much of the net profit survives? Finally switch fill timing to 'close' and notice that the report flags the result as optimistic: how big is that gap?" }
```

```lab
{ "template": "code-dual-rsi", "symbol": "ETHUSDT", "source": "binance", "interval": "1h",
  "title": "Try it: integrity checks before paper trading a code strategy",
  "description": "Before trusting any code strategy's current signal, open the Robustness tab and confirm that it passes the lookahead integrity test. Then note trades per month and average trade return: on hourly bars, how many basis points of extra slippage would it take to wipe out the average trade? That is the margin of safety your paper-trading log needs to measure." }
```

> [!KEY]
> Live results drift from backtests through costs, fills, data differences, regime change, decay, overfitting and behaviour. Paper trade a frozen strategy, log every signal and realistic fill, and compare against expectations you wrote in advance, keeping small-sample noise in mind. Define kill-switch rules before you start, and treat them as "pause and investigate".

```quiz
{ "questions": [
  { "q": "Your strategy averages +0.40% per trade before costs. Backtest costs are 0.30% per round trip. Live slippage turns out to be 10 bps per side higher than modelled. What is the live net average trade, approximately?",
    "options": ["+0.10%", "−0.10%", "+0.30%", "0.00%"],
    "answer": 1,
    "explain": "Live round-trip costs = 0.30% + 2 × 0.10% = 0.50%. Net = 0.40% − 0.50% = −0.10% per trade. A positive backtest became a losing strategy." },
  { "q": "On a daily strategy, it is mid-session and RSI is below 30 on the still-forming bar. What does the Lab's current signal reflect?",
    "options": ["The forming bar, so you should buy now", "Nothing until the next weekly bar", "The latest completed bar only, because forming bars are dropped and signals act at the next open", "An average of the last and forming bars"],
    "answer": 2,
    "explain": "Incomplete bars are dropped so results never change retroactively. The backtest only ever acted on completed bars, and acting intraday on a forming bar would be a different, untested strategy." },
  { "q": "The backtest win rate is 60%. After 30 paper trades your win rate is 47%. What is the most reasonable conclusion?",
    "options": ["The result is within plausible sampling error, so keep logging and check execution and process issues", "The edge is definitely gone", "The backtest must have lookahead bias", "Increase size to reach significance faster"],
    "answer": 0,
    "explain": "The 95% range for 30 trades around 60% is roughly 42–78%. A 47% result isn't proof of failure, though it deserves watching. Paper trading is better at detecting execution and process problems than at confirming an edge." },
  { "q": "Which of these is a well-formed kill-switch rule?",
    "options": ["Stop if I feel the market has changed", "Stop after any losing week", "Never stop, because systems must be followed", "Pause if the drawdown exceeds the Monte Carlo 95th-percentile drawdown, then investigate before restarting"],
    "answer": 3,
    "explain": "A good kill switch is objective, set in advance and tied to the strategy's own expected range. It pauses for investigation rather than declaring the strategy dead on emotion." }
] }
```
