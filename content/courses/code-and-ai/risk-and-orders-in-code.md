---
title: Risk and orders in code
summary: Place stops and targets with buy and sell, size every trade so a stop-out costs a fixed slice of equity, reverse positions, and add time-based and trailing exits.
minutes: 14
---

Entries get the attention, but risk rules decide whether a strategy survives. In code you control risk precisely: where the stop goes, how big each position is, when to give up on a trade that isn't working, and when to flip from long to short.

This lesson covers the order functions, ATR-based stops, a derivation of risk-per-trade sizing (a formula that is often stated wrong), reversals, and time and trailing exits.

## The order functions

| Call | What it does |
| --- | --- |
| `buy(opts?)` | Go long. If you're short, this reverses the position |
| `sell(opts?)` | Go short. If you're long, this reverses the position. Needs direction `short` or `both` in the settings |
| `exit()` | Close whatever position is open |

`buy` and `sell` accept `{ size, stopLoss, takeProfit }`:

- **`size`** is a number from 0 to 1, the **fraction of equity** to commit. If you leave it out, the Lab's sizing setting decides (100% of equity by default).
- **`stopLoss`** and **`takeProfit`** are **absolute prices**, not percentages or distances. For a long, the stop is below the price and the target above it. For a short, it's the other way round.

Timing follows the engine's rules. An order placed in `onBar` at the close fills at the **next bar's open**. From then on, the stop and target are checked **intrabar** against each bar's high and low. If the bar opens beyond the stop, the fill is the open. If one bar touches both the stop and the target, the stop is assumed first. Stops pay slippage, and take-profits fill at your price with none. Exits from `exit()`, like entries, happen at the next open.

## ATR-based stops

A fixed 5% stop means very different things on a sleepy index and on a volatile crypto pair. An **ATR stop** scales with how much the instrument actually moves:

$$
\text{stop}_{\text{long}} = C - k \cdot \text{ATR}, \qquad \text{stop}_{\text{short}} = C + k \cdot \text{ATR}
$$

Here $C$ is the signal bar's close and $k$ is usually between 1.5 and 3. A take-profit at a multiple $m$ of the stop distance (an "R-multiple" target) is then $C + m\,k\cdot\text{ATR}$ for a long.

Before costs, the break-even win rate for a target $m$ times the stop distance is $1/(1+m)$:

| Target ($m$ × stop distance) | Break-even win rate (before costs) |
| --- | --- |
| 1 | 50.0% |
| 1.5 | 40.0% |
| 2 | 33.3% |
| 3 | 25.0% |

## Risk-per-trade sizing: deriving it properly

The goal is that **if the stop is hit, you lose a fixed fraction $r$ of equity** (for example $r = 1\%$), however far away the stop is. Let $E$ be equity, $P$ the entry price, and $d$ the stop distance in price units ($d = k\cdot\text{ATR}$).

1. The loss at the stop is units × distance, and you want it to equal $r\,E$:

$$
\text{units} \times d = r\,E \quad\Longrightarrow\quad \text{units} = \frac{r\,E}{d}
$$

2. The notional value of that position is units × price:

$$
\text{notional} = \frac{r\,E\,P}{d}
$$

3. `size` is a fraction of equity, so divide by $E$:

$$
\text{size} = \frac{\text{notional}}{E} = \frac{r\,P}{d} = \frac{r}{d / P}
$$

In words: **size = risk fraction ÷ stop distance as a fraction of price.** Equity cancels out, because `size` is already relative to equity.

**Worked example.** Equity 10,000, risk $r = 1\%$, price $P = 200$, ATR 4, $k = 2$.

- Stop distance $d = 2 \times 4 = 8$, so the stop is at $192$. As a fraction of price, $8 / 200 = 4\%$.
- $\text{size} = 1\% / 4\% = 0.25$, so commit 25% of equity: a notional of 2,500, or 12.5 units.
- Check: $12.5 \times 8 = 100$, which is exactly 1% of 10,000.

Costs add a little on top. Commission of 0.1% on the 2,500 entry and the 2,400 exit (12.5 × 192), plus 5 bps slippage on each fill, comes to about 7.35. A stop-out costs roughly 107, not 100.

Two practical consequences:

- **The cap at 1.** If the stop is very tight, say 0.5% away with $r = 1\%$, the formula asks for size 2, which is 200% of equity. `size` can't exceed 1, so you hold 100% and actually risk only 0.5%. Cap it explicitly with `Math.min(1, …)` so your code says what really happens.
- **Risk is approximate.** You compute the stop from the signal bar's close, but the fill happens at the next open. If the market opens 1.5% higher at 203, the 192 stop is now 11 away, and a stop-out loses about 1.35% instead of 1%. A large gap can even put the fill close to, or past, the stop you computed. Gaps through the stop itself make losses bigger again.

> [!NOTE]
> Risk-based sizing gives volatile markets smaller positions and quiet markets bigger ones, so each trade has a roughly similar impact on equity. The [position sizing lesson](/learn/risk-and-live-trading/position-sizing) covers how to choose $r$ itself.

## Reading position state

`position` tells you where you stand at each close:

| Field | Meaning |
| --- | --- |
| `side` | `"flat"`, `"long"` or `"short"` |
| `qty` | units held |
| `entryPrice` | the fill price of the entry |
| `entryTime` | when the position was opened |
| `barsHeld` | how many bars the position has been open |
| `unrealizedPct` | the open trade's unrealised return. Log it once to confirm its scale before using it in a rule |

## A complete risk-managed strategy

This is a long-only trend strategy with an ATR stop, a 2R target, 1% risk sizing, a signal exit and a time stop:

```js
// EMA trend entries with ATR stop, 2R target, 1% risk per trade and a time stop.
const params = { fast: 20, slow: 100, atrLen: 14, stopAtr: 2, rr: 2, riskPct: 1, maxBars: 40 };

function init({ data, ta, params }) {
  return {
    fast: ta.ema(data.close, params.fast),
    slow: ta.ema(data.close, params.slow),
    atr: ta.atr(data, params.atrLen),
  };
}

// Fraction of equity so that a stop-out loses about riskPct % of equity.
function riskSize(price, stopDistance, riskPct) {
  const stopFrac = stopDistance / price;           // stop distance as a fraction of price
  return Math.min(1, (riskPct / 100) / stopFrac);  // capped at 100% of equity (no leverage)
}

function onBar({ bar, ind, params, position, buy, exit, crossover, crossunder, last, log }) {
  const atr = last(ind.atr);
  if (Number.isNaN(atr) || Number.isNaN(last(ind.slow))) return; // warm-up

  if (position.side === "flat") {
    if (crossover(ind.fast, ind.slow)) {
      const dist = params.stopAtr * atr;
      const size = riskSize(bar.close, dist, params.riskPct);
      buy({ size, stopLoss: bar.close - dist, takeProfit: bar.close + params.rr * dist });
      log("entry signal", bar.close.toFixed(2), "stop", (bar.close - dist).toFixed(2), "size", size.toFixed(3));
    }
    return;
  }

  // In a trade: the engine handles the stop and target intrabar.
  // We add a signal exit and a time stop, both filled at the next open.
  if (crossunder(ind.fast, ind.slow) || position.barsHeld >= params.maxBars) exit();
}
```

### Time-based exits

`position.barsHeld >= params.maxBars` closes trades that go nowhere. A time stop frees capital from dead trades and limits exposure to events you didn't plan for. Check the Trades tab's exit-reason breakdown afterwards: if most exits are time exits, the entry signal may not be doing much.

### A trailing exit without state

The API places stops when you open a trade. To trail, you can **exit on a close** below a level that ratchets up as price rises. The "chandelier" exit (highest high of the last 22 bars minus 3 ATR) needs no stored state, because it's an ordinary causal series:

```js
// in init, add:   hh: ta.highest(data.high, 22),
// in onBar, while long:
const chandelier = last(ind.hh) - 3 * last(ind.atr);
if (bar.close < chandelier) exit();
```

This exit is evaluated at the close and fills at the next open, so it behaves differently from the visual builder's trailing stop, which is checked intrabar.

## Reversals: long and short

With direction set to `both`, `buy()` while short and `sell()` while long close the current position and open the opposite one in a single step. This always-in-the-market Supertrend system flips on every direction change:

```js
// Always-in Supertrend reversal. Set direction to "both" in the settings.
const params = { len: 10, mult: 3 };

function init({ data, ta, params }) {
  return { st: ta.supertrend(data, params.len, params.mult) };
}

function onBar({ ind, position, buy, sell, crossover, crossunder }) {
  // direction is 1 in an uptrend and -1 in a downtrend; crossing 0 means it flipped
  if (crossover(ind.st.direction, 0) && position.side !== "long") buy();
  if (crossunder(ind.st.direction, 0) && position.side !== "short") sell();
}
```

For a short, the stop goes **above** the price and the target **below** it: `sell({ stopLoss: bar.close + dist, takeProfit: bar.close - params.rr * dist })`. Putting a short's stop below the price is one of the most common sign errors.

> [!WARNING]
> In long-only mode, `sell()` can't open a short, so don't rely on it to close a long. Use `exit()`. Write exits explicitly and your strategy will behave the same whatever the direction setting.

> [!KEY]
> Stops and targets are absolute prices passed to `buy` and `sell`, active from the fill at the next open. Risk-based size is risk fraction ÷ (stop distance ÷ price), capped at 1. Because of gaps, costs and the next-open fill, real risk per trade is approximate. Combine engine stops with your own signal, time and trailing exits, and guard every order with a position check.

```lab
{ "template": "code-volatility-breakout", "symbol": "BTCUSDT", "source": "binance", "interval": "4h",
  "title": "Try it: risk-based sizing on Bitcoin",
  "description": "This code template trades range-expansion breakouts and sizes each position by risk. Find the line that computes size and check that it follows size = risk ÷ (stop distance ÷ price), capped at 1. Run it and look at the Trades tab: are losses on stop exits roughly similar in size? Then change the risk parameter and confirm the drawdown scales with it." }
```

```quiz
{ "questions": [
  { "q": "You want to risk 0.5% of equity per trade. The stop is 2.5% below the entry price. What size should you pass to buy()?", "options": ["0.0125", "0.5", "0.2", "1.25"], "answer": 2, "explain": "size = risk fraction ÷ stop distance as a fraction of price = 0.005 ÷ 0.025 = 0.2, so 20% of equity. If the stop is hit, 20% × 2.5% = 0.5% of equity is lost, before costs and gaps." },
  { "q": "Your strategy is short at 50 and you want an ATR stop with ATR = 1.5 and k = 2. Which call is correct?", "options": ["sell({ stopLoss: 47 })", "sell({ stopLoss: 3 })", "sell({ takeProfit: 53 })", "sell({ stopLoss: 53 })"], "answer": 3, "explain": "Stops are absolute prices. For a short, the stop sits above the price: 50 + 2 × 1.5 = 53. A stop at 47 would be on the wrong side, and 3 is a distance, not a price." },
  { "q": "Risk is 1% and the stop is only 0.4% away. The formula gives size = 2.5. What actually happens with Math.min(1, …)?", "options": ["You hold 100% of equity, so the real risk at the stop is about 0.4% of equity", "You get 2.5× leverage", "The trade is skipped", "The stop is moved to 1% away"], "answer": 0, "explain": "size is a fraction of equity from 0 to 1, so it caps at 1. At 100% of equity, a 0.4% stop loses about 0.4% of equity. That's less risk than intended, not more." },
  { "q": "Why can a stop-out lose more than the risk you sized for, even with correct sizing code?", "options": ["Because size is measured in units", "Because the entry fills at the next open, which can differ from the close used to compute the stop, and because gaps, slippage and commission add to the loss", "Because barsHeld resets", "Because take-profits have slippage"], "answer": 1, "explain": "The stop distance is computed from the signal close, but you enter at the next open. Gaps through the stop fill at the open, and costs apply on both sides. Risk sizing controls risk only approximately." }
] }
```
