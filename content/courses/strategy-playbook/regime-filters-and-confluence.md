---
title: Regime filters and confluence
summary: Combining conditions with ALL and ANY, filtering trades by trend, trend strength and volatility, and why every extra rule makes overfitting more likely.
minutes: 12
---

Most strategies work well in some market conditions and badly in others. A trend system bleeds in sideways markets, and a dip-buyer gets crushed in a crash. The natural response is to add conditions: "only trade when the trend is up", "only when volatility is normal", "only when RSI *and* MACD *and* volume agree". Traders call this **confluence**.

Used carefully, a filter removes the regime where your idea is known to fail. Used carelessly, it becomes the most common way to fit a strategy to noise. This lesson is about telling the two apart.

## ALL versus ANY

Every rule group in the visual builder has a logic switch:

- **ALL**: every condition must be true on the same bar (logical AND).
- **ANY**: at least one condition must be true (logical OR).

Suppose condition A is true on 40% of bars and condition B on 50%. If they were independent:

$$
P(A \text{ and } B) = 0.4 \times 0.5 = 20\% \qquad P(A \text{ or } B) = 0.4 + 0.5 - 0.2 = 70\%
$$

ALL makes signals rarer and more selective. ANY makes them more frequent. Real indicators are rarely independent, though. "RSI(14) below 30" and "close below the lower Bollinger Band" both measure "price fell a lot recently", so they overlap heavily. Requiring both adds little new information but does add another parameter.

| Logic | Typical use | Watch out for |
| --- | --- | --- |
| ALL in **entry** groups | Trigger plus filters: "cross happened AND trend is up" | Trade count collapsing as you add conditions |
| ANY in **exit** groups | Several independent reasons to leave: "signal reversed OR momentum faded" | Exiting too early on a noisy secondary condition |
| ANY in entry groups | Alternative setups for the same idea | Mixing ideas so that no single one is tested properly |

## Triggers and filters

A clean entry has **one trigger** (an event, such as `crossesAbove`) and **zero or more filters** (states, such as `above`). Avoid requiring two events with ALL. "EMA 12 crosses above EMA 26 AND RSI crosses above 50" demands that both crossings happen on the *same bar*. That coincidence is rare, and the few trades it produces are mostly luck.

## Regime filters you can build

A regime filter classifies the market into states and only lets trades through in the right one.

| Regime question | Builder condition | Typical use |
| --- | --- | --- |
| Is the long-term trend up? | `close above sma(200)` or `sma(50) above sma(200)` | Long-only dip-buying, trend entries |
| Which way is Supertrend pointing? | `supertrend.direction above 0` | Only take longs in an uptrend regime |
| Is the market trending at all? | `adx above 25` | Trend and breakout systems |
| Is the market range-bound? | `adx below 20` | Mean-reversion systems |
| Is volatility compressed? | `bbands.bandwidth falling` or below a threshold | Breakout set-ups |
| Is volatility expanding? | `atr rising` (vs N bars ago) | Avoiding or targeting turbulent periods |

### How ADX works

ADX measures **trend strength, not direction**. It starts from directional movement: $+DM$ is today's high minus yesterday's high, and $-DM$ is yesterday's low minus today's low. On each bar only the larger of the two counts (if it is positive) and the other is set to zero. Both series are smoothed with Wilder's RMA and divided by ATR:

$$
+DI = 100 \cdot \frac{\text{RMA}_n(+DM)}{\text{ATR}_n}, \quad
-DI = 100 \cdot \frac{\text{RMA}_n(-DM)}{\text{ATR}_n}, \quad
DX = 100 \cdot \frac{|{+DI} - {-DI}|}{{+DI} + {-DI}}
$$

ADX is the RMA of $DX$. A strong downtrend produces a high ADX just as a strong uptrend does, which is why the `adx-trend` template pairs `adx above 25` with `plusDI above minusDI` to get direction. The 25 and 20 thresholds are conventions, not laws of nature.

> [!TIP]
> Match the filter to the failure mode. Before adding a filter, look at your worst losing streak on the Trades tab and ask what the market was doing at the time. If the losses clustered in sideways chop, a trend-strength filter addresses that cause. If they were scattered randomly, a filter will only fit noise.

## Why every extra rule raises overfitting risk

Each new condition costs you in two ways.

**1. Fewer trades, wider error bars.** Say a strategy makes 150 trades with a 50% win rate. The standard error of that win rate is $\sqrt{0.5 \cdot 0.5 / 150} \approx 4.1$ percentage points. Add a filter that is true 60% of the time and you keep roughly 90 trades, so the standard error grows to $\sqrt{0.25/90} \approx 5.3$ points. Every metric gets noisier, and noisy metrics flatter you.

**2. More combinations, more lucky winners.** If you try three conditions with five thresholds each, you have tested $5^3 = 125$ variants. Add a fourth and you're at $5^4 = 625$. Pick the best of many variants and you will find something impressive even in pure noise.

How impressive? For a Sharpe ratio estimated over $T$ years, the standard error is roughly $1/\sqrt{T}$ when the true Sharpe is near zero. With 6.25 years of data that is 0.4. If you test $N$ independent strategies that have **no edge at all**, the expected best Sharpe is roughly the expected maximum of $N$ standard normals times that standard error:

| Variants tried ($N$) | Expected best of $N$ (in standard errors) | Expected best Sharpe from pure noise (SE 0.4) |
| --- | --- | --- |
| 1 | 0.00 | 0.00 |
| 10 | 1.54 | ≈ 0.62 |
| 100 | 2.51 | ≈ 1.00 |
| 1,000 | 3.24 | ≈ 1.30 |

Try 100 variants on six years of data and a Sharpe around 1.0 is roughly what luck alone delivers. Real variants are correlated with each other, so the effective number of trials is smaller than the raw count, but the direction of the effect doesn't change. This is exactly what the report's **Deflated Sharpe Ratio** corrects for: it discounts your Sharpe according to how many parameter combinations were tried.

> [!WARNING]
> The variants you tried by hand count too. If you tweaked thresholds ten times before the run you saved, you have run eleven experiments, not one. Out-of-sample data you have already looked at and adjusted for is no longer out of sample.

## A discipline for adding rules

1. **Write the reason first.** "Mean reversion fails in downtrends, so require close above the 200-SMA" is a hypothesis. "Let's see if MFI helps" is a fishing trip.
2. **Prefer conventional values.** A 200-SMA or ADX 25 chosen in advance carries less overfitting risk than a tuned 173 or 27.5.
3. **Check the trade count** after every addition. If it halves, your confidence should drop too.
4. **Compare out-of-sample.** On the Robustness tab, check whether the filter improves the out-of-sample split, not just the in-sample period.
5. **Sweep it.** A good filter threshold sits on a plateau, where nearby values work similarly.
6. **Remove and re-test.** If removing a rule barely changes the results, the rule isn't doing anything, so delete it.

```lab
{ "template": "adx-trend", "symbol": "EURUSD=X", "source": "yahoo", "interval": "1d",
  "title": "Try it: ADX trend strength on EUR/USD",
  "description": "This template combines a trend-strength filter (ADX > 25) with a direction condition (+DI > −DI) using ALL logic. Note the trade count, then on the Robustness tab sweep the ADX threshold: is there a broad plateau or a single spike? Compare the Probabilistic Sharpe with the Deflated Sharpe. The gap between them shows how much the sweep itself costs you in confidence." }
```

```lab
{ "template": "rsi-reversion", "symbol": "^NSEBANK", "source": "yahoo", "interval": "1d",
  "title": "Try it: does the 200-SMA filter earn its place on Bank NIFTY?",
  "description": "Run the template as is and note max drawdown, trade count and the out-of-sample metrics on the Robustness tab. Then delete the 'close above SMA 200' condition from Long entry and re-run. Did the filter mainly cut losing trades in downtrends, or did it just cut trades? A filter that improves in-sample results but not the out-of-sample split is a warning sign." }
```

> [!KEY]
> ALL makes entries rarer and more selective, and ANY makes them more frequent. A good regime filter targets a known failure mode with a conventional parameter. Every extra rule shrinks your sample and adds combinations that can fit noise, so justify each one in advance, check it out of sample, and let the Deflated Sharpe tell you what is left after accounting for everything you tried.

```quiz
{ "questions": [
  { "q": "Your entry group requires 'EMA 12 crossesAbove EMA 26' AND 'RSI crossesAbove 50' with ALL logic. The backtest produces only 6 trades in 10 years. Why?",
    "options": ["ALL logic is broken for crossovers", "Both crossings must happen on the same bar, which is rare", "RSI cannot be combined with EMAs", "The engine needs ANY for entries"],
    "answer": 1,
    "explain": "Two events joined with ALL must coincide on a single bar. Use one event as the trigger and express the other idea as a state, e.g. 'RSI above 50'." },
  { "q": "A filter raised your in-sample Sharpe from 0.9 to 1.3 but lowered the out-of-sample Sharpe. What is the most likely explanation?",
    "options": ["The filter fitted noise specific to the in-sample period", "Out-of-sample data is always worse, so this is fine", "The filter needs a shorter warm-up", "The Deflated Sharpe is miscalculated"],
    "answer": 0,
    "explain": "A real improvement should show up, at least partly, on unseen data. Gains that appear only in the period the filter was designed on are the signature of overfitting." },
  { "q": "Which filter fits a mean-reversion system that keeps failing during strong, persistent trends?",
    "options": ["adx above 25", "atr rising", "volume above 0", "adx below 20"],
    "answer": 3,
    "explain": "ADX measures trend strength regardless of direction. Requiring ADX below 20 restricts trading to weaker-trend, more range-bound conditions, where fading moves has a better rationale. It is still a hypothesis you must test." },
  { "q": "You tested 100 parameter combinations on about six years of data and the best has a Sharpe of 1.0. Why should this not impress you yet?",
    "options": ["Sharpe ratios above 1 are impossible", "Six years is always enough data", "The best of 100 no-edge strategies would be expected to reach roughly that level by luck alone", "Sharpe ignores costs"],
    "answer": 2,
    "explain": "With a standard error of about 0.4, the expected best of 100 independent noise strategies is about 2.5 × 0.4 ≈ 1.0. Check the Deflated Sharpe, which accounts for the number of trials, and the out-of-sample results." }
] }
```
