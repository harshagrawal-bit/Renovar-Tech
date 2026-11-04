"use client";

import { DEFAULT_SETTINGS, type BacktestSettings } from "@/engine/types";
import { Button, Field, Input, Modal, Segmented, Select, Toggle } from "../ui";

const num = (v: string, d: number) => (Number.isFinite(Number(v)) && v !== "" ? Number(v) : d);

export function SettingsModal({ open, onClose, value, onChange, currency }: { open: boolean; onClose: () => void; value: BacktestSettings; onChange: (s: BacktestSettings) => void; currency: string }) {
  const s = value;
  const set = <K extends keyof BacktestSettings>(k: K, v: BacktestSettings[K]) => onChange({ ...s, [k]: v });
  const unit = s.sizing.mode === "percentEquity" ? "% of equity" : s.sizing.mode === "fixedCash" ? `${currency || "cash"} per trade` : "units per trade";
  return (
    <Modal open={open} onClose={onClose} title="Backtest settings" width="max-w-xl">
      <div className="space-y-5">
        <section className="grid gap-3 sm:grid-cols-2">
          <Field label={`Starting capital${currency ? ` (${currency})` : ""}`}>
            <Input type="number" min={100} value={s.initialCapital} onChange={(e) => set("initialCapital", Math.max(100, num(e.target.value, 10000)))} />
          </Field>
          <Field label="Position size" hint={unit}>
            <div className="flex gap-2">
              <Select
                className="w-[150px]"
                value={s.sizing.mode}
                onChange={(e) => {
                  const mode = e.target.value as BacktestSettings["sizing"]["mode"];
                  set("sizing", { mode, value: mode === "percentEquity" ? 100 : mode === "fixedCash" ? Math.round(s.initialCapital / 10) : 1 });
                }}
              >
                <option value="percentEquity">% equity</option>
                <option value="fixedCash">Fixed cash</option>
                <option value="fixedUnits">Fixed units</option>
              </Select>
              <Input type="number" min={0} step="any" value={s.sizing.value} onChange={(e) => set("sizing", { ...s.sizing, value: Math.max(0, num(e.target.value, 100)) })} />
            </div>
          </Field>
        </section>

        <section>
          <div className="mb-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-3">Trading costs</div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Commission %" hint="per side, of trade value">
              <Input type="number" step="0.01" min={0} value={s.commissionPct} onChange={(e) => set("commissionPct", Math.max(0, num(e.target.value, 0)))} />
            </Field>
            <Field label="Fixed fee" hint="per order">
              <Input type="number" step="any" min={0} value={s.commissionFixed} onChange={(e) => set("commissionFixed", Math.max(0, num(e.target.value, 0)))} />
            </Field>
            <Field label="Slippage (bps)" hint="1 bp = 0.01%">
              <Input type="number" step="1" min={0} value={s.slippageBps} onChange={(e) => set("slippageBps", Math.max(0, num(e.target.value, 0)))} />
            </Field>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-2">
          <Field label="Direction">
            <Segmented
              size="sm"
              value={s.direction}
              onChange={(v) => set("direction", v)}
              options={[
                { value: "long", label: "Long" },
                { value: "short", label: "Short" },
                { value: "both", label: "Both" },
              ]}
            />
          </Field>
          <Field label="Fill signals at" hint={s.fillAt === "close" ? "Optimistic: assumes you trade at the exact close that created the signal." : "Realistic: signal at the close, order fills at the next bar's open."}>
            <Segmented
              size="sm"
              value={s.fillAt}
              onChange={(v) => set("fillAt", v)}
              options={[
                { value: "nextOpen", label: "Next open" },
                { value: "close", label: "Same close" },
              ]}
            />
          </Field>
          <Field label="Risk-free rate %" hint="Used for Sharpe, Sortino and alpha">
            <Input type="number" step="0.1" min={0} value={s.riskFreeRate} onChange={(e) => set("riskFreeRate", Math.max(0, num(e.target.value, 0)))} />
          </Field>
          <Field label="Quantity">
            <div className="pt-1.5">
              <Toggle checked={s.fractional} onChange={(v) => set("fractional", v)} label={s.fractional ? "Fractional units allowed" : "Whole units only"} />
            </div>
          </Field>
        </section>

        <div className="flex justify-between border-t border-line pt-4">
          <Button variant="ghost" size="sm" onClick={() => onChange({ ...DEFAULT_SETTINGS, startTime: s.startTime, endTime: s.endTime })}>
            Reset to defaults
          </Button>
          <Button variant="primary" size="sm" onClick={onClose}>
            Done
          </Button>
        </div>
      </div>
    </Modal>
  );
}
