// Core contracts shared by the engine, the sandbox runtime and the UI.
// Engine files only use relative `.ts` imports so they run under `node --test` as-is.

export type Source = "yahoo" | "binance";
export type Interval = "5m" | "15m" | "1h" | "4h" | "1d" | "1w";

/** Column-oriented OHLCV. `t` is the bar open time in unix seconds (UTC). */
export interface Bars {
  t: number[];
  o: number[];
  h: number[];
  l: number[];
  c: number[];
  v: number[];
}

export interface MarketRef {
  symbol: string;
  source: Source;
  interval: Interval;
}

export type PriceField = "open" | "high" | "low" | "close" | "volume" | "hl2" | "hlc3" | "ohlc4";

/**
 * Calendar fields read the bar's own timestamp, so they are known before the bar trades and can never look ahead.
 * Daily/weekly bars are labelled by the exchange-local date; intraday bars use UTC.
 */
export type CalendarField = "dayOfWeek" | "dayOfMonth" | "month" | "tradingDayOfMonth" | "weekdaysLeftInMonth" | "hour";

export type Operand =
  | { kind: "price"; field: PriceField; offset?: number }
  | { kind: "calendar"; field: CalendarField; offset?: number }
  | { kind: "indicator"; id: string; params: Record<string, number>; output?: string; source?: PriceField; offset?: number }
  | { kind: "value"; value: number };

export type Comparator = "crossesAbove" | "crossesBelow" | "above" | "below" | "equals" | "rising" | "falling";

export interface Condition {
  id: string;
  left: Operand;
  op: Comparator;
  right: Operand;
}

export interface RuleGroup {
  logic: "all" | "any";
  conditions: Condition[];
}

export interface StopRule {
  type: "percent" | "atr";
  value: number;
  atrPeriod?: number;
}

export interface TargetRule {
  type: "percent" | "atr" | "rr";
  value: number;
  atrPeriod?: number;
}

export interface RiskRules {
  stopLoss?: StopRule;
  takeProfit?: TargetRule;
  trailingStop?: StopRule;
  maxBarsInTrade?: number;
}

export interface VisualStrategy {
  longEntry: RuleGroup;
  longExit: RuleGroup;
  shortEntry: RuleGroup;
  shortExit: RuleGroup;
  risk: RiskRules;
}

export interface StrategyDoc {
  kind: "visual" | "code";
  visual?: VisualStrategy;
  code?: string;
}

export interface BacktestSettings {
  initialCapital: number;
  sizing: { mode: "percentEquity" | "fixedCash" | "fixedUnits"; value: number };
  commissionPct: number;
  commissionFixed: number;
  slippageBps: number;
  fillAt: "nextOpen" | "close";
  direction: "long" | "short" | "both";
  fractional: boolean;
  riskFreeRate: number;
  startTime?: number;
  endTime?: number;
}

export const DEFAULT_SETTINGS: BacktestSettings = {
  initialCapital: 10000,
  sizing: { mode: "percentEquity", value: 100 },
  commissionPct: 0.1,
  commissionFixed: 0,
  slippageBps: 5,
  fillAt: "nextOpen",
  direction: "long",
  fractional: true,
  riskFreeRate: 4,
};

export type Side = "flat" | "long" | "short";

export interface PositionView {
  side: Side;
  qty: number;
  entryPrice: number;
  entryTime: number;
  barsHeld: number;
  unrealizedPct: number;
}

/** What a strategy asks the engine to do at the close of a bar. */
export interface Signal {
  action: "long" | "short" | "exit";
  /** Fraction of equity (0–1], overrides settings sizing. */
  size?: number;
  /** Absolute stop / target prices. Override the risk rules for this trade. */
  stopLoss?: number;
  takeProfit?: number;
  reason?: string;
}

export interface DecisionContext {
  position: PositionView;
  equity: number;
  cash: number;
}

export type DecideFn = (i: number, ctx: DecisionContext) => Signal | null;

export type ExitReason = "signal" | "stop" | "target" | "trail" | "time" | "end" | "reverse";

export interface Trade {
  id: number;
  side: "long" | "short";
  entryTime: number;
  entryIndex: number;
  entryPrice: number;
  exitTime: number;
  exitIndex: number;
  exitPrice: number;
  qty: number;
  pnl: number;
  /** Return on the position's notional, net of costs. */
  returnPct: number;
  /** P&L as a fraction of account equity at entry — what the account felt. */
  equityReturn: number;
  commission: number;
  barsHeld: number;
  exitReason: ExitReason;
  /** Max adverse / favourable excursion, % of entry price (positive numbers). */
  mae: number;
  mfe: number;
}

export interface EquityPoint {
  t: number;
  equity: number;
  benchmark: number;
  /** -1 short, 0 flat, 1 long — at the close of the bar */
  pos: number;
}

export interface BacktestRun {
  equity: EquityPoint[];
  trades: Trade[];
  startIndex: number;
  endIndex: number;
  /** Signal produced on the last bar that has not been filled yet. */
  pendingSignal: Signal | null;
  openPosition: PositionView | null;
  totalCommission: number;
  warnings: string[];
  logs: string[];
  /** Every signal the strategy emitted, by bar index. Used for replay and the lookahead test. */
  decisions: Array<[number, Signal]>;
  bankrupt: boolean;
}
