---
title: Long, short and leverage
summary: The P&L math of long and short positions, how leverage and margin magnify both gains and losses, and why the Strategy Lab sizes at 100% of equity without leverage.
minutes: 10
---

## Going long

Going **long** means buying something and profiting if its price rises. If you buy $q$ units at an entry price $P_{\text{in}}$ and sell at $P_{\text{out}}$:

$$
\text{P\&L}_{\text{long}} = q\,(P_{\text{out}} - P_{\text{in}}), \qquad r_{\text{long}} = \frac{P_{\text{out}}}{P_{\text{in}}} - 1
$$

The shape of the risk is simple. The most you can lose is everything you paid, if the price goes to zero. The upside has no fixed limit.

## Going short

Going **short** means selling something you don't own, usually by borrowing it, and buying it back later. You profit if the price *falls*.

$$
\text{P\&L}_{\text{short}} = q\,(P_{\text{in}} - P_{\text{out}}), \qquad r_{\text{short}} = 1 - \frac{P_{\text{out}}}{P_{\text{in}}}
$$

Here $P_{\text{in}}$ is the price you sold at and $P_{\text{out}}$ the price you bought back at.

**Worked example.** You short 50 shares at 200, a notional value of 10,000.

| Buy back (cover) at | P&L | Return on the 10,000 notional |
| --- | --- | --- |
| 180 | $50 \times (200 - 180) = +1{,}000$ | +10% |
| 240 | $50 \times (200 - 240) = -2{,}000$ | −20% |
| 400 (price doubles) | $50 \times (200 - 400) = -10{,}000$ | −100% |
| 0 (company collapses) | $50 \times (200 - 0) = +10{,}000$ | +100%, the maximum possible |

The risk profile is the mirror image of a long. **A short's best case is +100%, and its worst case has no limit**, because a price can keep rising. Shorts also tend to get *bigger* as they go wrong: as the price rises, the position's value grows, so the same percentage move hurts more.

### The frictions of shorting

Real short selling comes with costs and rules that a long position doesn't have:

- **Borrow fees.** You pay to borrow the shares, and hard-to-borrow stocks can be expensive.
- **Dividends.** If the stock pays a dividend while you're short, you owe it to the lender.
- **Recall risk.** The lender can ask for the shares back at an awkward time.
- **Market rules.** In Indian cash equities, a short sale generally has to be squared off the same day, so multi-day short views are usually expressed with futures or options. In crypto, shorting usually means margin or perpetual futures, which charge interest or funding.

The Strategy Lab's cost model covers commission and slippage only. It doesn't charge borrow fees, dividends owed on shorts, or funding. Treat short-side backtest results as slightly optimistic for that reason.

In the Lab, the `direction` setting decides what's allowed: `long`, `short` or `both`. With `both`, an opposite entry signal **reverses** the position: a short signal while long closes the long and opens a short.

## Leverage and margin

**Leverage** is exposure larger than your equity. If you have 10,000 and hold a 30,000 position, you are 3× leveraged:

$$
L = \frac{\text{position notional}}{\text{equity}}
$$

The 10,000 you put up is the **margin**, your collateral; the rest is effectively borrowed. Since every price move hits the full 30,000 but gains and losses land on your 10,000:

$$
r_{\text{equity}} \approx L \times r_{\text{price}}
$$

**Worked example (3× long, equity 10,000, position 30,000):**

| Price move | Position P&L | Change in your equity |
| --- | --- | --- |
| +10% | +3,000 | +30% |
| −10% | −3,000 | −30% |
| −33.3% | −10,000 | −100%: wiped out |

A price move of $1/L$ against you erases your equity entirely:

| Leverage | Adverse move that wipes you out |
| --- | --- |
| 1× | 100% |
| 2× | 50% |
| 5× | 20% |
| 10× | 10% |
| 100× | 1% |

In practice you're closed out sooner. Brokers require a **maintenance margin**: if your equity falls below a set fraction of the position, you get a margin call or forced liquidation. Suppose the requirement is 25%. For the 3× position, after a price drop of $d$ your equity is $10{,}000 - 30{,}000\,d$ and the position is worth $30{,}000\,(1 - d)$. Setting equity equal to 25% of the position:

$$
10{,}000 - 30{,}000\,d = 0.25 \times 30{,}000\,(1 - d) \;\Rightarrow\; d = \frac{2{,}500}{22{,}500} \approx 11.1\%
$$

An 11% dip, which is ordinary for many stocks and mild for crypto, is enough to force you out at the worst moment, locking in a 33% loss of equity.

### Leverage and volatility drag

Losses hurt more than equal gains help. After a drawdown $D$, you need a gain of $\frac{1}{1-D} - 1$ to recover: +42.9% after a 30% loss, +100% after a 50% loss. Leverage pushes you deeper into that zone.

The effect is clearest with leverage that is reset every day, as in leveraged ETFs. If price goes +10% and then −10%, an unleveraged position ends at $1.1 \times 0.9 = 0.99$, down 1%. A 3× daily-reset position ends at $1.3 \times 0.7 = 0.91$, down 9%. In general:

$$
(1 + L r)(1 - L r) = 1 - L^2 r^2
$$

The damage grows with the *square* of leverage. Choppy markets hurt leveraged positions even when price goes nowhere.

> [!WARNING]
> Leverage does not create an edge. It scales the edge you have, *and* your drawdowns, *and* your exposure to gaps and forced liquidation. A strategy with no edge loses money faster with leverage, not slower.

## Why the Strategy Lab defaults to 100% of equity

By default each trade is sized at **100% of current equity, with no leverage**: a 10,000 account takes a 10,000 position. There are good reasons for this.

1. **Fair comparison.** The benchmark is unleveraged buy & hold of the same instrument. Sizing the same way means the report compares edge with edge, not edge with borrowed money.
2. **Edge before sizing.** Whether a rule has an edge and how much to bet on it are separate questions. Answer the first one cleanly, then decide the second. If you could borrow at the risk-free rate, leverage would leave a strategy's Sharpe ratio unchanged. It only changes the size of the swings.
3. **Honest modelling.** The engine does not simulate margin loans, interest, margin calls or liquidations. A leveraged backtest would therefore skip exactly the events that ruin leveraged traders.

You can still size *down*, for example 50% of equity, a fixed cash amount or fixed units. That's often sensible when you want to see how a strategy behaves with less of your capital at risk.

> [!KEY]
> Long P&L is $q(P_{\text{out}} - P_{\text{in}})$ and short P&L is $q(P_{\text{in}} - P_{\text{out}})$. Longs can lose at most 100%; shorts can gain at most 100% and lose without limit. Leverage multiplies returns, drawdowns and gap risk alike, so the Lab tests strategies unleveraged and leaves sizing as a separate, later decision.

```lab
{
  "template": "supertrend-trend",
  "symbol": "BTCUSDT",
  "source": "binance",
  "interval": "1d",
  "title": "Try it: long-only versus long and short",
  "description": "This template goes long or short on Supertrend direction flips. Run it with direction set to both and note net profit and max drawdown on the Overview tab. Then set direction to long only and re-run. In the Trades tab, check whether the short trades added to the result or mostly paid costs. Remember that borrow and funding costs for crypto shorts are not modelled, so the short side is slightly flattered."
}
```

```quiz
{
  "questions": [
    {
      "q": "You short 100 units at 50 and buy them back at 56. What is your P&L, and your return on the 5,000 notional (ignoring costs)?",
      "options": [
        "+600, +12%",
        "−600, −10.7%",
        "+600, +10.7%",
        "−600, −12%"
      ],
      "answer": 3,
      "explain": "Short P&L is q × (entry − exit) = 100 × (50 − 56) = −600. As a fraction of the 5,000 you sold, that's −12%. The −10.7% option wrongly divides by the exit price."
    },
    {
      "q": "With 4× leverage, the price of your long position falls 15%. Roughly what happens to your equity (ignoring costs and margin calls)?",
      "options": [
        "It falls about 60%",
        "It falls about 15%",
        "It falls about 19%",
        "It falls about 3.75%"
      ],
      "answer": 0,
      "explain": "Equity return is about L × price return = 4 × (−15%) = −60%. A further 10% fall would wipe out the account, since the wipe-out move at 4× is 1/4 = 25%."
    },
    {
      "q": "What is the best reason the Strategy Lab sizes positions at 100% of equity without leverage by default?",
      "options": [
        "Leverage is illegal in most markets",
        "Unleveraged strategies always have a higher Sharpe ratio",
        "It isolates whether the rules have an edge, compares fairly with unleveraged buy & hold, and avoids modelling margin calls the engine doesn't simulate",
        "Brokers don't allow positions larger than your cash"
      ],
      "answer": 2,
      "explain": "Leverage scales returns and risk but doesn't change whether the rules have an edge. Keeping it out of the backtest gives an apples-to-apples comparison with the benchmark and avoids ignoring liquidation risk the engine can't model."
    },
    {
      "q": "Which statement about the risk of long and short positions is correct?",
      "options": [
        "Both can lose at most 100% of the position's initial value",
        "A long can lose at most 100%; a short's loss has no upper limit because price can keep rising",
        "A short can lose at most 100%; a long's loss has no upper limit",
        "Both have unlimited losses"
      ],
      "answer": 1,
      "explain": "A price can fall only to zero, capping a long's loss at 100%. A price can rise without limit, so a short's loss is unbounded, while its best case is +100% if the price falls to zero."
    }
  ]
}
```
