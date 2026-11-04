---
title: Position sizing
summary: Percent of equity, fixed fractional risk, ATR-based volatility sizing and the Kelly criterion, with worked examples and the reasons professionals bet a fraction of Kelly.
minutes: 13
---

Two traders take exactly the same trades. One ends the year with a modest gain and a calm equity curve. The other blows up. The only difference is **how much** they traded each time.

Position sizing can't create an edge: if your rules lose money on average, no sizing scheme fixes that. But it decides how violently your equity swings, how deep your drawdowns go, and whether you survive long enough for a real edge to show up. It is the part of a strategy most beginners skip and most professionals obsess over.

## The menu

| Method | Rule | In the Lab |
| --- | --- | --- |
| Fixed units | Always trade $q$ units | Settings: `fixedUnits` |
| Fixed cash | Always trade a fixed notional amount | Settings: `fixedCash` |
| Percent of equity | Notional = $p \times$ equity | Settings: `percentEquity` (default **100%**) |
| Fixed fractional risk | Lose at most $r$ of equity if the stop is hit | Code: `buy({ size })` |
| Volatility (ATR) sizing | Fixed fractional risk with the stop set in ATRs | Code: `buy({ size })` |
| Kelly | The risk fraction that maximises long-run growth | A ceiling, not a setting |

## Percent of equity: simple, but risk floats

The Lab's default puts 100% of equity into each trade. That is a clean way to measure a signal, but the **risk per trade depends on the stop distance**. A 3% stop risks 3% of equity, and a 10% stop risks 10%. Across markets the gap is even bigger: at 100% sizing, a 2×ATR stop might mean 2–3% of equity on an index and 8% on a crypto pair. Your "same" strategy is then taking very different risks on each.

## Fixed fractional risk

Decide what fraction $r$ of equity $E$ you are willing to lose if the stop is hit, then work out the position from the distance to the stop:

$$
\text{units} = \frac{r \cdot E}{P_{\text{entry}} - P_{\text{stop}}}
\qquad
\text{fraction of equity deployed} = \frac{r \cdot P_{\text{entry}}}{P_{\text{entry}} - P_{\text{stop}}}
$$

A wide stop gives a small position and a tight stop a large one, but the loss at the stop is the same either way. A common rule of thumb is to risk somewhere between 0.5% and 2% of equity per trade. It is a convention, not a law, and the right number depends on your strategy's losing streaks (next lesson).

## Volatility (ATR) sizing

Volatility sizing is fixed fractional risk with the stop set at $k$ ATRs. That makes position size inversely proportional to volatility:

$$
\text{units} = \frac{r \cdot E}{k \cdot \text{ATR}}
$$

This is the Turtle rule in modern form: size so that a one-ATR move is worth a fixed slice of the account.

### Worked example: one rule, two markets

Equity is 10,000 and you risk $r = 1\%$ (100) per trade, with a stop at 2×ATR. The prices are illustrative:

| | SPY | BTC |
| --- | --- | --- |
| Price | 500 | 60,000 |
| ATR(14) | 6 (1.2% of price) | 2,400 (4% of price) |
| Stop distance $2 \times \text{ATR}$ | 12 | 4,800 |
| Units $= 100 / \text{distance}$ | 8.33 | 0.0208 |
| Notional | ≈ 4,167 | 1,250 |
| Fraction of equity deployed | **41.7%** | **12.5%** |
| Loss if stopped (before costs) | 100 | 100 |

Both trades risk the same 100. At the default 100% of equity, the BTC trade would risk 8% of the account and the SPY trade 2.4%: a 3.3× difference in risk for "the same strategy".

### Doing it in code

The visual settings size by equity, cash or units. For risk-based sizing, use a code strategy. `buy()` accepts `size` as a fraction of equity from 0 to 1:

```js
const params = { fast: 20, slow: 50, atrMult: 2, riskPct: 1 };

function init({ data, ta, params }) {
  return {
    fast: ta.ema(data.close, params.fast),
    slow: ta.ema(data.close, params.slow),
    atr:  ta.atr(data, 14),
  };
}

function onBar({ bar, ind, params, position, buy, exit, crossover, crossunder, last }) {
  if (position.side === "flat" && crossover(ind.fast, ind.slow)) {
    const stopDist = params.atrMult * last(ind.atr);           // price distance to the stop
    const size = Math.min(1, (params.riskPct / 100) * bar.close / stopDist); // fraction of equity
    buy({ size, stopLoss: bar.close - stopDist });
  }
  if (position.side === "long" && crossunder(ind.fast, ind.slow)) exit();
}
```

Three details matter here. The size is capped at 1, so a very tight stop can't demand leverage. The calculation uses the signal bar's close, but you are filled at the next open, so realised risk differs slightly. And gaps through the stop can exceed $r$, because sizing controls the planned loss, not the worst case.

> [!NOTE]
> Small positions need **fractional units** enabled in settings. With it off, 0.0208 BTC can't be bought, and the order may round to an unusable size.

## The Kelly criterion

What fraction should you risk to grow fastest over the long run? John Kelly's answer (1956) maximises the expected logarithm of wealth. For a repeated bet that wins $R$ times the amount risked with probability $W$, and loses the amount risked otherwise:

$$
f^* = W - \frac{1 - W}{R}
$$

Here $W$ is the win rate and $R$ the ratio of average win to average loss. In trading, $f^*$ is the fraction of equity you **lose on an average losing trade**, not the size of the position.

### Worked example

A backtest shows $W = 0.55$ and $R = 1.5$:

$$
f^* = 0.55 - \frac{0.45}{1.5} = 0.55 - 0.30 = 0.25
$$

Full Kelly says to risk 25% of equity per trade. Here is the expected log-growth per trade, $g(f) = W\ln(1 + fR) + (1 - W)\ln(1 - f)$, at different fractions:

| Fraction risked | Share of Kelly | Growth per trade | Share of max growth |
| --- | --- | --- | --- |
| 6.25% | ¼ Kelly | 0.0202 | 44% |
| 12.5% | ½ Kelly | 0.0344 | **75%** |
| 25% | Full Kelly | 0.0457 | 100% |
| 37.5% | 1.5× Kelly | 0.0340 | 74% |
| 50% | 2× Kelly | −0.0041 | **negative** |

Two features stand out. **Half Kelly keeps about three-quarters of the growth.** And **overbetting is punished harshly**: twice Kelly turns a winning edge into a losing one.

### Why traders use half or quarter Kelly

**1. Your inputs are estimates, and probably optimistic ones.** Keep $R = 1.5$ and let the true win rate be a little lower than the backtest's 0.55:

| True $W$ | $f^*$ |
| --- | --- |
| 0.55 | 25.0% |
| 0.50 | 16.7% |
| 0.45 | 8.3% |
| 0.40 | 0% (no edge) |

A five-point overestimate of the win rate makes "full Kelly" equal to 1.5× the true Kelly. Ten points makes it 3×, firmly in the zone where growth turns negative. Backtests overstate edges, because of selection and overfitting, more often than they understate them.

**2. Full Kelly is a stomach-churning ride.** In an idealised continuous model, a full-Kelly bettor has about a 50% chance of seeing equity halve at some point. At half Kelly the chance falls to about 12.5%, and at quarter Kelly to under 1%.

**3. Trades are not independent coin flips.** Losses cluster in bad regimes, and Kelly's maths assumes they don't.

In practice, treat Kelly as a **ceiling you stay well below**. If your planned risk per trade is close to $f^*$, you are almost certainly overbetting.

> [!WARNING]
> Kelly is a fraction of equity *at risk*, not a position size. A 25% Kelly fraction with a 5% stop would imply a position of five times your equity. The formula says nothing about whether that leverage is available, sensible or survivable through gaps.

## Practical pitfalls

- **Comparing strategies at 100% sizing across markets.** Equalise risk first, or you are comparing volatilities, not edges.
- **Sizing up after wins and down after losses by feel.** Fixed fractional sizing already scales with equity. Discretionary changes on top of it are untested behaviour.
- **Forgetting that drawdowns scale with size.** Roughly doubling risk per trade roughly doubles drawdowns (a little more, because of compounding), while the edge per trade stays the same.

```lab
{ "template": "code-volatility-breakout", "symbol": "TCS.NS", "source": "yahoo", "interval": "1d",
  "title": "Try it: risk-based sizing on TCS",
  "description": "Find where the code computes position size and write the formula down in your own words. Run it, then halve and double the risk parameter. On the Overview tab, compare max drawdown and CAGR across the three runs, and on the Risk tab compare the Monte Carlo 95th-percentile drawdown. Sizing changes the amplitude of the results, not the underlying edge per trade." }
```

```lab
{ "template": "ema-crossover", "symbol": "SPY", "source": "yahoo", "interval": "1d",
  "title": "Try it: the same signals at 100% and 50% of equity",
  "description": "Run the template with the default sizing (100% of equity), then change sizing to 50% and run again. The trade list is identical, so what changed? Compare max drawdown, net profit and volatility. Then ask yourself which drawdown you could actually sit through without overriding the system." }
```

> [!KEY]
> Sizing turns an edge into an equity curve. Fixed fractional and ATR sizing hold the loss at the stop constant across trades and markets, while percent-of-equity sizing lets risk float with stop distance. Kelly gives the growth-maximising risk fraction, but because inputs are uncertain and overbetting is punished, practitioners stay well below it, often at half Kelly or less.

```quiz
{ "questions": [
  { "q": "Equity is 20,000. You risk 1% per trade, the entry is 250 and the stop is 240. How many units do you buy?",
    "options": ["8", "20", "80", "200"],
    "answer": 1,
    "explain": "Risk amount = 0.01 × 20,000 = 200. Stop distance = 10. Units = 200 / 10 = 20, a notional of 5,000 (25% of equity)." },
  { "q": "A strategy has W = 0.6 and an average win equal to the average loss (R = 1). What is the full Kelly fraction?",
    "options": ["60%", "40%", "20%", "10%"],
    "answer": 2,
    "explain": "f* = W − (1 − W)/R = 0.6 − 0.4/1 = 0.2. Half Kelly would be 10% and quarter Kelly 5%. Given the estimation error in W and R, many practitioners risk far less than either." },
  { "q": "Why does betting twice the Kelly fraction make things worse, not just more volatile?",
    "options": ["Because commissions double", "Because the engine caps size at 100%", "Because Kelly only applies to coin flips", "Because log-growth falls as you move past f*, and near 2× Kelly it reaches roughly zero or becomes negative"],
    "answer": 3,
    "explain": "Long-run growth is maximised at f* and falls on either side. Overbetting raises volatility so much that compounding losses outweigh the larger wins. In the worked example, 2× Kelly produced negative growth despite a real edge." },
  { "q": "Two markets: A has ATR at 1% of price, B has ATR at 5%. With ATR sizing (same risk per trade, same ATR multiple), how do the positions compare?",
    "options": ["Position in A is about 5× the notional of position in B", "They are the same notional", "Position in B is 5× the notional of A", "It depends only on the win rate"],
    "answer": 0,
    "explain": "Units scale with 1/ATR. With the same risk budget, the market that moves five times as much per bar gets one-fifth of the notional, so each carries the same loss at the stop." }
] }
```
