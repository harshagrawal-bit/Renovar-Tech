import { CALENDAR_FIELDS, describeIndicator } from "@/engine/registry";
import type { Comparator, Operand, RiskRules, RuleGroup, VisualStrategy } from "@/engine/types";

const PRICE: Record<string, string> = { open: "Open", high: "High", low: "Low", close: "Close", volume: "Volume", hl2: "HL2", hlc3: "HLC3", ohlc4: "OHLC4" };
const OP: Record<Comparator, string> = {
  crossesAbove: "crosses above",
  crossesBelow: "crosses below",
  above: "is above",
  below: "is below",
  equals: "is",
  rising: "is rising over",
  falling: "is falling over",
};

export function describeOperand(op: Operand): string {
  if (op.kind === "value") return String(op.value);
  const off = op.offset ? ` (${op.offset} bar${op.offset > 1 ? "s" : ""} ago)` : "";
  if (op.kind === "price") return `${PRICE[op.field] ?? op.field}${off}`;
  if (op.kind === "calendar") return `${CALENDAR_FIELDS.find((f) => f.key === op.field)?.short ?? op.field}${off}`;
  return `${describeIndicator(op.id, op.params, op.output, op.source)}${off}`;
}

export function describeGroup(g: RuleGroup): string[] {
  return g.conditions.map((c) =>
    c.op === "rising" || c.op === "falling"
      ? `${describeOperand(c.left)} ${OP[c.op]} ${c.right.kind === "value" ? c.right.value : 1} bars`
      : `${describeOperand(c.left)} ${OP[c.op]} ${describeOperand(c.right)}`,
  );
}

export function describeRisk(r: RiskRules): string[] {
  const out: string[] = [];
  const stop = (s: { type: string; value: number; atrPeriod?: number }) => (s.type === "atr" ? `${s.value} × ATR(${s.atrPeriod ?? 14})` : `${s.value}%`);
  if (r.stopLoss) out.push(`Stop-loss ${stop(r.stopLoss)}`);
  if (r.takeProfit) out.push(r.takeProfit.type === "rr" ? `Take-profit at ${r.takeProfit.value}R` : `Take-profit ${stop(r.takeProfit)}`);
  if (r.trailingStop) out.push(`Trailing stop ${stop(r.trailingStop)}`);
  if (r.maxBarsInTrade) out.push(`Exit after ${r.maxBarsInTrade} bars`);
  return out;
}

export const RULE_GROUPS: { key: keyof Omit<VisualStrategy, "risk">; label: string }[] = [
  { key: "longEntry", label: "Buy when" },
  { key: "longExit", label: "Sell when" },
  { key: "shortEntry", label: "Short when" },
  { key: "shortExit", label: "Cover when" },
];
