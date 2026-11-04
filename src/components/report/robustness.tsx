"use client";

import { useMemo, useState } from "react";
import { Info, Play, Shuffle } from "lucide-react";
import type { Report } from "@/engine/report";
import { codeParams, defaultRange, rangeValues, visualParams, type TunableParam } from "@/engine/robustness";
import type { BacktestSettings, Bars, StrategyDoc } from "@/engine/types";
import { runSweep, type SweepResult } from "@/lib/client/engine";
import { cn, fmtDate, fmtNum, fmtPct, tone } from "@/lib/format";
import { SweepHeatmap } from "../charts/svg";
import { TimeSeriesChart } from "../charts/tv";
import { Badge, Button, Card, CardHeader, Field, Input, Segmented, Select, Stat } from "../ui";
import { LookaheadCard, SplitCard } from "./report-view";

const MAX_COMBOS = 121;

type Axis = { key: string; from: number; to: number; steps: number };

function axisFor(p: TunableParam): Axis {
  const r = defaultRange(p, p.integer ? 7 : 9);
  return { key: p.key, from: r[0], to: r[r.length - 1], steps: r.length };
}

export function RobustnessPanel({
  report,
  bars,
  settings,
  doc,
  codeParams: codeDefaults,
  onEvent,
}: {
  report: Report;
  bars: Bars;
  settings: BacktestSettings;
  doc: StrategyDoc;
  codeParams?: Record<string, number>;
  onEvent?: (key: string) => void;
}) {
  const tunables = useMemo(
    () => (doc.kind === "visual" && doc.visual ? visualParams(doc.visual) : codeParams(codeDefaults ?? {})),
    [doc, codeDefaults],
  );
  const [axes, setAxes] = useState<Axis[]>(() => tunables.slice(0, Math.min(2, tunables.length)).map(axisFor));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SweepResult | null>(null);
  const [metric, setMetric] = useState<"sharpe" | "cagr" | "maxDrawdown" | "totalReturn">("sharpe");

  const byKey = useMemo(() => new Map(tunables.map((t) => [t.key, t])), [tunables]);
  const values = axes.map((a) => rangeValues(a.from, a.to, a.steps, byKey.get(a.key)?.integer ?? false));
  const combos = values.reduce((n, v) => n * v.length, 1);
  const current = Object.fromEntries(tunables.map((t) => [t.key, t.value]));
  const m = report.metrics;

  const setAxis = (k: number, patch: Partial<Axis>) => setAxes((xs) => xs.map((x, j) => (j === k ? { ...x, ...patch } : x)));
  const changeParam = (k: number, key: string) => {
    const p = byKey.get(key);
    if (p) setAxis(k, axisFor(p));
  };

  const run = async () => {
    setBusy(true);
    setError(null);
    try {
      const r = await runSweep(
        bars,
        settings,
        doc,
        axes.map((a) => a.key),
        values,
      );
      setResult(r);
      onEvent?.("ran_sweep");
      if (r.walkForward) onEvent?.("ran_walkforward");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const labels = (result?.params ?? axes.map((a) => a.key)).map((k) => byKey.get(k)?.label ?? k);
  const wf = result?.walkForward ?? null;

  return (
    <>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Probabilistic Sharpe" value={Number.isFinite(m.psr) ? fmtPct(m.psr * 100, 0) : "—"} sub="P(true Sharpe > 0)" hint="Bailey & López de Prado: accounts for sample length, skew and fat tails" />
        <Stat
          label="Deflated Sharpe"
          value={result ? fmtPct(result.dsr * 100, 0) : "—"}
          sub={result ? `after ${result.trials} trials` : "run a sweep to compute"}
          hint="PSR corrected for the number of variants you tried — the multiple-testing penalty"
        />
        <Stat label="Out-of-sample Sharpe" value={report.split ? fmtNum(report.split.oos.sharpe) : "—"} sub={report.split ? `in-sample ${fmtNum(report.split.is.sharpe)}` : "not enough data"} />
        <Stat
          label="Lookahead test"
          value={report.lookahead ? (report.lookahead.passed ? "Passed" : "Failed") : "—"}
          tone={report.lookahead ? (report.lookahead.passed ? "text-good" : "text-bad") : undefined}
          sub={report.lookahead ? `${report.lookahead.checks.length} cut points` : undefined}
        />
      </div>

      <Card>
        <CardHeader
          title="Parameter sensitivity & walk-forward"
          subtitle="Re-runs the strategy over a grid of parameter values. Robust edges look like broad plateaus, fragile ones like a single bright cell. The same grid feeds an anchored walk-forward test."
        />
        <div className="p-5 pt-4">
          {tunables.length === 0 ? (
            <div className="flex gap-2.5 rounded-xl border border-line bg-surface/50 p-4 text-[13px] text-ink-2">
              <Info className="mt-0.5 size-4 shrink-0 text-info" />
              {doc.kind === "code"
                ? "This strategy declares no numeric params. Add an exported params object (e.g. params = { fast: 20, slow: 50 }) to make it tunable."
                : "This strategy has no tunable numbers. Add indicator conditions or risk rules to sweep them."}
            </div>
          ) : (
            <>
              <div className="grid gap-4 lg:grid-cols-2">
                {axes.map((a, k) => (
                  <div key={k} className="rounded-xl border border-line bg-surface/40 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-ink-3">{k === 0 ? "Rows" : "Columns"}</span>
                      {axes.length > 1 && (
                        <button className="text-[12px] text-ink-3 hover:text-ink" onClick={() => setAxes((xs) => xs.filter((_, j) => j !== k))}>
                          Remove
                        </button>
                      )}
                    </div>
                    <Field label="Parameter" className="mt-2">
                      <Select value={a.key} onChange={(e) => changeParam(k, e.target.value)}>
                        {tunables.map((t) => (
                          <option key={t.key} value={t.key} disabled={axes.some((x, j) => j !== k && x.key === t.key)}>
                            {t.label} (now {t.value})
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <div className="mt-3 grid grid-cols-3 gap-2">
                      <Field label="From">
                        <Input type="number" value={a.from} step="any" onChange={(e) => setAxis(k, { from: Number(e.target.value) })} />
                      </Field>
                      <Field label="To">
                        <Input type="number" value={a.to} step="any" onChange={(e) => setAxis(k, { to: Number(e.target.value) })} />
                      </Field>
                      <Field label="Steps">
                        <Input type="number" min={2} max={15} value={a.steps} onChange={(e) => setAxis(k, { steps: Math.max(2, Math.min(15, Number(e.target.value) || 2)) })} />
                      </Field>
                    </div>
                    <div className="num mt-2 truncate text-[11.5px] text-ink-3">{values[k].join(" · ")}</div>
                  </div>
                ))}
                {axes.length < 2 && tunables.length > 1 && (
                  <button
                    onClick={() => {
                      const next = tunables.find((t) => !axes.some((a) => a.key === t.key));
                      if (next) setAxes((xs) => [...xs, axisFor(next)]);
                    }}
                    className="grid min-h-[140px] place-items-center rounded-xl border border-dashed border-line-strong text-[13px] text-ink-3 hover:border-accent/50 hover:text-ink"
                  >
                    + Add a second parameter
                  </button>
                )}
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <Button onClick={run} loading={busy} disabled={combos > MAX_COMBOS || combos < 2}>
                  <Play className="size-4" /> Run {combos} backtests
                </Button>
                {combos > MAX_COMBOS && <span className="text-[12.5px] text-warn">Limit is {MAX_COMBOS} combinations — reduce the steps.</span>}
                <span className="text-[12px] text-ink-3">Runs locally in your browser. Every result uses the same costs and fill rules.</span>
              </div>
              {error && <p className="mt-3 text-[13px] text-bad">{error}</p>}
            </>
          )}
        </div>
      </Card>

      {result && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Variants tested" value={result.trials} />
            <Stat
              label="Profitable variants"
              value={fmtPct(result.profitableShare, 0)}
              tone={result.profitableShare >= 70 ? "text-good" : result.profitableShare >= 40 ? "text-warn" : "text-bad"}
            />
            <Stat label="Median Sharpe" value={fmtNum(result.medianSharpe)} sub={`yours ${fmtNum(m.sharpe)}`} />
            <Stat label="Best Sharpe" value={fmtNum(result.best.sharpe)} sub={Object.entries(result.best.values).map(([k, v]) => `${byKey.get(k)?.label ?? k} ${v}`).join(", ")} />
          </div>

          <Card>
            <CardHeader
              title="Sensitivity heatmap"
              subtitle="Your current setting is outlined. Hover a cell for the full stats."
              action={
                <Segmented
                  size="sm"
                  value={metric}
                  onChange={setMetric}
                  options={[
                    { value: "sharpe", label: "Sharpe" },
                    { value: "cagr", label: "CAGR" },
                    { value: "totalReturn", label: "Return" },
                    { value: "maxDrawdown", label: "Max DD" },
                  ]}
                />
              }
            />
            <div className="p-5 pt-4">
              <SweepHeatmap params={result.params} labels={labels} axes={result.axes} variants={result.variants} metric={metric} current={current} />
              <SweepVerdict result={result} sharpe={m.sharpe} />
            </div>
          </Card>

          <Card>
            <CardHeader
              title="Anchored walk-forward"
              subtitle="Each fold picks the best parameters using only the data before it, then trades the next unseen slice. The stitched curve is what optimisation would really have earned."
            />
            <div className="p-5 pt-4">
              {wf ? (
                <>
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    <Stat label="Walk-forward CAGR" value={<span className={tone(wf.oosCagr)}>{fmtPct(wf.oosCagr, 1)}</span>} sub={`in-sample avg ${fmtPct(wf.isCagrAvg, 1)}`} />
                    <Stat label="Walk-forward Sharpe" value={fmtNum(wf.oosSharpe)} />
                    <Stat label="Max drawdown" value={<span className="text-bad">{fmtPct(-wf.oosMaxDrawdown, 1)}</span>} />
                    <Stat
                      label="WF efficiency"
                      value={wf.efficiency == null ? "—" : fmtPct(wf.efficiency * 100, 0)}
                      tone={wf.efficiency == null ? undefined : wf.efficiency >= 0.5 ? "text-good" : wf.efficiency >= 0.25 ? "text-warn" : "text-bad"}
                      hint="Out-of-sample CAGR ÷ average in-sample CAGR. Above 50% is healthy."
                    />
                  </div>
                  <TimeSeriesChart className="mt-5 h-[240px]" format={(x) => x.toFixed(1)} series={[{ name: "Walk-forward equity (start = 100)", data: wf.equity, color: "#3987e5" }]} />
                  <div className="-mx-5 mt-5 overflow-x-auto">
                    <table className="num w-full min-w-[640px] text-[12.5px]">
                      <thead className="border-b border-line text-ink-3">
                        <tr>
                          <th className="px-5 py-2 text-left font-medium">Fold</th>
                          <th className="px-3 py-2 text-left font-medium">Trained on</th>
                          <th className="px-3 py-2 text-left font-medium">Traded</th>
                          <th className="px-3 py-2 text-left font-medium">Chosen params</th>
                          <th className="px-3 py-2 text-right font-medium">IS Sharpe</th>
                          <th className="px-5 py-2 text-right font-medium">OOS return</th>
                        </tr>
                      </thead>
                      <tbody>
                        {wf.folds.map((f) => (
                          <tr key={f.fold} className="border-b border-line/60">
                            <td className="px-5 py-2 text-ink-3">{f.fold}</td>
                            <td className="px-3 py-2 text-ink-2">
                              {fmtDate(f.isStart)} → {fmtDate(f.isEnd)}
                            </td>
                            <td className="px-3 py-2 text-ink-2">
                              {fmtDate(f.isEnd)} → {fmtDate(f.oosEnd)}
                            </td>
                            <td className="px-3 py-2 text-ink-2">
                              {Object.entries(f.chosen)
                                .map(([k, v]) => `${byKey.get(k)?.label ?? k} ${v}`)
                                .join(", ")}
                            </td>
                            <td className="px-3 py-2 text-right text-ink">{fmtNum(f.isSharpe)}</td>
                            <td className={cn("px-5 py-2 text-right font-medium", tone(f.oosReturn))}>{fmtPct(f.oosReturn, 1, true)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <p className="text-sm text-ink-3">Not enough bars in the test window for a 5-fold walk-forward (needs about 120).</p>
              )}
            </div>
          </Card>
        </>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <LookaheadCard report={report} />
        {report.split ? (
          <SplitCard report={report} />
        ) : (
          <Card className="grid place-items-center p-8 text-sm text-ink-3">
            <Shuffle className="mb-2 size-5" /> In/out-of-sample split needs a longer test window.
          </Card>
        )}
      </div>
    </>
  );
}

function SweepVerdict({ result, sharpe }: { result: SweepResult; sharpe: number }) {
  const share = result.profitableShare;
  const gap = result.best.sharpe - result.medianSharpe;
  let level: "good" | "warn" | "bad" = "good";
  let text = `${fmtPct(share, 0)} of nearby settings are profitable and the median Sharpe is ${fmtNum(result.medianSharpe)} — the edge looks like a plateau, not a spike.`;
  if (share < 40) {
    level = "bad";
    text = `Only ${fmtPct(share, 0)} of nearby settings are profitable. The result depends heavily on the exact parameters — a classic sign of curve fitting.`;
  } else if (share < 70 || gap > 1) {
    level = "warn";
    text = `Results vary a lot across the grid (best Sharpe ${fmtNum(result.best.sharpe)} vs median ${fmtNum(result.medianSharpe)}). Prefer settings in the middle of a stable region over the single best cell.`;
  }
  if (sharpe > result.medianSharpe + 0.5 && level !== "bad") {
    text += ` Your current setting (Sharpe ${fmtNum(sharpe)}) sits well above the median, so expect some decay out of sample.`;
  }
  const wf = result.walkForward;
  if (wf && (wf.efficiency == null || wf.efficiency < 0.25)) {
    if (level === "good") level = "warn";
    text += ` But the walk-forward test below kept only ${wf.efficiency == null ? "none" : fmtPct(Math.max(0, wf.efficiency) * 100, 0)} of the in-sample return on unseen data — stable parameters alone don't prove the edge persists.`;
  }
  return (
    <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-line bg-surface/50 p-3.5 text-[13px] text-ink-2">
      <Badge tone={level} className="shrink-0">{level === "good" ? "Robust" : level === "warn" ? "Mixed" : "Fragile"}</Badge>
      <span>{text}</span>
    </div>
  );
}
