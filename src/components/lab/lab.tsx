"use client";

import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, ChevronDown, Code2, Globe, LayoutTemplate, Loader2, Play, RefreshCw, Save, SlidersHorizontal, Sparkles, Workflow } from "lucide-react";
import { computeIndicator, describeIndicator, INDICATOR_MAP } from "@/engine/registry";
import type { Report } from "@/engine/report";
import { BLANK_CODE, emptyVisual, TEMPLATE_MAP, type StrategyTemplate } from "@/engine/templates";
import { LIBRARY_MAP } from "@/lib/library";
import { DEFAULT_SETTINGS, type BacktestSettings, type Interval, type MarketRef, type Operand, type StrategyDoc, type VisualStrategy } from "@/engine/types";
import { sanitizeVisual } from "@/engine/validate";
import type { StrategyDTO } from "@/lib/server/strategies";
import { api, trackEvent } from "@/lib/client/api";
import { loadHistory, runStrategy, type History } from "@/lib/client/engine";
import { useSession } from "@/lib/client/session";
import { cn, fmtNum, fmtPct, fmtPrice } from "@/lib/format";
import { INTERVALS, presetName } from "@/lib/markets";
import { OVERLAY_COLORS, PriceChart, type Overlay } from "../charts/tv";
import { ReportView, type ReportTab } from "../report/report-view";
import { Badge, Button, Card, Empty, Input, Segmented, Skeleton, useToast } from "../ui";
import { Assistant } from "./assistant";
import { CodeEditor } from "./code-editor";
import { MarketPicker } from "./market-picker";
import { SaveDialog, type SaveMeta } from "./save-dialog";
import { SettingsModal } from "./settings-panel";
import { TemplateGallery } from "./templates";
import { VisualBuilder } from "./visual-builder";

type RangeKey = "1m" | "3m" | "6m" | "1y" | "3y" | "5y" | "10y" | "max" | "custom";
type BuilderTab = "visual" | "code" | "assistant";

const RANGE_DAYS: Record<Exclude<RangeKey, "max" | "custom">, number> = { "1m": 30, "3m": 91, "6m": 182, "1y": 365, "3y": 1096, "5y": 1826, "10y": 3652 };
const INTRADAY = (i: Interval) => i !== "1d" && i !== "1w";
const rangeOptions = (i: Interval): RangeKey[] => (INTRADAY(i) ? ["1m", "3m", "6m", "1y", "max", "custom"] : ["1y", "3y", "5y", "10y", "max", "custom"]);
const defaultRange = (i: Interval): RangeKey => (INTRADAY(i) ? "max" : "10y");
const toDate = (t: number) => new Date(t * 1000).toISOString().slice(0, 10);
const fromDate = (s: string) => {
  const t = Date.parse(`${s}T00:00:00Z`);
  return Number.isFinite(t) ? Math.floor(t / 1000) : undefined;
};
const DRAFT_KEY = "rq_lab_draft";

interface Draft {
  kind: "visual" | "code";
  visual: VisualStrategy;
  code: string;
  market: MarketRef;
  settings: BacktestSettings;
  range: RangeKey;
  custom: [string, string];
  meta: SaveMeta;
  forkOf: string | null;
}

function statsOf(r: Report) {
  const m = r.metrics;
  return {
    totalReturn: m.totalReturn,
    cagr: m.cagr,
    sharpe: m.sharpe,
    sortino: m.sortino,
    maxDrawdown: m.maxDrawdown,
    winRate: m.winRate,
    trades: m.trades,
    profitFactor: m.profitFactor,
    psr: Number.isFinite(m.psr) ? m.psr : null,
    benchReturn: m.bench.totalReturn,
    grade: r.verdict.grade,
    score: r.verdict.score,
    startTime: r.meta.startTime,
    endTime: r.meta.endTime,
  };
}

function sparklineOf(r: Report, initial: number) {
  const eq = r.equity;
  const step = Math.max(1, Math.floor(eq.length / 120));
  return eq.filter((_, i) => i % step === 0 || i === eq.length - 1).map((p) => p.equity / initial);
}

function indicatorOperands(vs: VisualStrategy, direction: BacktestSettings["direction"]): Extract<Operand, { kind: "indicator" }>[] {
  const groups = direction === "long" ? [vs.longEntry, vs.longExit] : direction === "short" ? [vs.shortEntry, vs.shortExit] : [vs.longEntry, vs.longExit, vs.shortEntry, vs.shortExit];
  const out: Extract<Operand, { kind: "indicator" }>[] = [];
  for (const g of groups) for (const c of g.conditions) for (const o of [c.left, c.right]) if (o.kind === "indicator") out.push(o);
  return out;
}

export function Lab({ strategyId }: { strategyId?: string }) {
  const params = useSearchParams();
  const router = useRouter();
  const toast = useToast();
  const { user } = useSession();

  // Strategy document
  const [kind, setKind] = useState<"visual" | "code">("visual");
  const [visual, setVisual] = useState<VisualStrategy>(emptyVisual);
  const [code, setCode] = useState(BLANK_CODE);
  const [market, setMarket] = useState<MarketRef>({ symbol: "SPY", source: "yahoo", interval: "1d" });
  const [marketName, setMarketName] = useState<string>("");
  const [settings, setSettings] = useState<BacktestSettings>(DEFAULT_SETTINGS);
  const [range, setRange] = useState<RangeKey>("10y");
  const [custom, setCustom] = useState<[string, string]>(["", ""]);
  const [meta, setMeta] = useState<SaveMeta>({ name: "Untitled strategy", description: "", tags: [], isPublic: false });
  const [id, setId] = useState<string | null>(null);
  const [forkOf, setForkOf] = useState<string | null>(null);
  const [author, setAuthor] = useState<string | null>(null);

  // UI
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<BuilderTab>(() => {
    const m = params.get("mode");
    return m === "assistant" || m === "code" || m === "visual" ? m : "visual";
  });
  const [reportTab, setReportTab] = useState<ReportTab>("overview");
  const [modal, setModal] = useState<null | "market" | "settings" | "templates" | "save" | "publish">(null);
  const [saving, setSaving] = useState(false);

  // Data & results
  const [history, setHistory] = useState<History | null>(null);
  const [histFailure, setHistFailure] = useState<{ key: string; message: string } | null>(null);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState<string | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [plots, setPlots] = useState<Record<string, number[]> | null>(null);
  const [codeParams, setCodeParams] = useState<Record<string, number> | undefined>();
  const [ranKey, setRanKey] = useState<string | null>(null);
  const [ranMarket, setRanMarket] = useState<string | null>(null);
  const [ranDoc, setRanDoc] = useState<StrategyDoc | null>(null);
  // Bumped whenever a freshly loaded strategy should run as soon as its market data arrives.
  const [runRequest, setRunRequest] = useState(0);
  const requestAutoRun = () => setRunRequest((n) => n + 1);

  const marketKey = `${market.source}:${market.symbol}:${market.interval}`;
  const histKey = history ? `${history.source}:${history.symbol}:${history.interval}` : null;
  const bars = histKey === marketKey ? history!.bars : null;
  const histError = histFailure?.key === marketKey ? histFailure.message : null;

  // --- Initialisation ------------------------------------------------------------
  const initialised = useRef(false);
  useEffect(() => {
    if (initialised.current) return;
    initialised.current = true;
    const applyMarketParams = (m: MarketRef): MarketRef => {
      const symbol = params.get("symbol");
      const source = params.get("source");
      const interval = params.get("interval") as Interval | null;
      return {
        symbol: symbol ?? m.symbol,
        source: source === "binance" || source === "yahoo" ? source : symbol ? (/USDT$|BUSD$|USDC$/.test(symbol) ? "binance" : "yahoo") : m.source,
        interval: interval && INTERVALS.some((x) => x.value === interval) ? interval : m.interval,
      };
    };
    const mode = params.get("mode");

    (async () => {
      try {
        if (strategyId) {
          const { strategy: s } = await api<{ strategy: StrategyDTO }>(`/api/strategies/${strategyId}`);
          setKind(s.kind);
          if (s.doc.visual) setVisual(s.doc.visual);
          if (s.doc.code) setCode(s.doc.code);
          setMarket(s.market);
          setSettings({ ...DEFAULT_SETTINGS, ...s.settings, startTime: undefined, endTime: undefined });
          if (s.settings.startTime || s.settings.endTime) {
            setRange("custom");
            setCustom([s.settings.startTime ? toDate(s.settings.startTime) : "", s.settings.endTime ? toDate(s.settings.endTime) : ""]);
          } else setRange(defaultRange(s.market.interval));
          setMeta({ name: s.name, description: s.description, tags: s.tags, isPublic: s.isOwner ? s.isPublic : false });
          if (s.isOwner) setId(s.id);
          else {
            setForkOf(s.id);
            setAuthor(s.author.username);
          }
          if (mode !== "assistant") setTab(s.kind);
          requestAutoRun();
        } else if (params.get("draft") === "1") {
          let d: Draft | null = null;
          try {
            d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? "null");
          } catch {}
          if (d) {
            setKind(d.kind);
            setVisual(d.visual);
            setCode(d.code);
            setMarket(d.market);
            setSettings(d.settings);
            setRange(d.range);
            setCustom(d.custom);
            setMeta(d.meta);
            setForkOf(d.forkOf);
            setTab(d.kind);
            requestAutoRun();
          }
        } else {
          const lib = LIBRARY_MAP[params.get("library") ?? ""];
          const t: Pick<StrategyTemplate, "kind" | "visual" | "code" | "market" | "settings" | "name" | "description"> | null = lib
            ? { kind: lib.doc.kind, visual: lib.doc.visual, code: lib.doc.code, market: lib.markets[0], settings: lib.settings, name: lib.name, description: lib.tagline }
            : (TEMPLATE_MAP[params.get("template") ?? ""] ?? (params.get("templates") || mode ? null : TEMPLATE_MAP["sma-crossover"]));
          if (t) {
            setKind(t.kind);
            if (t.visual) setVisual(structuredClone(t.visual));
            if (t.code) setCode(t.code);
            const m = applyMarketParams(t.market);
            setMarket(m);
            const r = params.get("range") as RangeKey | null;
            setRange(r && r !== "custom" && rangeOptions(m.interval).includes(r) ? r : defaultRange(m.interval));
            setSettings({ ...DEFAULT_SETTINGS, ...t.settings });
            setMeta((x) => ({ ...x, name: t.name, description: t.description }));
            if (mode !== "assistant") setTab(t.kind);
            requestAutoRun();
          } else {
            const m = applyMarketParams({ symbol: "SPY", source: "yahoo", interval: "1d" });
            setMarket(m);
            setRange(defaultRange(m.interval));
            if (mode === "code") setKind("code");
          }
          if (params.get("templates")) setModal("templates");
        }
      } catch (e) {
        setLoadError((e as Error).message);
      } finally {
        setReady(true);
      }
    })();
  }, [params, strategyId]);

  // --- Market data -----------------------------------------------------------------
  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    const key = `${market.source}:${market.symbol}:${market.interval}`;
    loadHistory(market)
      .then((h) => {
        if (cancelled) return;
        setHistory(h);
        setMarketName(h.name || presetName(market) || market.symbol);
      })
      .catch((e) => !cancelled && setHistFailure({ key, message: (e as Error).message }));
    return () => {
      cancelled = true;
    };
  }, [market, ready]);

  // --- Derived ---------------------------------------------------------------------
  const windowed = useMemo<BacktestSettings>(() => {
    const base = { ...settings, startTime: undefined, endTime: undefined };
    if (!bars || !bars.t.length || range === "max") return base;
    if (range === "custom") return { ...base, startTime: fromDate(custom[0]), endTime: custom[1] ? (fromDate(custom[1]) ?? 0) + 86399 : undefined };
    return { ...base, startTime: bars.t[bars.t.length - 1] - RANGE_DAYS[range] * 86400 };
  }, [settings, range, custom, bars]);

  const doc: StrategyDoc = useMemo(() => (kind === "visual" ? { kind, visual } : { kind, code }), [kind, visual, code]);
  const runKey = JSON.stringify([marketKey, windowed, doc]);
  const stale = !!report && ranKey !== runKey;
  const currency = history?.currency ?? "";

  // --- Run ---------------------------------------------------------------------------
  const run = useCallback(async () => {
    if (!bars) return;
    if (doc.kind === "visual" && !doc.visual!.longEntry.conditions.length && !doc.visual!.shortEntry.conditions.length) {
      setRunError("Add at least one entry condition — or describe your idea in the Assistant tab.");
      return;
    }
    if (doc.kind === "visual" && windowed.direction === "long" && !doc.visual!.longEntry.conditions.length) {
      setRunError("Direction is Long but there is no Buy rule. Add a long entry or switch direction to Short / Both.");
      return;
    }
    if (doc.kind === "visual" && windowed.direction === "short" && !doc.visual!.shortEntry.conditions.length) {
      setRunError("Direction is Short but there is no Sell-short rule. Add a short entry or switch direction to Long / Both.");
      return;
    }
    setRunning(true);
    setRunError(null);
    const key = runKey;
    try {
      const out = await runStrategy(bars, windowed, doc);
      setReport(out.report);
      setPlots(out.plots ?? null);
      if (out.params) setCodeParams(out.params);
      setRanKey(key);
      setRanMarket(marketKey);
      setRanDoc(doc);
      trackEvent("first_backtest");
      if (doc.kind === "code") trackEvent("used_code");
    } catch (e) {
      setRunError((e as Error).message);
    } finally {
      setRunning(false);
    }
  }, [bars, doc, windowed, runKey, marketKey]);

  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  }, [run]);
  const handledRequest = useRef(0);
  useEffect(() => {
    if (runRequest > handledRequest.current && bars) {
      handledRequest.current = runRequest;
      runRef.current();
    }
  }, [runRequest, bars, run]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !(e.target as HTMLElement)?.closest?.("textarea")) {
        e.preventDefault();
        runRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // --- Chart overlays ----------------------------------------------------------------
  const deferredVisual = useDeferredValue(visual);
  const overlays = useMemo<Overlay[]>(() => {
    if (!bars) return [];
    // A series belongs on the price pane only if it lives on the price scale (e.g. not Supertrend's ±1 direction).
    const sorted = [...bars.c].sort((a, b) => a - b);
    const midPrice = sorted[Math.floor(sorted.length / 2)];
    const priceLike = (values: ArrayLike<number>) => {
      const finite = Array.from(values).filter(Number.isFinite).sort((a, b) => a - b);
      const mid = finite[Math.floor(finite.length / 2)] ?? 0;
      return midPrice > 0 && mid / midPrice > 0.5 && mid / midPrice < 2;
    };
    if (kind === "visual") {
      const seen = new Map<string, Overlay>();
      const cache = new Map<string, Record<string, Float64Array>>();
      for (const op of indicatorOperands(deferredVisual, settings.direction)) {
        const spec = INDICATOR_MAP[op.id];
        if (!spec) continue;
        const name = describeIndicator(op.id, op.params, op.output, op.source);
        if (seen.has(name) || seen.size >= OVERLAY_COLORS.length) continue;
        try {
          const values = computeIndicator(bars, op.id, op.params, op.output, op.source, cache);
          seen.set(name, { name, values, color: OVERLAY_COLORS[seen.size], pane: spec.pane === "overlay" && priceLike(values) ? "price" : "osc" });
        } catch {}
      }
      return [...seen.values()];
    }
    if (!plots || ranMarket !== marketKey) return [];
    return Object.entries(plots)
      .slice(0, OVERLAY_COLORS.length)
      .map(([name, values], k) => ({ name, values, color: OVERLAY_COLORS[k], pane: priceLike(values) ? "price" : "osc" }) as Overlay);
  }, [bars, kind, deferredVisual, settings.direction, plots, ranMarket, marketKey]);

  const chartTrades = useMemo(() => (report && ranMarket === marketKey ? report.trades : []), [report, ranMarket, marketKey]);

  // --- Actions -------------------------------------------------------------------------
  const applyTemplate = (t: StrategyTemplate) => {
    setKind(t.kind);
    if (t.visual) setVisual(structuredClone(t.visual));
    if (t.code) setCode(t.code);
    setMarket(t.market);
    setRange(defaultRange(t.market.interval));
    setSettings({ ...DEFAULT_SETTINGS, ...t.settings });
    setMeta({ name: t.name, description: t.description, tags: [], isPublic: false });
    setId(null);
    setForkOf(null);
    setAuthor(null);
    setTab(t.kind);
    requestAutoRun();
    window.history.replaceState(null, "", `/lab?template=${t.id}`);
  };

  const changeMarket = (m: Pick<MarketRef, "symbol" | "source">, name: string) => {
    const supported = INTERVALS.find((x) => x.value === market.interval)?.sources.includes(m.source);
    const interval = supported ? market.interval : "1h";
    setMarket({ ...m, interval });
    setMarketName(name);
    if (!rangeOptions(interval).includes(range)) setRange(defaultRange(interval));
  };

  const changeInterval = (interval: Interval) => {
    setMarket((m) => ({ ...m, interval }));
    if (INTRADAY(interval) !== INTRADAY(market.interval)) setRange(defaultRange(interval));
  };

  const changeRange = (r: RangeKey) => {
    if (r === "custom" && bars?.t.length) {
      const s = windowed.startTime ?? bars.t[0];
      setCustom([toDate(Math.max(s, bars.t[0])), toDate(bars.t[bars.t.length - 1])]);
    }
    setRange(r);
  };

  const save = async (m: SaveMeta) => {
    if (!user) {
      try {
        const d: Draft = { kind, visual, code, market, settings, range, custom, meta: m, forkOf };
        localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
      } catch {}
      router.push(`/login?next=${encodeURIComponent("/lab?draft=1")}`);
      return;
    }
    setSaving(true);
    const fresh = report && !stale;
    const body = {
      ...m,
      kind,
      doc,
      market,
      settings: windowed,
      ...(fresh ? { stats: statsOf(report), sparkline: sparklineOf(report, windowed.initialCapital) } : {}),
    };
    try {
      let target = id;
      if (!target && forkOf) {
        const { strategy } = await api<{ strategy: StrategyDTO }>(`/api/strategies/${forkOf}/fork`, { method: "POST" });
        target = strategy.id;
        trackEvent("forked");
      }
      const { strategy } = target
        ? await api<{ strategy: StrategyDTO }>(`/api/strategies/${target}`, { method: "PATCH", json: body })
        : await api<{ strategy: StrategyDTO }>("/api/strategies", { method: "POST", json: body });
      setId(strategy.id);
      setForkOf(null);
      setMeta({ name: strategy.name, description: strategy.description, tags: strategy.tags, isPublic: strategy.isPublic });
      window.history.replaceState(null, "", `/lab/${strategy.id}`);
      trackEvent("saved_strategy");
      if (strategy.isPublic) trackEvent("published");
      toast("success", strategy.isPublic ? "Published to the Community" : "Strategy saved");
      setModal(null);
      try {
        localStorage.removeItem(DRAFT_KEY);
      } catch {}
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  // --- Render ---------------------------------------------------------------------------
  const lastBar = bars && bars.t.length ? bars.t.length - 1 : -1;
  const lastPrice = lastBar >= 0 ? bars!.c[lastBar] : NaN;
  const dayChange = lastBar > 0 ? (bars!.c[lastBar] / bars!.c[lastBar - 1] - 1) * 100 : NaN;

  if (loadError) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24">
        <Empty icon={<AlertTriangle className="size-6 text-warn" />} title="Couldn't open this strategy" action={<Button onClick={() => router.push("/lab")}>Open a blank lab</Button>}>
          {loadError}
        </Empty>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1640px] px-4 py-5 sm:px-6">
      {/* Toolbar */}
      <Card className="relative z-20 p-3 sm:p-4">
        <div className="flex flex-wrap items-center gap-3">
          <input
            value={meta.name}
            onChange={(e) => setMeta({ ...meta, name: e.target.value })}
            className="min-w-0 flex-1 rounded-lg bg-transparent px-1 text-[18px] font-semibold tracking-tight text-ink outline-none hover:bg-white/[0.03] focus:bg-white/[0.04] sm:max-w-md"
            aria-label="Strategy name"
          />
          {id && (meta.isPublic ? <Badge tone="accent"><Globe className="size-3" /> Public</Badge> : <Badge>Saved</Badge>)}
          {author && <Badge tone="info">Viewing @{author}&apos;s bot — save to fork</Badge>}
          <div className="ml-auto flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={() => setModal("templates")}>
              <LayoutTemplate className="size-4" /> Templates
            </Button>
            <Button variant="secondary" size="sm" onClick={() => setModal("save")}>
              <Save className="size-4" /> {id ? "Save" : "Save as…"}
            </Button>
            <Button variant="outline" size="sm" onClick={() => setModal("publish")} className="hidden sm:inline-flex">
              <Globe className="size-4" /> Publish
            </Button>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3">
          <button onClick={() => setModal("market")} className="flex h-9 items-center gap-2 rounded-xl border border-line-strong bg-bg-elev px-3 hover:border-white/25">
            <span className="num text-[13.5px] font-semibold text-ink">{market.symbol}</span>
            <span className="hidden max-w-[160px] truncate text-[12.5px] text-ink-3 sm:inline">{marketName || presetName(market)}</span>
            <ChevronDown className="size-3.5 text-ink-3" />
          </button>
          <Segmented
            size="sm"
            value={market.interval}
            onChange={changeInterval}
            options={INTERVALS.filter((x) => x.sources.includes(market.source)).map((x) => ({ value: x.value, label: x.label }))}
          />
          <Segmented size="sm" value={range} onChange={changeRange} options={rangeOptions(market.interval).map((r) => ({ value: r, label: r === "max" ? "Max" : r === "custom" ? "Custom" : r.toUpperCase() }))} />
          {range === "custom" && (
            <div className="flex items-center gap-1.5">
              <Input type="date" className="h-8 w-[140px] text-[12.5px]" value={custom[0]} onChange={(e) => setCustom([e.target.value, custom[1]])} />
              <span className="text-ink-3">→</span>
              <Input type="date" className="h-8 w-[140px] text-[12.5px]" value={custom[1]} onChange={(e) => setCustom([custom[0], e.target.value])} />
            </div>
          )}
          <Segmented
            size="sm"
            value={settings.direction}
            onChange={(direction) => setSettings({ ...settings, direction })}
            options={[
              { value: "long", label: "Long" },
              { value: "short", label: "Short" },
              { value: "both", label: "Both" },
            ]}
          />
          <button onClick={() => setModal("settings")} className="flex h-9 items-center gap-2 rounded-xl px-2.5 text-[12.5px] text-ink-2 hover:bg-white/5 hover:text-ink">
            <SlidersHorizontal className="size-4" />
            <span className="num hidden lg:inline">
              {fmtNum(settings.commissionPct, 2)}% fee · {settings.slippageBps}bps slip · {settings.fillAt === "nextOpen" ? "next open" : "same close"}
            </span>
            <span className="lg:hidden">Settings</span>
          </button>
          <Button variant="primary" className="ml-auto min-w-[150px]" onClick={run} loading={running} disabled={!bars}>
            {!running && <Play className="size-4 fill-current" />} {running ? "Running" : stale ? "Re-run backtest" : "Run backtest"}
          </Button>
        </div>
      </Card>

      {/* Builder + chart */}
      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(420px,480px)_1fr]">
        <Card className="flex h-[680px] flex-col overflow-hidden">
          <div className="flex items-center gap-2 border-b border-line px-3 py-2.5">
            <Segmented
              size="sm"
              value={tab}
              onChange={(t) => {
                setTab(t);
                if (t !== "assistant") setKind(t);
              }}
              options={[
                { value: "visual", label: "Visual", icon: <Workflow className="size-3.5" /> },
                { value: "code", label: "Code", icon: <Code2 className="size-3.5" /> },
                { value: "assistant", label: "Assistant", icon: <Sparkles className="size-3.5" /> },
              ]}
            />
            <span className="ml-auto text-[11.5px] text-ink-3">Runs: {kind === "visual" ? "visual rules" : "code"}</span>
          </div>
          <div className={cn("min-h-0 flex-1 p-3", tab === "code" ? "flex flex-col" : "overflow-y-auto")}>
            {!ready ? (
              <div className="space-y-3">
                <Skeleton className="h-28" />
                <Skeleton className="h-28" />
                <Skeleton className="h-40" />
              </div>
            ) : tab === "visual" ? (
              <VisualBuilder value={visual} onChange={setVisual} direction={settings.direction} />
            ) : tab === "code" ? (
              <CodeEditor value={code} onChange={setCode} onRun={() => runRef.current()} logs={ranDoc?.kind === "code" ? report?.logs : undefined} error={kind === "code" ? runError : null} />
            ) : (
              <Assistant
                onApplyVisual={(v, direction) => {
                  try {
                    setVisual(sanitizeVisual(v));
                  } catch (e) {
                    toast("error", (e as Error).message);
                    return;
                  }
                  setKind("visual");
                  setSettings((s) => ({ ...s, direction }));
                  setTab("visual");
                  requestAutoRun();
                  trackEvent("used_assistant");
                }}
                onApplyCode={(c) => {
                  setCode(c);
                  setKind("code");
                  setTab("code");
                  trackEvent("used_assistant");
                }}
              />
            )}
          </div>
        </Card>

        <Card className="flex h-[680px] flex-col overflow-hidden">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line px-4 py-3">
            <div className="flex items-baseline gap-2">
              <span className="num text-[15px] font-semibold text-ink">{market.symbol}</span>
              <span className="text-[12.5px] text-ink-3">{marketName}</span>
            </div>
            {bars && (
              <div className="num flex items-baseline gap-2">
                <span className="text-[15px] font-semibold text-ink">{fmtPrice(lastPrice)}</span>
                <span className={cn("text-[12.5px]", dayChange >= 0 ? "text-good" : "text-bad")}>{fmtPct(dayChange, 2, true)}</span>
                {currency && <span className="text-[11.5px] text-ink-3">{currency}</span>}
              </div>
            )}
            {history && bars && (
              <span className="ml-auto text-[11.5px] text-ink-3">
                {bars.t.length.toLocaleString()} bars · {history.source === "binance" ? "Binance" : "Yahoo Finance"}
                {history.adjusted ? " · split & dividend adjusted" : ""}
              </span>
            )}
          </div>
          <div className="relative min-h-0 flex-1">
            {bars ? (
              <PriceChart className="h-full" bars={bars} overlays={overlays} trades={chartTrades} intraday={INTRADAY(market.interval)} startTime={windowed.startTime} />
            ) : histError ? (
              <div className="grid h-full place-items-center p-6">
                <Empty
                  icon={<AlertTriangle className="size-6 text-warn" />}
                  title="Market data unavailable"
                  action={
                    <div className="flex flex-wrap justify-center gap-2">
                      <Button
                        size="sm"
                        onClick={() => {
                          setHistFailure(null);
                          setMarket({ ...market });
                        }}
                      >
                        <RefreshCw className="size-4" /> Retry
                      </Button>
                      {market.source === "yahoo" && (
                        <Button size="sm" variant="ghost" onClick={() => changeMarket({ symbol: "BTCUSDT", source: "binance" }, "Bitcoin / USDT")}>
                          Test on BTC/USDT (Binance) meanwhile
                        </Button>
                      )}
                    </div>
                  }
                >
                  {histError}
                </Empty>
              </div>
            ) : (
              <div className="grid h-full place-items-center text-[13px] text-ink-3">
                <span className="flex items-center gap-2">
                  <Loader2 className="size-4 animate-spin" /> Loading {market.symbol} {market.interval} history…
                </span>
              </div>
            )}
          </div>
        </Card>
      </div>

      {/* Report */}
      <div className="mt-6">
        {runError && kind === "visual" && (
          <Card className="mb-5 flex items-start gap-3 border-bad/30 p-4 text-[13.5px] text-ink-2">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-bad" /> {runError}
          </Card>
        )}
        {runError && kind === "code" && tab !== "code" && (
          <Card className="mb-5 flex items-start gap-3 border-bad/30 p-4 text-[13.5px] text-ink-2">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-bad" /> <span className="whitespace-pre-wrap">{runError}</span>
          </Card>
        )}
        {report ? (
          <>
            {stale && (
              <div className="mb-4 flex flex-wrap items-center gap-3 rounded-xl border border-warn/25 bg-warn/5 px-4 py-2.5 text-[13px] text-ink-2">
                <AlertTriangle className="size-4 text-warn" /> You changed the strategy, market or settings since this report was generated.
                <Button size="sm" variant="secondary" className="ml-auto" onClick={run} loading={running}>
                  Re-run
                </Button>
              </div>
            )}
            <div className={cn("transition-opacity", running && "opacity-60")}>
              <ReportView
                report={report}
                currency={currency}
                bars={bars ?? undefined}
                settings={windowed}
                doc={ranDoc ?? doc}
                codeParams={codeParams}
                tab={reportTab}
                onTab={setReportTab}
                onEvent={trackEvent}
              />
            </div>
          </>
        ) : running ? (
          <div className="space-y-4">
            <Skeleton className="h-28" />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
              {Array.from({ length: 6 }, (_, k) => (
                <Skeleton key={k} className="h-20" />
              ))}
            </div>
            <Skeleton className="h-[380px]" />
          </div>
        ) : (
          <Card className="p-10">
            <Empty
              icon={<Play className="size-6 text-accent" />}
              title="Run a backtest to see the full report"
              action={
                <Button variant="primary" onClick={run} disabled={!bars}>
                  <Play className="size-4 fill-current" /> Run backtest
                </Button>
              }
            >
              Equity curve, drawdowns, 40+ metrics, every trade, Monte Carlo, a random-entry test, a lookahead check and a graded verdict. Tip: press Ctrl/⌘ + Enter anywhere.
            </Empty>
          </Card>
        )}
      </div>

      <MarketPicker open={modal === "market"} onClose={() => setModal(null)} onPick={changeMarket} current={market} />
      <SettingsModal open={modal === "settings"} onClose={() => setModal(null)} value={settings} onChange={setSettings} currency={currency} />
      <TemplateGallery open={modal === "templates"} onClose={() => setModal(null)} onPick={applyTemplate} />
      <SaveDialog open={modal === "save" || modal === "publish"} publishIntent={modal === "publish"} onClose={() => setModal(null)} initial={meta} onSave={save} saving={saving} hasReport={!!report && !stale} />
    </div>
  );
}
