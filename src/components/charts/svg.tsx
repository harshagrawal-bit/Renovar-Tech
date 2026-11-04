"use client";

import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import type { HistogramBin, PeriodReturn } from "@/engine/metrics";
import type { MonteCarloResult } from "@/engine/montecarlo";
import { cn, fmtNum, fmtPct } from "@/lib/format";

const GOOD = "#26c281";
const BAD = "#f0616d";
const S1 = "#3987e5";
const BENCH = "#8a90a0";

/** Measures the container width so SVGs render crisp at any size. */
function useWidth(): [(el: HTMLDivElement | null) => void, number] {
  const [w, setW] = useState(0);
  const obs = useRef<ResizeObserver | null>(null);
  const ref = useCallback((el: HTMLDivElement | null) => {
    obs.current?.disconnect();
    if (!el) return;
    setW(Math.floor(el.getBoundingClientRect().width));
    obs.current = new ResizeObserver(([e]) => setW(Math.floor(e.contentRect.width)));
    obs.current.observe(el);
  }, []);
  return [ref, w];
}

function Tip({ x, y, children, width }: { x: number; y: number; children: ReactNode; width: number }) {
  const left = Math.min(Math.max(8, x + 12), width - 188);
  return (
    <div className="num pointer-events-none absolute z-20 w-44 rounded-lg border border-line-strong bg-surface-2/95 px-3 py-2 text-[12px] leading-relaxed shadow-xl backdrop-blur" style={{ left, top: Math.max(0, y - 10) }}>
      {children}
    </div>
  );
}

function niceTicks(lo: number, hi: number, count = 4): number[] {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / count;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + 1e-9; v += step) out.push(+v.toFixed(10));
  return out;
}

// Return levels for log-scaled axes: −99%, −90%, −50%, 0, +100%, +400%, +900%, …
const LOG_TICKS = [-99, -90, -75, -50, 0, 100, 300, 900, 2400, 9900, 99900];

// ---------------------------------------------------------------------------

export function Histogram({
  bins,
  marker,
  markerLabel,
  height = 220,
  unit = "%",
  colorBySign = true,
  logReturns = false,
  className,
}: {
  bins: HistogramBin[];
  marker?: number;
  markerLabel?: string;
  height?: number;
  unit?: string;
  colorBySign?: boolean;
  /** Bins are % returns spaced on log growth — draw the x-axis on that scale. */
  logReturns?: boolean;
  className?: string;
}) {
  const [ref, w] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 36, r: 8, t: 10, b: 26 };
  const max = Math.max(1, ...bins.map((b) => b.count));
  const tf = (v: number) => (logReturns ? Math.log(Math.max(1e-3, 1 + v / 100)) : v);
  const lo = bins[0]?.from ?? 0;
  const hi = bins[bins.length - 1]?.to ?? 1;
  const iw = Math.max(0, w - pad.l - pad.r);
  const ih = height - pad.t - pad.b;
  const x = (v: number) => pad.l + ((tf(v) - tf(lo)) / (tf(hi) - tf(lo) || 1)) * iw;
  const xTicks = logReturns ? LOG_TICKS.filter((t) => t >= lo && t <= hi) : niceTicks(lo, hi, 5);
  const y = (c: number) => pad.t + ih - (c / max) * ih;
  const total = bins.reduce((s, b) => s + b.count, 0);

  return (
    <div ref={ref} className={cn("relative", className)} style={{ height }}>
      {w > 0 && (
        <svg width={w} height={height} role="img" aria-label="Distribution histogram">
          {niceTicks(0, max, 3).map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke="var(--grid)" />
              <text x={pad.l - 6} y={y(t) + 3.5} textAnchor="end" className="fill-ink-3 text-[10px]">
                {t}
              </text>
            </g>
          ))}
          {bins.map((b, i) => {
            const x0 = x(b.from) + 1;
            const bw = Math.max(1, x(b.to) - x(b.from) - 2);
            const mid = (b.from + b.to) / 2;
            const fill = colorBySign ? (mid >= 0 ? GOOD : BAD) : S1;
            return (
              <g key={i} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                <rect x={x0 - 1} y={pad.t} width={bw + 2} height={ih} fill="transparent" />
                <rect x={x0} y={y(b.count)} width={bw} height={Math.max(0, pad.t + ih - y(b.count))} rx={Math.min(3, bw / 2)} fill={fill} opacity={hover === null || hover === i ? 0.85 : 0.4} />
              </g>
            );
          })}
          {xTicks.map((t) => (
            <text key={t} x={x(t)} y={height - 8} textAnchor="middle" className="fill-ink-3 text-[10px]">
              {logReturns && t > 0 ? "+" : ""}
              {fmtNum(t, Math.abs(hi - lo) < 5 ? 1 : 0)}
              {unit}
            </text>
          ))}
          {marker != null && marker >= lo && marker <= hi && (
            <g>
              <line x1={x(marker)} x2={x(marker)} y1={pad.t} y2={pad.t + ih} stroke="var(--accent)" strokeWidth={2} strokeDasharray="4 3" />
              {markerLabel && (
                <text x={x(marker) + 5} y={pad.t + 10} className="fill-[var(--accent)] text-[10.5px] font-medium">
                  {markerLabel}
                </text>
              )}
            </g>
          )}
        </svg>
      )}
      {hover !== null && bins[hover] && (
        <Tip x={x(bins[hover].to)} y={y(bins[hover].count)} width={w}>
          <div className="text-ink-3">
            {fmtNum(bins[hover].from, 2)}
            {unit} to {fmtNum(bins[hover].to, 2)}
            {unit}
          </div>
          <div className="text-ink">
            {bins[hover].count} ({fmtPct((bins[hover].count / Math.max(1, total)) * 100, 1)})
          </div>
        </Tip>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

export function AnnualBars({ rows, height = 240 }: { rows: PeriodReturn[]; height?: number }) {
  const [ref, w] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 44, r: 8, t: 12, b: 26 };
  const vals = rows.flatMap((r) => [r.ret, r.bench]);
  const lo = Math.min(0, ...vals);
  const hi = Math.max(0, ...vals);
  const iw = Math.max(0, w - pad.l - pad.r);
  const ih = height - pad.t - pad.b;
  const y = (v: number) => pad.t + ((hi - v) / (hi - lo || 1)) * ih;
  const slot = iw / Math.max(1, rows.length);
  const bw = Math.max(2, Math.min(18, slot / 2 - 3));

  return (
    <div ref={ref} className="relative" style={{ height: height + 22 }}>
      <div className="mb-2 flex gap-4 text-[12px] text-ink-2">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: S1 }} /> Strategy
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: BENCH }} /> Buy & hold
        </span>
      </div>
      {w > 0 && (
        <svg width={w} height={height}>
          {niceTicks(lo, hi, 4).map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke={t === 0 ? "rgba(255,255,255,0.25)" : "var(--grid)"} />
              <text x={pad.l - 6} y={y(t) + 3.5} textAnchor="end" className="fill-ink-3 text-[10px]">
                {t}%
              </text>
            </g>
          ))}
          {rows.map((r, i) => {
            const cx = pad.l + slot * i + slot / 2;
            const bar = (v: number, dx: number, color: string) => (
              <rect x={cx + dx} y={Math.min(y(v), y(0))} width={bw} height={Math.max(1, Math.abs(y(v) - y(0)))} rx={Math.min(3, bw / 2)} fill={color} opacity={hover === null || hover === i ? 0.95 : 0.45} />
            );
            return (
              <g key={r.key} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
                <rect x={cx - slot / 2} y={pad.t} width={slot} height={ih} fill="transparent" />
                {bar(r.ret, -bw - 1, S1)}
                {bar(r.bench, 1, BENCH)}
                {(rows.length <= 14 || i % Math.ceil(rows.length / 12) === 0) && (
                  <text x={cx} y={height - 8} textAnchor="middle" className="fill-ink-3 text-[10px]">
                    {r.key}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      )}
      {hover !== null && rows[hover] && (
        <Tip x={pad.l + slot * hover + slot / 2} y={40} width={w}>
          <div className="font-medium text-ink">{rows[hover].key}</div>
          <div className="text-ink-2">
            Strategy <span className={rows[hover].ret >= 0 ? "text-good" : "text-bad"}>{fmtPct(rows[hover].ret, 1, true)}</span>
          </div>
          <div className="text-ink-2">
            Buy & hold <span className={rows[hover].bench >= 0 ? "text-good" : "text-bad"}>{fmtPct(rows[hover].bench, 1, true)}</span>
          </div>
        </Tip>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

export function MonteCarloFan({ mc, height = 280 }: { mc: MonteCarloResult; height?: number }) {
  const [ref, w] = useWidth();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 48, r: 12, t: 12, b: 28 };
  const fan = mc.fan;
  const lo = Math.max(0.1, Math.min(...fan.map((f) => f.p5), 100));
  const hi = Math.max(...fan.map((f) => f.p95), 100);
  // Compounded paths fan out multiplicatively; switch to a log axis once the range spans > 8×.
  const log = hi / lo > 8;
  const tf = (v: number) => (log ? Math.log(Math.max(0.1, v)) : v);
  const iw = Math.max(0, w - pad.l - pad.r);
  const ih = height - pad.t - pad.b;
  const steps = fan[fan.length - 1]?.step || 1;
  const x = (s: number) => pad.l + (s / steps) * iw;
  const y = (v: number) => pad.t + ((tf(hi) - tf(v)) / (tf(hi) - tf(lo) || 1)) * ih;
  const yTicks = log ? LOG_TICKS.map((t) => t + 100).filter((t) => t >= lo && t <= hi) : niceTicks(lo, hi, 4);
  const band = (a: "p5" | "p25", b: "p95" | "p75") =>
    `M${fan.map((f) => `${x(f.step)},${y(f[a])}`).join("L")}L${[...fan].reverse().map((f) => `${x(f.step)},${y(f[b])}`).join("L")}Z`;
  const line = (k: "p50") => `M${fan.map((f) => `${x(f.step)},${y(f[k])}`).join("L")}`;

  return (
    <div ref={ref} className="relative" style={{ height }}>
      {w > 0 && (
        <svg
          width={w}
          height={height}
          onMouseMove={(e) => {
            const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
            const s = ((e.clientX - r.left - pad.l) / iw) * steps;
            let best = 0;
            fan.forEach((f, k) => Math.abs(f.step - s) < Math.abs(fan[best].step - s) && (best = k));
            setHover(best);
          }}
          onMouseLeave={() => setHover(null)}
        >
          {yTicks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke={t === 100 ? "rgba(255,255,255,0.22)" : "var(--grid)"} strokeDasharray={t === 100 ? "3 3" : undefined} />
              <text x={pad.l - 6} y={y(t) + 3.5} textAnchor="end" className="fill-ink-3 text-[10px]">
                {fmtNum(t - 100, 0)}%
              </text>
            </g>
          ))}
          <path d={band("p5", "p95")} fill={S1} opacity={0.14} />
          <path d={band("p25", "p75")} fill={S1} opacity={0.26} />
          <path d={line("p50")} fill="none" stroke={S1} strokeWidth={2} />
          {niceTicks(0, steps, 5).map((t) => (
            <text key={t} x={x(t)} y={height - 9} textAnchor="middle" className="fill-ink-3 text-[10px]">
              {t}
            </text>
          ))}
          <text x={w - pad.r} y={height - 9} textAnchor="end" className="fill-ink-3 text-[10px]">
            trades →
          </text>
          {hover !== null && <line x1={x(fan[hover].step)} x2={x(fan[hover].step)} y1={pad.t} y2={pad.t + ih} stroke="rgba(255,255,255,0.3)" strokeDasharray="3 3" />}
        </svg>
      )}
      {hover !== null && fan[hover] && (
        <Tip x={x(fan[hover].step)} y={30} width={w}>
          <div className="text-ink-3">After {fan[hover].step} trades</div>
          <div className="text-ink-2">95th pct {fmtPct(fan[hover].p95 - 100, 1, true)}</div>
          <div className="text-ink-2">75th pct {fmtPct(fan[hover].p75 - 100, 1, true)}</div>
          <div className="text-ink">Median {fmtPct(fan[hover].p50 - 100, 1, true)}</div>
          <div className="text-ink-2">25th pct {fmtPct(fan[hover].p25 - 100, 1, true)}</div>
          <div className="text-ink-2">5th pct {fmtPct(fan[hover].p5 - 100, 1, true)}</div>
        </Tip>
      )}
      <div className="absolute right-3 top-2 flex gap-3 text-[11px] text-ink-3">
        {log && <span>log scale</span>}
        <span className="flex items-center gap-1">
          <span className="size-2.5 rounded-sm" style={{ background: S1, opacity: 0.3 }} /> 5–95%
        </span>
        <span className="flex items-center gap-1">
          <span className="size-2.5 rounded-sm" style={{ background: S1, opacity: 0.55 }} /> 25–75%
        </span>
        <span className="flex items-center gap-1">
          <span className="h-0.5 w-3 rounded-full" style={{ background: S1 }} /> Median
        </span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------

/** Diverging red ← grey → green, saturating at ±cap. */
export function divergingColor(v: number, cap: number): string {
  if (!Number.isFinite(v)) return "transparent";
  const k = Math.min(1, Math.abs(v) / cap);
  const a = 0.1 + k * 0.62;
  return v >= 0 ? `rgba(38,194,129,${a})` : `rgba(240,97,109,${a})`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function MonthlyHeatmap({ monthly, yearly }: { monthly: PeriodReturn[]; yearly: PeriodReturn[] }) {
  const years = [...new Set(monthly.map((m) => m.year))].sort((a, b) => b - a);
  const cap = Math.max(4, ...monthly.map((m) => Math.abs(m.ret)).sort((a, b) => a - b).slice(0, Math.ceil(monthly.length * 0.9)));
  const byKey = new Map(monthly.map((m) => [`${m.year}-${m.month}`, m]));
  const yr = new Map(yearly.map((y) => [y.year, y]));
  return (
    <div className="overflow-x-auto">
      <table className="num w-full min-w-[760px] border-separate border-spacing-[3px] text-[11.5px]">
        <thead>
          <tr className="text-ink-3">
            <th className="w-14 text-left font-medium">Year</th>
            {MONTHS.map((m) => (
              <th key={m} className="font-medium">
                {m}
              </th>
            ))}
            <th className="font-semibold text-ink-2">Year</th>
            <th className="font-medium">B&H</th>
          </tr>
        </thead>
        <tbody>
          {years.map((y) => (
            <tr key={y}>
              <td className="pr-2 font-medium text-ink-2">{y}</td>
              {MONTHS.map((_, m) => {
                const cell = byKey.get(`${y}-${m}`);
                return (
                  <td key={m} className="h-8 rounded-md text-center text-ink" style={{ background: cell ? divergingColor(cell.ret, cap) : "rgba(255,255,255,0.02)" }} title={cell ? `${MONTHS[m]} ${y}: ${fmtPct(cell.ret, 2, true)} (buy & hold ${fmtPct(cell.bench, 2, true)})` : ""}>
                    {cell ? fmtNum(cell.ret, 1) : ""}
                  </td>
                );
              })}
              <td className="rounded-md text-center font-semibold text-ink" style={{ background: divergingColor(yr.get(y)?.ret ?? NaN, cap * 3) }}>
                {fmtPct(yr.get(y)?.ret, 1)}
              </td>
              <td className={cn("text-center", (yr.get(y)?.bench ?? 0) >= 0 ? "text-good/80" : "text-bad/80")}>{fmtPct(yr.get(y)?.bench, 1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------

export function Sparkline({ values, className, height = 40 }: { values: number[]; className?: string; height?: number }) {
  const [ref, w] = useWidth();
  const path = useMemo(() => {
    if (!values.length || !w) return "";
    const lo = Math.min(...values);
    const hi = Math.max(...values);
    return values.map((v, i) => `${i ? "L" : "M"}${(i / Math.max(1, values.length - 1)) * w},${height - 3 - ((v - lo) / (hi - lo || 1)) * (height - 6)}`).join("");
  }, [values, w, height]);
  const up = (values[values.length - 1] ?? 1) >= (values[0] ?? 1);
  const color = up ? GOOD : BAD;
  return (
    <div ref={ref} className={className} style={{ height }}>
      {w > 0 && path && (
        <svg width={w} height={height} aria-hidden>
          <defs>
            <linearGradient id={`spark-${up}`} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor={color} stopOpacity="0.25" />
              <stop offset="1" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={`${path}L${w},${height}L0,${height}Z`} fill={`url(#spark-${up})`} />
          <path d={path} fill="none" stroke={color} strokeWidth={1.75} strokeLinejoin="round" />
        </svg>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------

export interface SweepCell {
  values: Record<string, number>;
  sharpe: number;
  cagr: number;
  maxDrawdown: number;
  trades: number;
  totalReturn: number;
}

export function SweepHeatmap({
  params,
  labels,
  axes,
  variants,
  metric,
  current,
}: {
  params: string[];
  labels: string[];
  axes: number[][];
  variants: SweepCell[];
  metric: "sharpe" | "cagr" | "maxDrawdown" | "totalReturn";
  current: Record<string, number>;
}) {
  const fmt = (v: number) => (metric === "sharpe" ? fmtNum(v, 2) : fmtPct(v, 1));
  const sign = metric === "maxDrawdown" ? -1 : 1;
  const vals = variants.map((v) => v[metric]).filter(Number.isFinite);
  const cap = Math.max(...vals.map((v) => Math.abs(v)), metric === "sharpe" ? 0.5 : 5);
  const color = (v: number) => (metric === "maxDrawdown" ? divergingColor(-(v / cap) * 2 + 1, 1) : divergingColor(v * sign, cap));
  const find = (a: number, b?: number) => variants.find((v) => v.values[params[0]] === a && (b === undefined || v.values[params[1]] === b));
  const isCurrent = (a: number, b?: number) => current[params[0]] === a && (b === undefined || current[params[1]] === b);

  if (params.length === 1) {
    return (
      <div className="flex flex-wrap gap-1.5">
        {axes[0].map((a) => {
          const v = find(a);
          return (
            <div
              key={a}
              className={cn("num min-w-[72px] flex-1 rounded-lg px-2 py-2.5 text-center", isCurrent(a) && "ring-2 ring-accent")}
              style={{ background: v ? color(v[metric]) : "transparent" }}
              title={v ? `${labels[0]} = ${a}\nSharpe ${fmtNum(v.sharpe)} · CAGR ${fmtPct(v.cagr)} · Max DD ${fmtPct(v.maxDrawdown)} · ${v.trades} trades` : ""}
            >
              <div className="text-[11px] text-ink-2">{a}</div>
              <div className="text-[13px] font-semibold text-ink">{v ? fmt(v[metric]) : "—"}</div>
            </div>
          );
        })}
      </div>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="num border-separate border-spacing-[3px] text-[11.5px]">
        <thead>
          <tr>
            <th className="pr-2 text-right text-[10.5px] font-medium text-ink-3">
              {labels[0]} ↓ / {labels[1]} →
            </th>
            {axes[1].map((b) => (
              <th key={b} className="px-1 font-medium text-ink-2">
                {b}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {axes[0].map((a) => (
            <tr key={a}>
              <td className="pr-2 text-right font-medium text-ink-2">{a}</td>
              {axes[1].map((b) => {
                const v = find(a, b);
                return (
                  <td
                    key={b}
                    className={cn("h-9 min-w-[58px] rounded-md text-center font-medium text-ink", isCurrent(a, b) && "ring-2 ring-accent")}
                    style={{ background: v ? color(v[metric]) : "transparent" }}
                    title={v ? `${labels[0]}=${a}, ${labels[1]}=${b}\nSharpe ${fmtNum(v.sharpe)} · CAGR ${fmtPct(v.cagr)} · Max DD ${fmtPct(v.maxDrawdown)} · ${v.trades} trades` : ""}
                  >
                    {v ? fmt(v[metric]) : "—"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
