---
title: What is algorithmic trading?
summary: Rules become signals, signals become orders, and a backtest shows how those rules would have behaved in the past, not how they will behave next.
minutes: 9
---

## From an opinion to an algorithm

An algorithmic trading strategy is a set of rules precise enough that a computer can follow them without asking you anything. "Buy when the market looks cheap" is an opinion. "At the close of each day, if the 14-day RSI is below 30 and price is above its 200-day average, buy at the next open; sell when RSI closes above 55" is an algorithm.

The test is simple: could two people, given the same data and the same rules, ever disagree about what to do? If yes, the rule is not finished yet.

Every strategy, however sophisticated, is the same three-stage pipeline:

| Stage | What happens | Example |
| --- | --- | --- |
| **Rules** | Fixed conditions you write in advance | "Fast average crosses above slow average" |
| **Signals** | The rules are evaluated on each new bar and produce *buy*, *sell* or *do nothing* | At Tuesday's close the fast average crossed above the slow one, so the signal is *buy* |
| **Orders** | Each signal becomes an instruction with a size, an order type and a price | Buy with 100% of equity at Wednesday's open, with a stop 2×ATR below |

The rules are the part you design. The signals are mechanical. The orders are where theory meets reality: how much, at what price, and at what cost. A strategy that looks brilliant at the signal level can fall apart at the order level, which is why this course gives fills and costs a lesson of their own.

## A tiny worked example

Take a toy rule: *be long when today's close is above the average of the last 3 closes (including today); otherwise be flat.* Here are five days of prices:

| Day | Close | 3-day average | Close above average? | Signal at the close | Position on the next day |
| --- | --- | --- | --- | --- | --- |
| 1 | 100 | not enough data | — | none (warm-up) | flat |
| 2 | 102 | not enough data | — | none (warm-up) | flat |
| 3 | 104 | (100 + 102 + 104) / 3 = 102.00 | yes | buy | long |
| 4 | 101 | (102 + 104 + 101) / 3 = 102.33 | no | sell | flat |
| 5 | 103 | (104 + 101 + 103) / 3 = 102.67 | yes | buy | long |

Three things are worth noticing.

1. **Warm-up.** Days 1 and 2 produce no signal because a 3-day average needs three values. Every indicator has a warm-up period; in the Strategy Lab those bars produce `NaN` and any condition that uses them is simply false.
2. **Timing.** The signal on day 3 can only be computed once day 3 has closed, so the earliest realistic fill is day 4's open. The Lab fills at the next bar's open by default for exactly this reason.
3. **Turnover.** The rule changed its mind twice in three days. Every flip pays commission and slippage, so a rule that looks harmless on paper can be expensive to run.

## Discretionary vs systematic

| | Discretionary trading | Systematic trading |
| --- | --- | --- |
| Who decides | A person, case by case | Pre-written rules |
| Consistency | Varies with mood, fatigue and recent results | Identical decisions for identical inputs |
| Can it be tested on history? | Only loosely, because you can't replay your own judgement | Yes, exactly, bar by bar |
| Strength | Can use context that is hard to put into rules | Scales across many markets; removes in-the-moment emotion |
| Main weakness | Hard to know whether skill or luck drove results | Can be fitted to past noise; rules can stop working |

Systematic is not automatically better. A skilled discretionary trader can react to things a simple rule can't express. But systematic trading has one decisive advantage for learning: **it can be tested**. You can ask what an exact set of rules would have done over twenty years of data, in minutes, and then try to break it.

## What a backtest can tell you

A backtest replays history one bar at a time, applies your rules, simulates fills and costs, and records what would have happened. Done honestly, it can answer questions like these:

- **Is there any edge after costs?** Or does the profit disappear once commission and slippage are charged?
- **How painful was it?** Maximum drawdown, the longest time underwater, the worst losing streak.
- **How does it behave?** How often it trades, how long it holds, what fraction of the time it is in the market.
- **Is it fragile?** Does the result survive small parameter changes, a different time period or a different market?

## What a backtest cannot tell you

- **The future.** Markets change: participants, regulation, costs and volatility regimes all shift. A rule that worked from 2005 to 2020 may simply stop.
- **Your behaviour.** A backtest assumes you follow every signal. Whether you would keep following them through a 30% drawdown is a separate question.
- **The truth behind bad assumptions.** If fills or costs are unrealistic, the output is fiction with decimals. That is why the engine fills at the next open, charges 0.1% commission and 5 bps slippage per side by default, and flags anything optimistic.
- **Whether you just got lucky.** This is the big one.

Suppose a rule has no real edge, but there is a 5% chance that random noise makes any single backtest of it look impressive. If you try $k$ independent variations, the chance that at least one looks impressive purely by luck is

$$
P(\text{at least one false positive}) = 1 - (1 - p)^k
$$

With $p = 0.05$ and $k = 20$ variations, that is $1 - 0.95^{20} \approx 0.64$, a 64% chance. With 100 variations it is about 99.4%. Real parameter variations are not fully independent, so the exact figure differs, but the lesson holds: **the more things you try, the less the best result means.** The Robustness tab's walk-forward analysis, random-entry test and Deflated Sharpe Ratio exist to fight exactly this.

> [!WARNING]
> A backtest is evidence, not proof. Its real job is to kill bad ideas cheaply. It can never certify that a good-looking idea will make money.

## The platform loop: Learn → Build → Validate → Publish

The whole platform is organised around one repeating loop, and your Roadmap tracks where you are in it.

1. **Learn.** In the Academy, understand a concept and, just as important, how it fails.
2. **Build.** In the Strategy Lab, pick a market and interval, then express the idea as rules using the visual builder, JavaScript code or the AI assistant.
3. **Validate.** Read the report: Overview, Returns, Trades, Risk, Robustness and Verdict. Most ideas should die here. That is the process working, not failing.
4. **Publish.** Share what survives in the Community, where others can re-run it on fresh data, fork it and poke holes in it.

Then go round again with a better question. Strong systematic traders are rarely the ones with the cleverest first idea. They are the ones who reject bad ideas fastest.

> [!KEY]
> An algorithm is a rule precise enough to be executed without judgement: rules produce signals, and signals produce orders. Backtesting lets you test those rules on history, but it measures the past under assumptions you choose, so treat every result as a hypothesis to attack, not a promise.

```lab
{
  "template": "sma-crossover",
  "symbol": "SPY",
  "source": "yahoo",
  "interval": "1d",
  "title": "Try it: your first backtest, the Golden Cross on SPY",
  "description": "Run the 50/200 SMA crossover on the S&P 500 ETF. On the Overview tab, compare its equity curve and max drawdown with buy & hold, then look at the trade count: a handful of trades over two decades is very little evidence either way. Finish on the Verdict tab and read which strengths and warnings it lists."
}
```

```quiz
{
  "questions": [
    {
      "q": "Which of these is a complete trading algorithm?",
      "options": [
        "Buy strong companies when the market dips",
        "At each daily close, if the 20-day SMA is above the 50-day SMA, be long from the next open; otherwise be flat",
        "Sell when the chart starts to look weak",
        "Buy when momentum is good and volume confirms it"
      ],
      "answer": 1,
      "explain": "Only the second option is precise enough that two people (or a computer) with the same data would always take the same action. The others need judgement to decide what counts as strong, weak or good."
    },
    {
      "q": "Your rule produces a buy signal using Tuesday's daily close. With the Strategy Lab's default settings, when is the order filled?",
      "options": [
        "At Tuesday's open",
        "At Tuesday's close",
        "At Wednesday's open",
        "At Wednesday's close"
      ],
      "answer": 2,
      "explain": "Signals are evaluated once a bar has closed, and the earliest realistic chance to act on that information is the next bar's open. Filling at Tuesday's open would use information you didn't have yet."
    },
    {
      "q": "You test 60 parameter combinations of a rule and keep the one with the best profit. Why should you be sceptical of that best result?",
      "options": [
        "With many attempts, the best one is likely to look good partly by luck, so its result overstates the real edge",
        "Because the engine adds extra costs when you test many combinations",
        "Because the best combination always uses the shortest periods",
        "There is no reason; the best backtest is the most reliable estimate"
      ],
      "answer": 0,
      "explain": "Selecting the maximum of many noisy results inflates it, the multiple-testing problem. That is why the Robustness tab offers walk-forward analysis and a Deflated Sharpe Ratio that accounts for how many combinations you tried."
    },
    {
      "q": "Which question can a backtest NOT answer, however carefully it is run?",
      "options": [
        "How deep the worst drawdown was in the tested period",
        "Whether the strategy was still profitable after commission and slippage",
        "How often the strategy traded and how long it held positions",
        "Whether the strategy will be profitable over the next five years"
      ],
      "answer": 3,
      "explain": "A backtest describes the past under stated assumptions. It can reveal drawdowns, costs and behaviour, but markets change, so it can never guarantee future performance."
    }
  ]
}
```
