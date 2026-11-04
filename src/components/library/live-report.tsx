"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, FlaskConical, Loader2 } from "lucide-react";
import type { Report } from "@/engine/report";
import { DEFAULT_SETTINGS, type BacktestSettings } from "@/engine/types";
import { loadHistory, runStrategy, type History } from "@/lib/client/engine";
import { cn, fmtDate } from "@/lib/format";
import { labHref, LIBRARY_MAP } from "@/lib/library";
import { ReportView, type ReportTab } from "../report/report-view";
import { ButtonLink, Card, Empty } from "../ui";

type Result = { key: number; history?: History; report?: Report; codeParams?: Record<string, number>; error?: string };

export function LiveReport({ id }: { id: string }) {
  const entry = LIBRARY_MAP[id];
  const [pick, setPick] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [tab, setTab] = useState<ReportTab>("overview");
  const market = entry.markets[pick];
  const settings: BacktestSettings = { ...DEFAULT_SETTINGS, ...entry.settings };
  const current = result?.key === pick ? result : null;

  useEffect(() => {
    let alive = true;
    const m = entry.markets[pick];
    (async () => {
      try {
        const history = await loadHistory(m);
        const out = await runStrategy(history.bars, { ...DEFAULT_SETTINGS, ...entry.settings }, entry.doc);
        if (alive) setResult({ key: pick, history, report: out.report, codeParams: out.params });
      } catch (e) {
        if (alive) setResult({ key: pick, error: (e as Error).message });
      }
    })();
    return () => {
      alive = false;
    };
  }, [entry, pick]);

  const crypto = entry.markets.findIndex((m) => m.source === "binance");

  return (
    <section>
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div>
          <h2 className="text-[22px] font-semibold tracking-tight text-ink">Live backtest</h2>
          <p className="mt-1 text-[13.5px] text-ink-3">
            Run right now in your browser on free market data — full history, 0.1% commission, 5 bps slippage, next-open fills.
            {current?.report && ` ${fmtDate(current.report.meta.startTime)} → ${fmtDate(current.report.meta.endTime)}.`}
          </p>
        </div>
        <ButtonLink href={labHref(entry, market)} variant="primary" size="sm">
          <FlaskConical className="size-4" /> Open in Lab on {market.label}
        </ButtonLink>
      </div>

      <div className="mt-4 flex flex-wrap gap-1.5">
        {entry.markets.map((m, k) => (
          <button
            key={m.symbol}
            onClick={() => setPick(k)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-[12.5px] font-medium transition-colors",
              k === pick ? "border-accent/50 bg-accent/10 text-ink" : "border-line text-ink-3 hover:border-line-strong hover:text-ink-2",
            )}
          >
            {m.label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {current?.error ? (
          <Card className="p-8">
            <Empty
              icon={<AlertTriangle className="size-6 text-warn" />}
              title={`Couldn't load ${market.label}`}
              action={
                crypto >= 0 && crypto !== pick ? (
                  <button onClick={() => setPick(crypto)} className="text-[13px] font-medium text-accent hover:underline">
                    Try it on {entry.markets[crypto].label} instead
                  </button>
                ) : undefined
              }
            >
              {current.error}
            </Empty>
          </Card>
        ) : current?.report && current.history ? (
          <ReportView report={current.report} currency={current.history.currency} bars={current.history.bars} settings={settings} doc={entry.doc} codeParams={current.codeParams} tab={tab} onTab={setTab} />
        ) : (
          <Card className="flex items-center gap-3 p-6 text-[13.5px] text-ink-2">
            <Loader2 className="size-4 animate-spin text-accent" /> Loading {market.label} and running the strategy…
          </Card>
        )}
      </div>
    </section>
  );
}
