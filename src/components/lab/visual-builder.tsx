"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, LogOut, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { CALENDAR_FIELDS, defaultParams, describeIndicator, INDICATOR_MAP, INDICATORS, PRICE_FIELDS } from "@/engine/registry";
import type { CalendarField, Comparator, Condition, Operand, PriceField, RiskRules, RuleGroup, StopRule, TargetRule, VisualStrategy } from "@/engine/types";
import { cn } from "@/lib/format";
import { Input, Segmented, Select } from "../ui";

type GroupKey = "longEntry" | "longExit" | "shortEntry" | "shortExit";

const GROUPS: { key: GroupKey; title: string; hint: string; side: "long" | "short"; icon: ReactNode }[] = [
  { key: "longEntry", title: "Buy (go long) when", hint: "Opens a long position at the next bar's open", side: "long", icon: <ArrowUpRight className="size-4 text-good" /> },
  { key: "longExit", title: "Sell (exit long) when", hint: "Closes the long. Stops & targets below also exit.", side: "long", icon: <LogOut className="size-4 text-ink-2" /> },
  { key: "shortEntry", title: "Sell short when", hint: "Opens a short position at the next bar's open", side: "short", icon: <ArrowDownRight className="size-4 text-bad" /> },
  { key: "shortExit", title: "Buy to cover when", hint: "Closes the short", side: "short", icon: <LogOut className="size-4 text-ink-2" /> },
];

export const COMPARATORS: { value: Comparator; label: string }[] = [
  { value: "crossesAbove", label: "crosses above" },
  { value: "crossesBelow", label: "crosses below" },
  { value: "above", label: "is above" },
  { value: "below", label: "is below" },
  { value: "equals", label: "is" },
  { value: "rising", label: "is rising over" },
  { value: "falling", label: "is falling over" },
];

const CATEGORIES = ["Trend", "Momentum", "Volatility", "Volume", "Price"] as const;

let uid = 0;
const newId = () => `v${Date.now().toString(36)}${(uid++).toString(36)}`;

export function operandLabel(op: Operand): string {
  const off = op.kind !== "value" && op.offset ? ` [${op.offset} ago]` : "";
  if (op.kind === "value") return String(op.value);
  if (op.kind === "price") return (PRICE_FIELDS.find((f) => f.key === op.field)?.label ?? op.field) + off;
  if (op.kind === "calendar") return (CALENDAR_FIELDS.find((f) => f.key === op.field)?.short ?? op.field) + off;
  return describeIndicator(op.id, op.params, op.output, op.source) + off;
}

function suggestedRight(left: Operand): Operand {
  if (left.kind === "calendar") return { kind: "value", value: CALENDAR_FIELDS.find((f) => f.key === left.field)?.min ?? 1 };
  if (left.kind === "indicator") {
    const spec = INDICATOR_MAP[left.id];
    if (spec?.levels?.length) return { kind: "value", value: spec.levels[0] };
    if (spec?.range) return { kind: "value", value: (spec.range[0] + spec.range[1]) / 2 };
    if (spec?.pane === "overlay") return { kind: "price", field: "close" };
  }
  return { kind: "indicator", id: "sma", params: { period: 50 } };
}

// --- Operand popover ---------------------------------------------------------

function OperandChip({ value, onChange, allowValue = true, tone = "neutral" }: { value: Operand; onChange: (o: Operand) => void; allowValue?: boolean; tone?: "neutral" | "value" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "num max-w-[220px] truncate rounded-lg border px-2.5 py-1 text-[12.5px] font-medium transition-colors",
          open ? "border-accent/60 bg-accent/10 text-ink" : "border-line-strong bg-bg-elev text-ink hover:border-white/25",
          tone === "value" && value.kind === "value" && "text-[#c4bbff]",
        )}
      >
        {operandLabel(value)}
      </button>
      {open && (
        <div className="animate-fade-up absolute left-0 top-9 z-40 w-[300px] rounded-xl border border-line-strong bg-surface-2 p-3 shadow-2xl">
          <OperandEditor value={value} onChange={onChange} allowValue={allowValue} />
        </div>
      )}
    </div>
  );
}

function OperandEditor({ value, onChange, allowValue }: { value: Operand; onChange: (o: Operand) => void; allowValue: boolean }) {
  const kind = value.kind;
  const setKind = (k: Operand["kind"]) => {
    if (k === kind) return;
    if (k === "value") onChange({ kind: "value", value: 0 });
    else if (k === "price") onChange({ kind: "price", field: "close" });
    else if (k === "calendar") onChange({ kind: "calendar", field: "month" });
    else onChange({ kind: "indicator", id: "sma", params: defaultParams("sma") });
  };
  const spec = value.kind === "indicator" ? INDICATOR_MAP[value.id] : null;

  return (
    <div className="space-y-3">
      <Segmented
        size="sm"
        className="w-full [&>button]:flex-1 [&>button]:justify-center"
        value={kind}
        onChange={setKind}
        options={[
          { value: "indicator", label: "Indicator" },
          { value: "price", label: "Price" },
          { value: "calendar", label: "Date" },
          ...(allowValue ? [{ value: "value" as const, label: "Number" }] : []),
        ]}
      />
      {value.kind === "value" && <Input type="number" step="any" value={value.value} autoFocus onChange={(e) => onChange({ kind: "value", value: Number(e.target.value) })} />}
      {value.kind === "price" && (
        <Select value={value.field} onChange={(e) => onChange({ ...value, field: e.target.value as PriceField })}>
          {PRICE_FIELDS.map((f) => (
            <option key={f.key} value={f.key}>
              {f.label}
            </option>
          ))}
        </Select>
      )}
      {value.kind === "calendar" && (
        <>
          <Select value={value.field} onChange={(e) => onChange({ ...value, field: e.target.value as CalendarField })}>
            {CALENDAR_FIELDS.map((f) => (
              <option key={f.key} value={f.key}>
                {f.label}
              </option>
            ))}
          </Select>
          <p className="text-[11.5px] leading-snug text-ink-3">
            {CALENDAR_FIELDS.find((f) => f.key === value.field)?.hint} Read from the bar&apos;s date, so it never looks ahead. Compare it with a number using “is”, “is above” or “is below”.
          </p>
        </>
      )}
      {value.kind === "indicator" && spec && (
        <>
          <Select value={value.id} onChange={(e) => onChange({ kind: "indicator", id: e.target.value, params: defaultParams(e.target.value), offset: value.offset })}>
            {CATEGORIES.map((c) => (
              <optgroup key={c} label={c}>
                {INDICATORS.filter((i) => i.category === c).map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name} ({i.short})
                  </option>
                ))}
              </optgroup>
            ))}
          </Select>
          <p className="text-[11.5px] leading-snug text-ink-3">{spec.description}</p>
          {spec.params.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              {spec.params.map((p) => (
                <label key={p.key} className="block">
                  <span className="mb-1 block text-[11px] text-ink-3">{p.label}</span>
                  <Input
                    type="number"
                    className="h-8 text-[13px]"
                    min={p.min}
                    max={p.max}
                    step={p.step}
                    value={value.params[p.key] ?? p.default}
                    onChange={(e) => onChange({ ...value, params: { ...value.params, [p.key]: Number(e.target.value) } })}
                  />
                </label>
              ))}
            </div>
          )}
          {spec.outputs.length > 1 && (
            <label className="block">
              <span className="mb-1 block text-[11px] text-ink-3">Line</span>
              <Select className="h-8 text-[13px]" value={value.output ?? spec.outputs[0].key} onChange={(e) => onChange({ ...value, output: e.target.value })}>
                {spec.outputs.map((o) => (
                  <option key={o.key} value={o.key}>
                    {o.label}
                  </option>
                ))}
              </Select>
            </label>
          )}
          {spec.usesSource && (
            <label className="block">
              <span className="mb-1 block text-[11px] text-ink-3">Source</span>
              <Select className="h-8 text-[13px]" value={value.source ?? "close"} onChange={(e) => onChange({ ...value, source: e.target.value as PriceField })}>
                {PRICE_FIELDS.filter((f) => f.key !== "volume").map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.label}
                  </option>
                ))}
              </Select>
            </label>
          )}
        </>
      )}
      {value.kind !== "value" && (
        <label className="flex items-center justify-between gap-3 border-t border-line pt-3">
          <span className="text-[11.5px] text-ink-3">Bars ago (0 = current bar)</span>
          <Input type="number" min={0} max={500} className="h-8 w-20 text-[13px]" value={value.offset ?? 0} onChange={(e) => onChange({ ...value, offset: Math.max(0, Math.floor(Number(e.target.value) || 0)) })} />
        </label>
      )}
    </div>
  );
}

// --- Conditions & groups ------------------------------------------------------

function ConditionRow({ c, onChange, onRemove }: { c: Condition; onChange: (c: Condition) => void; onRemove: () => void }) {
  const trend = c.op === "rising" || c.op === "falling";
  return (
    <div className="group flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface/40 p-2">
      <OperandChip value={c.left} allowValue={false} onChange={(left) => onChange({ ...c, left })} />
      <select
        value={c.op}
        onChange={(e) => {
          const op = e.target.value as Comparator;
          const toTrend = op === "rising" || op === "falling";
          onChange({ ...c, op, right: toTrend && !trend ? { kind: "value", value: 1 } : !toTrend && trend ? suggestedRight(c.left) : c.right });
        }}
        className="h-7 cursor-pointer rounded-lg border border-transparent bg-transparent px-1.5 text-[12.5px] text-ink-2 outline-none hover:border-line-strong focus:border-accent/50"
      >
        {COMPARATORS.map((o) => (
          <option key={o.value} value={o.value} className="bg-surface-2">
            {o.label}
          </option>
        ))}
      </select>
      {trend ? (
        <span className="flex items-center gap-1.5 text-[12.5px] text-ink-2">
          <Input
            type="number"
            min={1}
            className="h-7 w-14 px-2 text-[12.5px]"
            value={c.right.kind === "value" ? c.right.value : 1}
            onChange={(e) => onChange({ ...c, right: { kind: "value", value: Math.max(1, Math.floor(Number(e.target.value) || 1)) } })}
          />
          bars
        </span>
      ) : (
        <OperandChip value={c.right} tone="value" onChange={(right) => onChange({ ...c, right })} />
      )}
      <button onClick={onRemove} className="ml-auto rounded-md p-1 text-ink-3 opacity-60 hover:bg-bad/10 hover:text-bad group-hover:opacity-100" aria-label="Remove condition">
        <Trash2 className="size-3.5" />
      </button>
    </div>
  );
}

const QUICK: { label: string; make: () => Omit<Condition, "id"> }[] = [
  { label: "Price × MA", make: () => ({ left: { kind: "price", field: "close" }, op: "crossesAbove", right: { kind: "indicator", id: "sma", params: { period: 50 } } }) },
  { label: "MA × MA", make: () => ({ left: { kind: "indicator", id: "ema", params: { period: 20 } }, op: "crossesAbove", right: { kind: "indicator", id: "ema", params: { period: 50 } } }) },
  { label: "RSI level", make: () => ({ left: { kind: "indicator", id: "rsi", params: { period: 14 } }, op: "below", right: { kind: "value", value: 30 } }) },
  {
    label: "MACD signal",
    make: () => ({ left: { kind: "indicator", id: "macd", params: defaultParams("macd"), output: "macd" }, op: "crossesAbove", right: { kind: "indicator", id: "macd", params: defaultParams("macd"), output: "signal" } }),
  },
  { label: "Trend filter", make: () => ({ left: { kind: "price", field: "close" }, op: "above", right: { kind: "indicator", id: "sma", params: { period: 200 } } }) },
  { label: "Month end", make: () => ({ left: { kind: "calendar", field: "weekdaysLeftInMonth" }, op: "equals", right: { kind: "value", value: 0 } }) },
];

function GroupEditor({ meta, group, onChange }: { meta: (typeof GROUPS)[number]; group: RuleGroup; onChange: (g: RuleGroup) => void }) {
  const add = (c: Omit<Condition, "id">) => onChange({ ...group, conditions: [...group.conditions, { ...c, id: newId() }] });
  return (
    <section className="rounded-2xl border border-line bg-surface/30 p-3.5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2">
          {meta.icon}
          <div>
            <h4 className="text-[13.5px] font-semibold text-ink">{meta.title}</h4>
            <p className="text-[11.5px] text-ink-3">{meta.hint}</p>
          </div>
        </div>
        {group.conditions.length > 1 && (
          <Segmented
            size="sm"
            value={group.logic}
            onChange={(logic) => onChange({ ...group, logic })}
            options={[
              { value: "all", label: "ALL" },
              { value: "any", label: "ANY" },
            ]}
          />
        )}
      </div>
      <div className="mt-3 space-y-1.5">
        {group.conditions.map((c, k) => (
          <div key={c.id}>
            {k > 0 && <div className="py-0.5 pl-3 text-[10.5px] font-semibold uppercase tracking-[0.12em] text-ink-3">{group.logic === "all" ? "and" : "or"}</div>}
            <ConditionRow
              c={c}
              onChange={(n) => onChange({ ...group, conditions: group.conditions.map((x) => (x.id === c.id ? n : x)) })}
              onRemove={() => onChange({ ...group, conditions: group.conditions.filter((x) => x.id !== c.id) })}
            />
          </div>
        ))}
        {group.conditions.length === 0 && (
          <p className="rounded-xl border border-dashed border-line px-3 py-2.5 text-[12px] text-ink-3">
            {meta.key.endsWith("Exit") ? "No rule — positions close only via stops, targets or an opposite signal." : "No rule — this side never trades."}
          </p>
        )}
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <button
          onClick={() => add({ left: { kind: "price", field: "close" }, op: "crossesAbove", right: { kind: "indicator", id: "sma", params: { period: 50 } } })}
          className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-medium text-accent hover:bg-accent/10"
        >
          <Plus className="size-3.5" /> Condition
        </button>
        {QUICK.map((q) => (
          <button key={q.label} onClick={() => add(q.make())} className="rounded-lg border border-line px-2 py-0.5 text-[11px] text-ink-3 hover:border-line-strong hover:text-ink-2">
            {q.label}
          </button>
        ))}
      </div>
    </section>
  );
}

// --- Risk rules ----------------------------------------------------------------

function RuleRow({
  label,
  hint,
  value,
  types,
  onChange,
}: {
  label: string;
  hint: string;
  value: StopRule | TargetRule | undefined;
  types: { value: string; label: string; unit: string; def: number }[];
  onChange: (v: StopRule | TargetRule | undefined) => void;
}) {
  const t = types.find((x) => x.value === value?.type);
  return (
    <div className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1.5 py-2">
      <div>
        <div className="text-[13px] font-medium text-ink">{label}</div>
        <div className="text-[11.5px] text-ink-3">{hint}</div>
      </div>
      <div className="flex items-center gap-1.5">
        <Select
          className="h-8 w-[118px] text-[12.5px]"
          value={value?.type ?? "none"}
          onChange={(e) => {
            const nt = types.find((x) => x.value === e.target.value);
            onChange(nt ? ({ type: nt.value, value: nt.def, ...(nt.value === "atr" ? { atrPeriod: 14 } : {}) } as StopRule) : undefined);
          }}
        >
          <option value="none">Off</option>
          {types.map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
        </Select>
        {value && t && (
          <div className="relative">
            <Input
              type="number"
              step="any"
              min={0}
              className="h-8 w-[84px] pr-9 text-[12.5px]"
              value={value.value}
              onChange={(e) => onChange({ ...value, value: Math.max(0, Number(e.target.value)) } as StopRule)}
            />
            <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-ink-3">{t.unit}</span>
          </div>
        )}
      </div>
      {value?.type === "atr" && (
        <label className="col-span-2 flex items-center justify-end gap-2 text-[11.5px] text-ink-3">
          ATR period
          <Input type="number" min={1} className="h-7 w-16 text-[12px]" value={value.atrPeriod ?? 14} onChange={(e) => onChange({ ...value, atrPeriod: Math.max(1, Math.floor(Number(e.target.value) || 14)) })} />
        </label>
      )}
    </div>
  );
}

function RiskEditor({ risk, onChange }: { risk: RiskRules; onChange: (r: RiskRules) => void }) {
  const set = <K extends keyof RiskRules>(k: K, v: RiskRules[K]) => {
    const next = { ...risk };
    if (v === undefined) delete next[k];
    else next[k] = v;
    onChange(next);
  };
  return (
    <section className="rounded-2xl border border-line bg-surface/30 p-3.5">
      <div className="flex items-center gap-2">
        <ShieldCheck className="size-4 text-accent-2" />
        <div>
          <h4 className="text-[13.5px] font-semibold text-ink">Risk management</h4>
          <p className="text-[11.5px] text-ink-3">Checked intrabar against highs and lows; gaps fill at the open.</p>
        </div>
      </div>
      <div className="mt-1 divide-y divide-line">
        <RuleRow
          label="Stop-loss"
          hint="Caps the loss on each trade"
          value={risk.stopLoss}
          types={[
            { value: "percent", label: "% from entry", unit: "%", def: 5 },
            { value: "atr", label: "× ATR", unit: "ATR", def: 2 },
          ]}
          onChange={(v) => set("stopLoss", v as StopRule | undefined)}
        />
        <RuleRow
          label="Take-profit"
          hint="Locks in gains at a target"
          value={risk.takeProfit}
          types={[
            { value: "percent", label: "% from entry", unit: "%", def: 10 },
            { value: "atr", label: "× ATR", unit: "ATR", def: 3 },
            { value: "rr", label: "× risk (R)", unit: "R", def: 2 },
          ]}
          onChange={(v) => set("takeProfit", v as TargetRule | undefined)}
        />
        <RuleRow
          label="Trailing stop"
          hint="Follows the best price since entry"
          value={risk.trailingStop}
          types={[
            { value: "percent", label: "% from peak", unit: "%", def: 8 },
            { value: "atr", label: "× ATR", unit: "ATR", def: 3 },
          ]}
          onChange={(v) => set("trailingStop", v as StopRule | undefined)}
        />
        <div className="flex items-center justify-between gap-3 py-2">
          <div>
            <div className="text-[13px] font-medium text-ink">Time stop</div>
            <div className="text-[11.5px] text-ink-3">Exit after N bars in a trade</div>
          </div>
          <div className="flex items-center gap-1.5">
            <Select className="h-8 w-[118px] text-[12.5px]" value={risk.maxBarsInTrade ? "on" : "off"} onChange={(e) => set("maxBarsInTrade", e.target.value === "on" ? 20 : undefined)}>
              <option value="off">Off</option>
              <option value="on">After N bars</option>
            </Select>
            {risk.maxBarsInTrade != null && (
              <Input
                type="number"
                min={1}
                className="h-8 w-[84px] text-[12.5px]"
                value={risk.maxBarsInTrade}
                onChange={(e) => set("maxBarsInTrade", Math.max(1, Math.floor(Number(e.target.value) || 1)))}
              />
            )}
          </div>
        </div>
      </div>
    </section>
  );
}

// --- Builder ---------------------------------------------------------------------

export function VisualBuilder({ value, onChange, direction }: { value: VisualStrategy; onChange: (v: VisualStrategy) => void; direction: "long" | "short" | "both" }) {
  const shown = GROUPS.filter((g) => direction === "both" || g.side === direction);
  return (
    <div className="space-y-3">
      {shown.map((g) => (
        <GroupEditor key={g.key} meta={g} group={value[g.key]} onChange={(grp) => onChange({ ...value, [g.key]: grp })} />
      ))}
      <RiskEditor risk={value.risk} onChange={(risk) => onChange({ ...value, risk })} />
    </div>
  );
}
