// Browser-side engine client.
//  • Trusted worker (/engine/worker.js): our own code; computes every metric shown in the UI.
//  • Code sandbox: user/community JavaScript runs in a fresh blob Worker per job, inside a
//    sandboxed (opaque-origin) iframe whose CSP blocks all network access. It only returns
//    decision streams, which the trusted worker replays.

import type { Report } from "@/engine/report";
import { lookaheadCutoffs, sliceBars, type SweepSummary, type WalkForwardResult } from "@/engine/robustness";
import { windowIndices } from "@/engine/backtest";
import type { SandboxJob, SandboxResult } from "@/engine/sandbox";
import type { BacktestSettings, Bars, MarketRef, StrategyDoc } from "@/engine/types";
import { api } from "./api";

type Pending = { resolve: (v: unknown) => void; reject: (e: Error) => void; timer?: ReturnType<typeof setTimeout> };

// --- Trusted worker -----------------------------------------------------------

let worker: Worker | null = null;
let seq = 0;
const pending = new Map<number, Pending>();

function trusted<T>(msg: Record<string, unknown>): Promise<T> {
  if (!worker) {
    worker = new Worker("/engine/worker.js");
    worker.onmessage = (e: MessageEvent<{ id: number; ok: boolean; result?: unknown; error?: string }>) => {
      const p = pending.get(e.data.id);
      if (!p) return;
      pending.delete(e.data.id);
      if (e.data.ok) p.resolve(e.data.result);
      else p.reject(new Error(e.data.error));
    };
    worker.onerror = (e) => {
      for (const p of pending.values()) p.reject(new Error(e.message || "Engine crashed"));
      pending.clear();
      worker?.terminate();
      worker = null;
    };
  }
  const id = ++seq;
  return new Promise<T>((resolve, reject) => {
    pending.set(id, { resolve: resolve as (v: unknown) => void, reject });
    worker!.postMessage({ ...msg, id });
  });
}

// --- Code sandbox -------------------------------------------------------------

const BOOT = `<!doctype html><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; connect-src 'none'">
<script>(function(){
  var url = null, workers = {};
  function send(m){ parent.postMessage(m, "*"); }
  function done(id){ var w = workers[id]; if (w) { w.terminate(); delete workers[id]; } }
  addEventListener("message", function(e){
    if (e.source !== parent) return;
    var m = e.data || {};
    if (m.type === "boot") { url = URL.createObjectURL(new Blob([m.code], { type: "text/javascript" })); send({ type: "ready" }); return; }
    if (m.type === "kill") { done(m.id); return; }
    if (m.type === "job") {
      var w;
      try { w = new Worker(url); } catch (err) { send({ id: m.id, ok: false, error: "Could not start the code sandbox: " + err.message }); return; }
      workers[m.id] = w;
      w.onmessage = function(ev){ var d = ev.data || {}; send({ id: m.id, ok: !!d.ok, result: d.result, error: d.error }); done(m.id); };
      w.onerror = function(ev){ ev.preventDefault(); send({ id: m.id, ok: false, error: ev.message || "Strategy crashed" }); done(m.id); };
      w.postMessage({ id: m.id, job: m.job });
    }
  });
  send({ type: "hello" });
})();</script>`;

let frame: HTMLIFrameElement | null = null;
let frameReady: Promise<void> | null = null;
let jobSeq = 0;
const jobs = new Map<number, Pending>();

function sandbox(): Promise<HTMLIFrameElement> {
  if (frame && frameReady) return frameReady.then(() => frame!);
  frame = document.createElement("iframe");
  frame.setAttribute("sandbox", "allow-scripts");
  frame.setAttribute("aria-hidden", "true");
  frame.style.display = "none";
  frame.srcdoc = BOOT;
  const f = frame;
  frameReady = new Promise<void>((resolve, reject) => {
    const onMessage = async (e: MessageEvent) => {
      if (e.source !== f.contentWindow) return;
      const m = e.data ?? {};
      if (m.type === "hello") {
        try {
          const code = await fetch("/engine/sandbox.js", { cache: "no-cache" }).then((r) => {
            if (!r.ok) throw new Error("Sandbox runtime missing — run `npm run engine`.");
            return r.text();
          });
          f.contentWindow?.postMessage({ type: "boot", code }, "*");
        } catch (err) {
          reject(err as Error);
        }
      } else if (m.type === "ready") resolve();
      else if (typeof m.id === "number") {
        const p = jobs.get(m.id);
        if (!p) return;
        jobs.delete(m.id);
        clearTimeout(p.timer);
        if (m.ok) p.resolve(m.result);
        else p.reject(new Error(m.error ?? "Strategy failed"));
      }
    };
    window.addEventListener("message", onMessage);
  });
  document.body.appendChild(frame);
  return frameReady.then(() => f);
}

async function runSandbox(job: SandboxJob, timeoutMs: number): Promise<SandboxResult> {
  const f = await sandbox();
  const id = ++jobSeq;
  return new Promise<SandboxResult>((resolve, reject) => {
    const timer = setTimeout(() => {
      jobs.delete(id);
      f.contentWindow?.postMessage({ type: "kill", id }, "*");
      reject(new Error(`Your strategy took longer than ${Math.round(timeoutMs / 1000)}s — check for an infinite loop or very heavy work in onBar.`));
    }, timeoutMs);
    jobs.set(id, { resolve: resolve as (v: unknown) => void, reject, timer });
    f.contentWindow?.postMessage({ type: "job", id, job }, "*");
  });
}

// --- Market data --------------------------------------------------------------

export interface History {
  symbol: string;
  source: MarketRef["source"];
  interval: MarketRef["interval"];
  name: string;
  currency: string;
  exchange: string;
  timezone: string;
  adjusted: boolean;
  bars: Bars;
  fetchedAt: number;
}

const historyCache = new Map<string, Promise<History>>();

export function loadHistory(m: MarketRef): Promise<History> {
  const key = `${m.source}:${m.symbol}:${m.interval}`;
  let p = historyCache.get(key);
  if (!p) {
    p = api<History>(`/api/market/history?source=${m.source}&symbol=${encodeURIComponent(m.symbol)}&interval=${m.interval}`);
    p.catch(() => historyCache.delete(key));
    historyCache.set(key, p);
  }
  return p;
}

// --- Public API -----------------------------------------------------------------

export interface RunOutput {
  report: Report;
  plots?: Record<string, number[]>;
  params?: Record<string, number>;
}

export async function runStrategy(bars: Bars, settings: BacktestSettings, doc: StrategyDoc): Promise<RunOutput> {
  if (doc.kind === "visual") {
    if (!doc.visual) throw new Error("Strategy has no rules.");
    return { report: await trusted<Report>({ type: "report", bars, settings, visual: doc.visual }) };
  }
  const code = doc.code ?? "";
  const [s, e] = windowIndices(bars, settings.startTime, settings.endTime);
  const cuts = lookaheadCutoffs(s, e);
  const base = runSandbox({ code, bars, settings, risk: {}, variants: [{}], wantPlots: true }, 25_000);
  const truncated = cuts.map((cut) => runSandbox({ code, bars: sliceBars(bars, cut + 1), settings, risk: {}, variants: [{}] }, 25_000));
  const [b, ...ts] = await Promise.all([base, ...truncated]);
  const run = b.runs[0];
  const report = await trusted<Report>({
    type: "replay",
    bars,
    settings,
    risk: {},
    decisions: run.decisions,
    truncated: ts.map((t, k) => ({ cutoff: cuts[k], decisions: t.runs[0].decisions })),
    logs: run.logs,
  });
  return { report, plots: b.plots, params: b.params };
}

export type SweepResult = Omit<SweepSummary, "variants" | "best"> & {
  variants: Array<Omit<SweepSummary["variants"][number], "equity">>;
  best: SweepSummary["best"];
  walkForward: WalkForwardResult | null;
};

export function gridOf(params: string[], axes: number[][]): Record<string, number>[] {
  if (params.length === 1) return axes[0].map((v) => ({ [params[0]]: v }));
  return axes[0].flatMap((a) => axes[1].map((b) => ({ [params[0]]: a, [params[1]]: b })));
}

export async function runSweep(bars: Bars, settings: BacktestSettings, doc: StrategyDoc, params: string[], axes: number[][]): Promise<SweepResult> {
  if (doc.kind === "visual") {
    return trusted<SweepResult>({ type: "sweep", bars, settings, params, axes, visual: doc.visual, base: { visual: doc.visual } });
  }
  const grid = gridOf(params, axes);
  const res = await runSandbox({ code: doc.code ?? "", bars, settings, risk: {}, variants: [{}, ...grid] }, 120_000);
  const [base, ...variants] = res.runs;
  return trusted<SweepResult>({
    type: "sweep",
    bars,
    settings,
    params,
    axes,
    risk: {},
    variants: variants.map((v) => ({ values: v.values, decisions: v.decisions })),
    base: { decisions: base.decisions },
  });
}

/** Default params declared by a code strategy (runs it once on a tiny slice). */
export async function codeDefaults(code: string, bars: Bars, settings: BacktestSettings): Promise<Record<string, number>> {
  const quick = { ...settings, startTime: undefined, endTime: undefined };
  const res = await runSandbox({ code, bars: sliceBars(bars, Math.min(bars.t.length, 60)), settings: quick, risk: {}, variants: [{}] }, 10_000);
  return res.params;
}
