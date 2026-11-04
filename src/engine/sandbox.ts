// Untrusted-code runtime. Built by scripts/build-engine.mjs → public/engine/sandbox.js and started
// as a blob Worker inside an opaque-origin, CSP-locked iframe (see src/lib/engine-client.ts).
// Each job gets a fresh worker, so strategies cannot carry state between runs. Only decision
// streams leave this realm; the trusted worker replays them to compute every reported number.

import { runBacktest } from "./backtest.ts";
import { compileCode } from "./strategy.ts";
import type { BacktestSettings, Bars, RiskRules, Signal } from "./types.ts";

export interface SandboxJob {
  code: string;
  bars: Bars;
  settings: BacktestSettings;
  risk: RiskRules;
  /** Parameter overrides to run, in order. `{}` = the code's own defaults. */
  variants: Record<string, number>[];
  /** Return init() series for charting (base run only). */
  wantPlots?: boolean;
}

export interface SandboxRun {
  values: Record<string, number>;
  decisions: Array<[number, Signal]>;
  logs: string[];
  warnings: string[];
}

export interface SandboxResult {
  params: Record<string, number>;
  runs: SandboxRun[];
  plots?: Record<string, number[]>;
}

const post = self.postMessage.bind(self);

self.onmessage = (e: MessageEvent<{ id: number; job: SandboxJob }>) => {
  const { id, job } = e.data;
  try {
    let params: Record<string, number> = {};
    let plots: Record<string, number[]> | undefined;
    const runs = job.variants.map((values, k) => {
      const compiled = compileCode(job.bars, job.code, values);
      if (k === 0) {
        params = compiled.params;
        if (job.wantPlots) {
          plots = {};
          for (const [name, s] of Object.entries(compiled.plots).slice(0, 8)) plots[name] = Array.from(s);
        }
      }
      const run = runBacktest({ bars: job.bars, settings: job.settings, decide: compiled.decide, risk: job.risk });
      return { values, decisions: run.decisions, logs: compiled.logs, warnings: run.warnings };
    });
    post({ id, ok: true, result: { params, runs, plots } satisfies SandboxResult });
  } catch (err) {
    post({ id, ok: false, error: (err as Error).message || String(err) });
  }
};
