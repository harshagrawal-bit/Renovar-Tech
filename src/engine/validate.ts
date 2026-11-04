// Strict sanitiser for visual strategies arriving from outside (API bodies, AI replies,
// community strategies). Returns a clean deep copy containing only known fields, or throws.

import { CALENDAR_FIELDS, INDICATOR_MAP } from "./registry.ts";
import type { CalendarField, Comparator, Condition, Operand, PriceField, RiskRules, RuleGroup, StopRule, TargetRule, VisualStrategy } from "./types.ts";

const FIELDS: PriceField[] = ["open", "high", "low", "close", "volume", "hl2", "hlc3", "ohlc4"];
const OPS: Comparator[] = ["crossesAbove", "crossesBelow", "above", "below", "equals", "rising", "falling"];
const MAX_CONDITIONS = 12;

const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const offsetOf = (x: unknown) => (isNum(x) && x > 0 ? Math.min(500, Math.floor(x)) : 0);

function operand(x: unknown, where: string): Operand {
  const o = (x ?? {}) as Record<string, unknown>;
  if (o.kind === "value") {
    if (!isNum(o.value)) throw new Error(`${where}: number is missing.`);
    return { kind: "value", value: o.value };
  }
  if (o.kind === "price") {
    const field = FIELDS.includes(o.field as PriceField) ? (o.field as PriceField) : "close";
    const off = offsetOf(o.offset);
    return { kind: "price", field, ...(off ? { offset: off } : {}) };
  }
  if (o.kind === "calendar") {
    if (!CALENDAR_FIELDS.some((f) => f.key === o.field)) throw new Error(`${where}: unknown calendar field “${String(o.field)}”.`);
    const off = offsetOf(o.offset);
    return { kind: "calendar", field: o.field as CalendarField, ...(off ? { offset: off } : {}) };
  }
  if (o.kind === "indicator") {
    const spec = typeof o.id === "string" ? INDICATOR_MAP[o.id] : undefined;
    if (!spec) throw new Error(`${where}: unknown indicator “${String(o.id)}”.`);
    const raw = (o.params ?? {}) as Record<string, unknown>;
    const params: Record<string, number> = {};
    for (const p of spec.params) {
      const v = isNum(raw[p.key]) ? (raw[p.key] as number) : p.default;
      params[p.key] = Math.min(p.max, Math.max(p.min, v));
    }
    const output = typeof o.output === "string" && spec.outputs.some((k) => k.key === o.output) ? o.output : undefined;
    const source = spec.usesSource && FIELDS.includes(o.source as PriceField) ? (o.source as PriceField) : undefined;
    const off = offsetOf(o.offset);
    return { kind: "indicator", id: spec.id, params, ...(output ? { output } : {}), ...(source ? { source } : {}), ...(off ? { offset: off } : {}) };
  }
  throw new Error(`${where}: operand must be a price, indicator, calendar field or number.`);
}

function group(x: unknown, name: string): RuleGroup {
  if (x == null) return { logic: "all", conditions: [] };
  const g = x as Record<string, unknown>;
  if (!Array.isArray(g.conditions)) throw new Error(`${name}: conditions must be a list.`);
  if (g.conditions.length > MAX_CONDITIONS) throw new Error(`${name}: at most ${MAX_CONDITIONS} conditions.`);
  const seen = new Set<string>();
  const conditions: Condition[] = g.conditions.map((c: unknown, k: number) => {
    const r = (c ?? {}) as Record<string, unknown>;
    const where = `${name} #${k + 1}`;
    if (!OPS.includes(r.op as Comparator)) throw new Error(`${where}: unknown comparison “${String(r.op)}”.`);
    let id = typeof r.id === "string" && r.id.length <= 40 ? r.id : `c${k}`;
    if (seen.has(id)) id = `${id}_${k}`;
    seen.add(id);
    const op = r.op as Comparator;
    const right = op === "rising" || op === "falling" ? { kind: "value" as const, value: isNum((r.right as { value?: unknown })?.value) ? Math.max(1, Math.floor((r.right as { value: number }).value)) : 1 } : operand(r.right, where);
    return { id, left: operand(r.left, where), op, right };
  });
  return { logic: g.logic === "any" ? "any" : "all", conditions };
}

function stop(x: unknown): StopRule | undefined {
  const s = x as Partial<StopRule> | undefined;
  if (!s || (s.type !== "percent" && s.type !== "atr") || !isNum(s.value) || s.value <= 0) return undefined;
  return { type: s.type, value: Math.min(s.type === "percent" ? 99 : 50, s.value), ...(s.type === "atr" ? { atrPeriod: isNum(s.atrPeriod) ? Math.min(500, Math.max(1, Math.floor(s.atrPeriod))) : 14 } : {}) };
}

function target(x: unknown): TargetRule | undefined {
  const s = x as Partial<TargetRule> | undefined;
  if (!s || (s.type !== "percent" && s.type !== "atr" && s.type !== "rr") || !isNum(s.value) || s.value <= 0) return undefined;
  return { type: s.type, value: Math.min(s.type === "percent" ? 10_000 : 100, s.value), ...(s.type === "atr" ? { atrPeriod: isNum(s.atrPeriod) ? Math.min(500, Math.max(1, Math.floor(s.atrPeriod))) : 14 } : {}) };
}

export function sanitizeVisual(x: unknown): VisualStrategy {
  if (!x || typeof x !== "object") throw new Error("Visual strategy is missing.");
  const v = x as Record<string, unknown>;
  const r = (v.risk ?? {}) as Record<string, unknown>;
  const risk: RiskRules = {};
  const sl = stop(r.stopLoss);
  const tp = target(r.takeProfit);
  const tr = stop(r.trailingStop);
  if (sl) risk.stopLoss = sl;
  if (tp) risk.takeProfit = tp;
  if (tr) risk.trailingStop = tr;
  if (isNum(r.maxBarsInTrade) && r.maxBarsInTrade >= 1) risk.maxBarsInTrade = Math.min(100_000, Math.floor(r.maxBarsInTrade));
  return {
    longEntry: group(v.longEntry, "Long entry"),
    longExit: group(v.longExit, "Long exit"),
    shortEntry: group(v.shortEntry, "Short entry"),
    shortExit: group(v.shortExit, "Short exit"),
    risk,
  };
}
