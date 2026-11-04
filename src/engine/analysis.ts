import type { Metrics } from "./metrics.ts";
import type { MonkeyResult, MonteCarloResult } from "./montecarlo.ts";
import type { LookaheadResult, SplitResult } from "./robustness.ts";
import type { BacktestSettings } from "./types.ts";

export interface Insight {
  level: "good" | "warn" | "bad" | "info";
  title: string;
  detail: string;
  /** "<course>/<lesson>" in the Academy. */
  lesson?: string;
}

export interface ScoreComponent {
  key: string;
  label: string;
  score: number; // 0–100
  weight: number;
  note: string;
}

export interface Verdict {
  score: number;
  grade: string;
  headline: string;
  profile: string;
  components: ScoreComponent[];
  insights: Insight[];
}

/** Piecewise-linear interpolation through (x, y) knots. */
function curve(x: number, knots: [number, number][]): number {
  if (!Number.isFinite(x)) return 0;
  if (x <= knots[0][0]) return knots[0][1];
  for (let k = 1; k < knots.length; k++) {
    const [x1, y1] = knots[k];
    const [x0, y0] = knots[k - 1];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return knots[knots.length - 1][1];
}

const fmt = (x: number, d = 2) => (Number.isFinite(x) ? x.toFixed(d) : "—");

export function gradeFor(score: number): string {
  if (score >= 90) return "A+";
  if (score >= 80) return "A";
  if (score >= 70) return "B";
  if (score >= 60) return "C";
  if (score >= 45) return "D";
  return "F";
}

export function buildVerdict(
  m: Metrics,
  settings: BacktestSettings,
  extras: { mc: MonteCarloResult | null; monkey: MonkeyResult | null; split: SplitResult | null; lookahead: LookaheadResult | null },
): Verdict {
  const { mc, monkey, split, lookahead } = extras;
  const insights: Insight[] = [];

  // --- Score components --------------------------------------------------
  const risk = curve(m.sharpe, [
    [0, 0],
    [0.5, 35],
    [1, 65],
    [1.5, 82],
    [2, 92],
    [3, 100],
  ]);
  const dd = curve(m.maxDrawdown, [
    [5, 100],
    [10, 92],
    [20, 72],
    [30, 50],
    [50, 15],
    [70, 0],
  ]);
  const sample = curve(m.trades, [
    [0, 0],
    [10, 30],
    [30, 70],
    [100, 100],
  ]);
  const psr = Number.isFinite(m.psr) ? m.psr * 100 : 0;
  const confidence = 0.5 * sample + 0.5 * psr;

  const robustParts: number[] = [];
  if (split && split.is.sharpe > 0) robustParts.push(curve(split.oos.sharpe / split.is.sharpe, [[0, 0], [0.5, 50], [0.8, 85], [1, 100]]));
  else if (split) robustParts.push(split.oos.sharpe > 0 ? 60 : 10);
  if (monkey) robustParts.push(curve(monkey.percentile, [[50, 0], [75, 50], [90, 85], [97, 100]]));
  if (mc) robustParts.push(curve(mc.finalReturn.p5, [[-30, 0], [0, 60], [20, 100]]));
  const robustness = robustParts.length ? robustParts.reduce((a, b) => a + b, 0) / robustParts.length : 50;

  const edge = m.sharpe - m.bench.sharpe;
  const bench = curve(edge, [[-0.5, 0], [0, 50], [0.3, 80], [0.6, 100]]);

  const components: ScoreComponent[] = [
    { key: "risk", label: "Risk-adjusted return", score: risk, weight: 0.3, note: `Sharpe ${fmt(m.sharpe)}` },
    { key: "drawdown", label: "Drawdown control", score: dd, weight: 0.2, note: `Max drawdown ${fmt(m.maxDrawdown, 1)}%` },
    { key: "confidence", label: "Statistical confidence", score: confidence, weight: 0.2, note: `${m.trades} trades · PSR ${fmt(psr, 0)}%` },
    { key: "robustness", label: "Robustness", score: robustness, weight: 0.2, note: "Out-of-sample, Monte Carlo and random-entry tests" },
    { key: "benchmark", label: "Edge vs buy & hold", score: bench, weight: 0.1, note: `Sharpe ${fmt(m.sharpe)} vs ${fmt(m.bench.sharpe)}` },
  ];
  let score = components.reduce((s, c) => s + c.score * c.weight, 0);
  if (lookahead && !lookahead.passed) score = Math.min(score, 20);
  if (m.netProfit <= 0) score = Math.min(score, 35);
  if (m.trades < 5) score = Math.min(score, 30);
  score = Math.round(score);

  // --- Profile -------------------------------------------------------------
  let profile = "Not enough trades to describe a profile.";
  if (m.trades >= 5) {
    const wr = m.winRate;
    const po = m.payoffRatio ?? 0;
    if (wr < 45 && po > 1.5) profile = "Trend-following profile: you lose more often than you win, but winners are much larger than losers.";
    else if (wr > 60 && po < 1) profile = "Mean-reversion profile: frequent small wins, with occasional larger losses that need watching.";
    else profile = "Balanced profile: win rate and payoff are both moderate, so costs and consistency decide the outcome.";
  }

  // --- Insights ------------------------------------------------------------
  if (lookahead && !lookahead.passed) {
    const bad = lookahead.checks.find((c) => c.mismatch);
    insights.push({
      level: "bad",
      title: "Lookahead bias detected",
      detail: `Decisions changed when future bars were removed${bad?.mismatch ? ` (first at ${new Date(bad.mismatch.time * 1000).toISOString().slice(0, 10)})` : ""}. The strategy is using information it could not have had — every number in this report is unreliable until that is fixed.`,
      lesson: "code-and-ai/debugging-and-lookahead",
    });
  } else if (lookahead) {
    insights.push({
      level: "good",
      title: "Lookahead integrity test passed",
      detail: `Re-running on ${lookahead.checks.length} truncated histories produced identical past decisions.`,
      lesson: "backtesting-pro/backtesting-biases",
    });
  }

  if (m.trades === 0) {
    insights.push({ level: "bad", title: "No trades", detail: "The entry rules never fired in this window. Loosen a condition, check indicator periods, or choose a longer date range.", lesson: "strategy-playbook/anatomy-of-a-strategy" });
  } else if (m.trades < 30) {
    insights.push({
      level: "warn",
      title: `Small sample: ${m.trades} trades`,
      detail: "With fewer than ~30 trades, win rate and profit factor are dominated by luck. Test a longer period or more markets before trusting it.",
      lesson: "backtesting-pro/trade-statistics",
    });
  }

  if (m.profitFactor != null && m.profitFactor < 1 && m.trades > 0) {
    insights.push({ level: "bad", title: "Loses money after costs", detail: `Profit factor ${fmt(m.profitFactor)} — gross losses exceed gross profits.`, lesson: "backtesting-pro/trade-statistics" });
  } else if (m.profitFactor != null && m.profitFactor >= 1.5 && m.trades >= 30) {
    insights.push({ level: "good", title: `Healthy profit factor (${fmt(m.profitFactor)})`, detail: "Gross profits are at least 1.5× gross losses over a meaningful number of trades.", lesson: "backtesting-pro/trade-statistics" });
  }

  if (Number.isFinite(m.psr)) {
    if (m.psr >= 0.95) insights.push({ level: "good", title: `Sharpe is statistically significant (PSR ${fmt(m.psr * 100, 0)}%)`, detail: "Given the length, skew and fat tails of the returns, there is a high probability the true Sharpe is above zero.", lesson: "backtesting-pro/overfitting-and-walk-forward" });
    else if (m.sharpe > 0) insights.push({ level: "warn", title: `Sharpe not yet significant (PSR ${fmt(m.psr * 100, 0)}%)`, detail: "The positive Sharpe could plausibly be noise. Aim for PSR ≥ 95% before relying on it.", lesson: "backtesting-pro/overfitting-and-walk-forward" });
  }

  if (m.maxDrawdown > 35) {
    insights.push({ level: "bad", title: `Deep drawdown: −${fmt(m.maxDrawdown, 1)}%`, detail: `It needs a +${fmt((100 / (100 - m.maxDrawdown) - 1) * 100, 0)}% gain to recover. Consider a stop-loss, smaller position size, or a regime filter.`, lesson: "backtesting-pro/drawdowns-and-recovery" });
  } else if (m.maxDrawdown > 20) {
    insights.push({ level: "warn", title: `Notable drawdown: −${fmt(m.maxDrawdown, 1)}%`, detail: `Longest time underwater: ${fmt(m.maxDrawdownDays, 0)} days. Ask yourself whether you'd keep trading through that.`, lesson: "backtesting-pro/drawdowns-and-recovery" });
  }

  if (m.sharpe > m.bench.sharpe + 0.1 && m.trades >= 5) {
    insights.push({
      level: "good",
      title: "Better risk-adjusted return than buy & hold",
      detail: `Sharpe ${fmt(m.sharpe)} vs ${fmt(m.bench.sharpe)}${m.cagr < m.bench.cagr ? ` — though raw CAGR is lower (${fmt(m.cagr, 1)}% vs ${fmt(m.bench.cagr, 1)}%), with ${fmt(m.bench.maxDrawdown - m.maxDrawdown, 1)} pts less drawdown.` : "."}`,
      lesson: "backtesting-pro/reading-the-report",
    });
  } else if (m.trades >= 5) {
    insights.push({
      level: "warn",
      title: "Doesn't beat buy & hold on a risk-adjusted basis",
      detail: `Sharpe ${fmt(m.sharpe)} vs ${fmt(m.bench.sharpe)} for simply holding. A strategy should earn its complexity.`,
      lesson: "backtesting-pro/reading-the-report",
    });
  }

  const gross = m.grossProfit;
  if (gross > 0 && m.totalCommission / gross > 0.25) {
    insights.push({ level: "warn", title: "Costs eat a big share of profits", detail: `Commissions are ${fmt((m.totalCommission / gross) * 100, 0)}% of gross profit (slippage comes on top). Trade less often or target bigger moves.`, lesson: "market-foundations/orders-fills-and-costs" });
  }

  if (split) {
    const ratio = split.is.sharpe > 0 ? split.oos.sharpe / split.is.sharpe : NaN;
    if (split.is.sharpe > 0 && split.oos.sharpe <= 0) {
      insights.push({ level: "bad", title: "Edge disappears out-of-sample", detail: `Sharpe ${fmt(split.is.sharpe)} in the first ${Math.round(split.fraction * 100)}% of the data, ${fmt(split.oos.sharpe)} afterwards — classic sign of overfitting or a regime change.`, lesson: "backtesting-pro/overfitting-and-walk-forward" });
    } else if (Number.isFinite(ratio) && ratio < 0.5) {
      insights.push({ level: "warn", title: "Performance fades out-of-sample", detail: `Out-of-sample Sharpe is ${fmt(ratio * 100, 0)}% of in-sample (${fmt(split.oos.sharpe)} vs ${fmt(split.is.sharpe)}).`, lesson: "backtesting-pro/overfitting-and-walk-forward" });
    } else if (Number.isFinite(ratio) && ratio >= 0.8) {
      insights.push({ level: "good", title: "Holds up out-of-sample", detail: `Out-of-sample Sharpe ${fmt(split.oos.sharpe)} vs ${fmt(split.is.sharpe)} in-sample.`, lesson: "backtesting-pro/overfitting-and-walk-forward" });
    }
  }

  if (monkey) {
    if (monkey.percentile >= 90) insights.push({ level: "good", title: `Beats ${fmt(monkey.percentile, 0)}% of random-entry strategies`, detail: "With the same number of trades, holding times and costs, random entries rarely did this well — evidence the entries carry information.", lesson: "backtesting-pro/monte-carlo-and-randomness" });
    else insights.push({ level: "warn", title: `Only beats ${fmt(monkey.percentile, 0)}% of random-entry strategies`, detail: "Random entries with the same holding periods often matched it, so the result may come from market drift or exposure rather than skill.", lesson: "backtesting-pro/monte-carlo-and-randomness" });
  }

  if (mc) {
    insights.push({
      level: mc.finalReturn.p5 < 0 ? "warn" : "info",
      title: `Monte Carlo: 95% of reshuffles end above ${fmt(mc.finalReturn.p5, 1)}%`,
      detail: `Resampling the ${mc.trades} trades 1,000 times gives a 95th-percentile drawdown of ${fmt(mc.maxDrawdown.p95, 1)}%, against ${fmt(mc.observed.maxDrawdown, 1)}% for the actual trade order (both measured trade to trade, so they can differ from the bar-by-bar max drawdown). Plan for the worse number.`,
      lesson: "backtesting-pro/monte-carlo-and-randomness",
    });
  }

  if (m.maxConsecLosses >= 6) {
    insights.push({ level: "info", title: `${m.maxConsecLosses} losses in a row happened`, detail: "Streaks like this are normal for many systems but hard to sit through — size positions so you can.", lesson: "risk-and-live-trading/risk-of-ruin-and-psychology" });
  }

  if (settings.fillAt === "close") {
    insights.push({ level: "warn", title: "Optimistic fills", detail: "Orders fill at the same close that generated the signal. In live trading you usually can't — switch to next-bar-open fills for a realistic test.", lesson: "backtesting-pro/how-a-backtest-engine-works" });
  }

  if (m.kelly != null && m.kelly < 0 && m.trades >= 10) {
    insights.push({ level: "bad", title: "Negative expectancy", detail: `Kelly fraction ${fmt(m.kelly, 1)}%: the win rate and payoff don't combine into a positive edge.`, lesson: "risk-and-live-trading/position-sizing" });
  }

  if (m.exposure < 25 && m.trades >= 5) {
    insights.push({ level: "info", title: `In the market only ${fmt(m.exposure, 0)}% of the time`, detail: "Idle capital could run other strategies or markets — consider a portfolio of uncorrelated systems.", lesson: "risk-and-live-trading/portfolio-thinking" });
  }

  const grade = gradeFor(score);
  const headline =
    lookahead && !lookahead.passed
      ? "Results invalid until the lookahead bias is fixed."
      : score >= 80
        ? "Strong, well-supported result. Validate on other markets, then paper trade."
        : score >= 65
          ? "Promising. A few weaknesses to address before trusting it with money."
          : score >= 45
            ? "Mixed evidence. Treat this as a starting point, not an edge."
            : "Weak result. Keep iterating — the report below shows where it breaks.";

  const order = { bad: 0, warn: 1, good: 2, info: 3 } as const;
  insights.sort((a, b) => order[a.level] - order[b.level]);
  return { score, grade, headline, profile, components, insights };
}
