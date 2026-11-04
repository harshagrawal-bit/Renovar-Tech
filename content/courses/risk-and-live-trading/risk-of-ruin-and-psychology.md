---
title: Risk of ruin and trading psychology
summary: The asymmetric math of drawdowns, how long losing streaks really get, what the Monte Carlo fan tells you, and how to stick with a system through the bad stretches.
minutes: 12
---

Every strategy that makes money also loses money, sometimes for months. The question is never *whether* you'll hit a drawdown. It is how deep it goes, how long it lasts, and whether you'll still be following your rules at the bottom.

This lesson covers the numbers first, because they are less intuitive than they look, and then the human side, because that is where most systems actually die.

## The asymmetry of losses

A loss of $L$ needs a larger gain $G$ to get back to where you started:

$$
G = \frac{L}{1 - L}
$$

| Drawdown | Gain needed to recover |
| --- | --- |
| 10% | 11.1% |
| 20% | 25.0% |
| 30% | 42.9% |
| 40% | 66.7% |
| **50%** | **100%** |
| 75% | 300% |
| 90% | 900% |

Small drawdowns are cheap to recover from, and large ones become almost impossible. A strategy that loses half its equity has to **double** just to get even, and at a modest growth rate that can take years. This is why the first rule of risk management is to keep drawdowns in the region where recovery is realistic.

## What "ruin" means

With fixed fractional sizing you never literally hit zero, since each loss takes a fraction of what remains. In practice **ruin is the drawdown at which you stop**: you lose confidence, hit a broker margin limit, or need the money. Call it $D$. After $k$ consecutive losses at risk $r$ per trade:

$$
E_k = E_0 (1 - r)^k \quad\Rightarrow\quad k = \frac{\ln(1 - D)}{\ln(1 - r)}
$$

For $D = 50\%$:

| Risk per trade $r$ | Consecutive losses to a 50% drawdown |
| --- | --- |
| 0.5% | 139 |
| 1% | 69 |
| 2% | 35 |
| 5% | 14 |
| 10% | 7 |
| 25% | 3 |

At 1% risk, ruin needs an absurd streak. At 10% risk, it needs a streak that every strategy eventually produces. The next section shows how often that is.

## Losing streaks are longer than you think

If each trade loses with probability $1 - W$ independently, the chance that one *particular* run of $k$ trades loses every time is:

$$
P(k \text{ losses in a row}) = (1 - W)^k
$$

For a trend system with $W = 0.40$, five straight losses starting at a given trade has probability $0.6^5 \approx 7.8\%$. That looks rare. But over many trades you get many chances for a streak to start. Here is the probability of seeing **at least one** losing streak of $k$ or more within 100 trades, computed exactly for independent trades:

| Streak length $k$ | Win rate 40% (trend-style) | Win rate 65% (reversion-style) |
| --- | --- | --- |
| 4 or more | 99.9% | 63% |
| 5 or more | 97.6% | 28.5% |
| 6 or more | 87.3% | 10.9% |
| 8 or more | 49.0% | 1.4% |
| 10 or more | 20.5% | 0.2% |

A trend follower with a 40% win rate should *expect* at least one streak of five or more losses in 100 trades, and has roughly even odds of eight in a row. Even the high-win-rate system has better-than-even odds of four straight losses.

### Worked example: streak meets sizing

The 40% trend system hits ten straight losses, which has about a 20% chance of happening somewhere in 100 trades:

- At **2%** risk per trade: $0.98^{10} \approx 0.817$, a drawdown of about **18%** from the streak alone.
- At **5%** risk per trade: $0.95^{10} \approx 0.599$, a drawdown of about **40%**, which needs a 67% gain to recover.

Same strategy, same luck. The only difference is the sizing decision you made before the streak began.

> [!WARNING]
> These figures assume trades are independent. Real losses cluster: a trend system's losses bunch up in choppy regimes and a dip-buyer's in crashes. Treat the table as an *optimistic baseline* for how long streaks get, not a worst case.

## The Monte Carlo view

Your backtest shows one sequence of trades: the one history happened to produce. Its max drawdown is a single draw from a range of drawdowns you could plausibly have experienced with the same trades.

The **Risk** tab's Monte Carlo simulation makes that range visible. It builds 1,000 alternative histories by resampling your trades with replacement, then reports:

- A **percentile fan** of equity paths.
- The **5th-percentile return**: a bad-but-plausible outcome for the period.
- The **95th-percentile drawdown**: a drawdown that only 5% of the simulated paths exceeded.
- The **probability of loss**: the share of paths that ended below the starting equity.

Note the difference between shuffling and resampling. With compounding at a fixed fraction, merely reordering the same trades leaves the final return unchanged, since it is a product of the same factors, but the drawdown changes. Resampling with replacement also varies *which* trades occur, so final returns spread out too.

**Plan around the 95th-percentile drawdown, not the backtest's max drawdown.** If the backtest shows a 15% max drawdown and the Monte Carlo 95th percentile is 27%, then 27% is your realistic planning number. If you couldn't tolerate 27%, reduce size before you start.

The bootstrap treats trades as independent, so it can understate clustered losses. It is a better planning number than a single backtest path, but it is still not a worst case.

## Psychology: why good systems get abandoned

Most systematic traders don't fail because their system breaks. They fail because they **stop following it** during a normal drawdown, often right before it recovers.

- **Loss aversion.** Research in behavioural economics finds that losses hurt roughly twice as much as equivalent gains feel good. A 10% drawdown feels like a disaster even when it is statistically routine.
- **Recency bias.** Five recent losses feel like evidence that "the market has changed", even when the table above says they are expected.
- **The urge to tinker.** Changing parameters mid-drawdown is curve-fitting to the most recent losses. You lock in the drawdown and lose the recovery.
- **Outcome bias.** Judging each trade by its result rather than by whether you followed the rules.

## A pre-commitment plan

Make the decisions while you are calm, before the drawdown, and write them down:

1. **Expected range.** Note the Monte Carlo 95th-percentile drawdown, the longest losing streak on the Trades tab and the max drawdown duration on the Risk tab. These are "normal".
2. **Size for your stomach.** If that drawdown is more than you can sit through, cut position size now.
3. **Review on a schedule.** Assess the system monthly or quarterly, not after every loss.
4. **Define "broken" in advance.** For example: a drawdown well beyond the 95th percentile, a losing streak with a probability under 1% for your win rate, or behaviour that contradicts the strategy's logic, such as a trend system losing during strong trends.
5. **Journal every deviation.** If you override the system, write down why. Most overrides turn out to be fear or greed, and the journal makes that visible.

> [!TIP]
> Before trading a strategy, write one sentence: "I expect drawdowns of up to X% lasting up to Y months, and losing streaks of up to Z trades." Fill X, Y and Z from the Risk and Trades tabs. Reread it in your first drawdown.

```lab
{ "template": "macd-momentum", "symbol": "QQQ", "source": "yahoo", "interval": "1d",
  "title": "Try it: the Monte Carlo fan for a MACD strategy",
  "description": "Note the historical max drawdown on the Overview tab. Then go to the Risk tab and compare it with the Monte Carlo 95th-percentile drawdown and the probability of loss. How much worse is the realistic planning number? On the Trades tab, check the longest losing streak and compare it with the streak table in this lesson for the strategy's win rate." }
```

```lab
{ "template": "donchian-breakout", "symbol": "RELIANCE.NS", "source": "yahoo", "interval": "1d",
  "title": "Try it: drawdown duration on Reliance Industries",
  "description": "Breakout systems tend to have long flat or underwater stretches. On the Risk tab, find the max drawdown duration, and on the Overview tab look at the underwater chart. Ask yourself honestly whether you would still be running this strategy at the deepest point. Then fill in the X, Y and Z of your pre-commitment sentence from these numbers." }
```

> [!KEY]
> Drawdowns compound against you: a 50% loss needs a 100% gain. Losing streaks are longer and more common than intuition suggests, especially at low win rates. Plan around the Monte Carlo 95th-percentile drawdown rather than the single historical path, size so that drawdown is survivable, and decide in advance what "normal" and "broken" look like.

```quiz
{ "questions": [
  { "q": "Your account falls from 10,000 to 6,000. What percentage gain do you need to get back to 10,000?",
    "options": ["40%", "50%", "60%", "66.7%"],
    "answer": 3,
    "explain": "A 40% loss needs G = 0.4 / 0.6 ≈ 66.7%: from 6,000, you need +4,000, which is two-thirds of 6,000." },
  { "q": "A strategy has a 40% win rate. Over 100 independent trades, how surprised should you be by a streak of 6 losses in a row?",
    "options": ["Very: it has under a 1% chance", "Not at all: there is roughly an 87% chance of at least one such streak", "Somewhat: about a 20% chance", "It is impossible with a positive expectancy"],
    "answer": 1,
    "explain": "Although 0.6⁶ ≈ 4.7% for one specific run, over 100 trades there are many places for a streak to start. The chance of at least one streak of 6 or more is about 87%." },
  { "q": "The backtest max drawdown is 14%. The Monte Carlo 95th-percentile drawdown is 26%. Which number should drive your position sizing?",
    "options": ["26%, because the historical path is just one draw and a worse sequence of the same trades is plausible", "14%, because it actually happened", "The average of the two", "Neither: drawdowns can't be planned"],
    "answer": 0,
    "explain": "The historical drawdown reflects one ordering and selection of trades. The 95th percentile of resampled paths is a more realistic planning number, and even it can understate clustered losses." },
  { "q": "Three months into live trading, your system is in a drawdown within its Monte Carlo 95th percentile, and the losing streak is within the expected range. What does a pre-commitment plan tell you to do?",
    "options": ["Change the parameters to fit the recent losses", "Switch to a different strategy that did well last month", "Keep following the rules and review at the scheduled date, because this is within the defined normal range", "Double the position size to recover faster"],
    "answer": 2,
    "explain": "You defined 'normal' in advance precisely so that a routine drawdown doesn't trigger emotional changes. Tinkering mid-drawdown fits the recent noise, and sizing up raises the risk of ruin." }
] }
```
