"use client";

import {
  AreaSeries,
  CandlestickSeries,
  ColorType,
  createChart,
  createSeriesMarkers,
  CrosshairMode,
  HistogramSeries,
  LineSeries,
  LineStyle,
  type IChartApi,
  type SeriesMarker,
  type Time,
  type UTCTimestamp,
} from "lightweight-charts";
import { useEffect, useRef, useState } from "react";
import type { EquityPoint, Trade } from "@/engine/types";
import { cn, fmtMoney, fmtPct, fmtPrice } from "@/lib/format";

const css = (name: string) => (typeof window === "undefined" ? "" : getComputedStyle(document.documentElement).getPropertyValue(name).trim());

function baseChart(el: HTMLElement, opts: { timeVisible: boolean; height?: number }): IChartApi {
  return createChart(el, {
    autoSize: true,
    layout: {
      background: { type: ColorType.Solid, color: "transparent" },
      textColor: css("--text-3") || "#6e7689",
      fontFamily: "var(--font-geist-sans), system-ui, sans-serif",
      fontSize: 11,
      attributionLogo: false,
      panes: { separatorColor: "rgba(255,255,255,0.08)", separatorHoverColor: "rgba(139,124,255,0.25)", enableResize: true },
    },
    grid: { vertLines: { color: "rgba(255,255,255,0.035)" }, horzLines: { color: "rgba(255,255,255,0.035)" } },
    rightPriceScale: { borderColor: "rgba(255,255,255,0.08)" },
    timeScale: { borderColor: "rgba(255,255,255,0.08)", timeVisible: opts.timeVisible, secondsVisible: false, rightOffset: 4 },
    crosshair: {
      mode: CrosshairMode.Normal,
      vertLine: { color: "rgba(255,255,255,0.25)", labelBackgroundColor: "#171e2e", style: LineStyle.Dashed },
      horzLine: { color: "rgba(255,255,255,0.25)", labelBackgroundColor: "#171e2e", style: LineStyle.Dashed },
    },
    localization: { priceFormatter: (p: number) => fmtPrice(p) },
  });
}

const ts = (t: number) => t as UTCTimestamp;

export interface Overlay {
  name: string;
  values: ArrayLike<number>;
  color: string;
  pane: "price" | "osc";
  dashed?: boolean;
}

export const OVERLAY_COLORS = ["#3987e5", "#d95926", "#199e70", "#c98500", "#d55181", "#9085e9"];

export function PriceChart({
  bars,
  overlays = [],
  trades = [],
  intraday,
  className,
  startTime,
}: {
  bars: { t: number[]; o: number[]; h: number[]; l: number[]; c: number[]; v: number[] };
  overlays?: Overlay[];
  trades?: Trade[];
  intraday: boolean;
  className?: string;
  startTime?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [legend, setLegend] = useState<{ o: number; h: number; l: number; c: number; chg: number } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !bars.t.length) return;
    const chart = baseChart(el, { timeVisible: intraday });
    const candles = chart.addSeries(CandlestickSeries, {
      upColor: "#26c281",
      downColor: "#f0616d",
      borderVisible: false,
      wickUpColor: "#26c281",
      wickDownColor: "#f0616d",
      priceLineColor: "rgba(255,255,255,0.3)",
    });
    candles.setData(bars.t.map((t, i) => ({ time: ts(t), open: bars.o[i], high: bars.h[i], low: bars.l[i], close: bars.c[i] })));

    if (bars.v.some((x) => x > 0)) {
      const vol = chart.addSeries(HistogramSeries, { priceScaleId: "vol", priceFormat: { type: "volume" }, lastValueVisible: false, priceLineVisible: false });
      chart.priceScale("vol").applyOptions({ scaleMargins: { top: 0.86, bottom: 0 } });
      vol.setData(bars.t.map((t, i) => ({ time: ts(t), value: bars.v[i], color: bars.c[i] >= bars.o[i] ? "rgba(38,194,129,0.22)" : "rgba(240,97,109,0.22)" })));
    }

    const hasOsc = overlays.some((o) => o.pane === "osc");
    for (const o of overlays) {
      const s = chart.addSeries(
        LineSeries,
        { color: o.color, lineWidth: 2, lineStyle: o.dashed ? LineStyle.Dashed : LineStyle.Solid, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, title: o.name },
        o.pane === "osc" ? 1 : 0,
      );
      const data = [];
      for (let i = 0; i < bars.t.length; i++) {
        const v = o.values[i];
        if (Number.isFinite(v)) data.push({ time: ts(bars.t[i]), value: v });
      }
      s.setData(data);
    }
    if (hasOsc) chart.panes()[1]?.setStretchFactor(0.35);

    if (trades.length) {
      const markers: SeriesMarker<Time>[] = [];
      const labelled = trades.length <= 30; // text labels only while they can't pile up
      for (const t of trades.slice(-600)) {
        const long = t.side === "long";
        markers.push({
          time: ts(t.entryTime),
          position: long ? "belowBar" : "aboveBar",
          shape: long ? "arrowUp" : "arrowDown",
          color: long ? "#3ee6c4" : "#ff8a65",
          ...(labelled ? { text: long ? "Buy" : "Short" } : {}),
        });
        if (t.exitReason !== "end")
          markers.push({ time: ts(t.exitTime), position: long ? "aboveBar" : "belowBar", shape: "circle", color: t.pnl > 0 ? "#26c281" : "#f0616d", size: 0.6 });
      }
      markers.sort((a, b) => (a.time as number) - (b.time as number));
      createSeriesMarkers(candles, markers);
    }

    if (startTime && startTime > bars.t[0]) {
      const from = bars.t.findIndex((t) => t >= startTime);
      chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, from - 5), to: bars.t.length + 3 });
    } else chart.timeScale().fitContent();

    const last = bars.t.length - 1;
    const show = (i: number) => setLegend({ o: bars.o[i], h: bars.h[i], l: bars.l[i], c: bars.c[i], chg: i > 0 ? (bars.c[i] / bars.c[i - 1] - 1) * 100 : 0 });
    show(last);
    chart.subscribeCrosshairMove((p) => {
      if (p.logical == null || p.logical < 0 || p.logical > last) show(last);
      else show(Math.round(p.logical));
    });
    return () => chart.remove();
  }, [bars, overlays, trades, intraday, startTime]);

  return (
    <div className={cn("relative", className)}>
      {legend && (
        <div className="num pointer-events-none absolute left-3 top-2 z-10 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-ink-3">
          <span>
            O <span className="text-ink-2">{fmtPrice(legend.o)}</span>
          </span>
          <span>
            H <span className="text-ink-2">{fmtPrice(legend.h)}</span>
          </span>
          <span>
            L <span className="text-ink-2">{fmtPrice(legend.l)}</span>
          </span>
          <span>
            C <span className="text-ink-2">{fmtPrice(legend.c)}</span>
          </span>
          <span className={legend.chg >= 0 ? "text-good" : "text-bad"}>{fmtPct(legend.chg, 2, true)}</span>
          {overlays.map((o) => (
            <span key={o.name} className="flex items-center gap-1.5">
              <span className="h-0.5 w-3 rounded-full" style={{ background: o.color }} />
              <span className="text-ink-2">{o.name}</span>
            </span>
          ))}
        </div>
      )}
      <div ref={ref} className="absolute inset-0" />
    </div>
  );
}

export function EquityChart({
  equity,
  drawdown,
  currency,
  log,
  className,
}: {
  equity: EquityPoint[];
  drawdown: number[];
  currency: string;
  log?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState<{ t: number; e: number; b: number; dd: number } | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !equity.length) return;
    const intraday = equity.length > 1 && equity[1].t - equity[0].t < 86400;
    const chart = baseChart(el, { timeVisible: intraday });
    chart.applyOptions({ localization: { priceFormatter: (p: number) => fmtMoney(p, currency) }, rightPriceScale: { mode: log ? 1 : 0 } });
    const bench = chart.addSeries(LineSeries, { color: css("--series-bench") || "#8a90a0", lineWidth: 2, lineStyle: LineStyle.Dashed, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
    bench.setData(equity.map((p) => ({ time: ts(p.t), value: p.benchmark })));
    const strat = chart.addSeries(AreaSeries, {
      lineColor: css("--series-1") || "#3987e5",
      lineWidth: 2,
      topColor: "rgba(57,135,229,0.22)",
      bottomColor: "rgba(57,135,229,0.0)",
      priceLineVisible: false,
    });
    strat.setData(equity.map((p) => ({ time: ts(p.t), value: p.equity })));
    const dd = chart.addSeries(
      AreaSeries,
      { lineColor: "#f0616d", lineWidth: 1, topColor: "rgba(240,97,109,0.0)", bottomColor: "rgba(240,97,109,0.35)", invertFilledArea: true, priceLineVisible: false, lastValueVisible: false, priceFormat: { type: "custom", formatter: (x: number) => `${x.toFixed(1)}%` } } as never,
      1,
    );
    dd.setData(equity.map((p, i) => ({ time: ts(p.t), value: drawdown[i] })));
    chart.panes()[1]?.setStretchFactor(0.32);
    chart.timeScale().fitContent();
    const last = equity.length - 1;
    const show = (i: number) => setHover({ t: equity[i].t, e: equity[i].equity, b: equity[i].benchmark, dd: drawdown[i] });
    show(last);
    chart.subscribeCrosshairMove((p) => show(p.logical == null || p.logical < 0 || p.logical > last ? last : Math.round(p.logical)));
    return () => chart.remove();
  }, [equity, drawdown, currency, log]);

  return (
    <div className={cn("relative", className)}>
      {hover && (
        <div className="num pointer-events-none absolute left-3 top-2 z-10 flex flex-wrap gap-x-4 gap-y-1 text-[12px]">
          <span className="flex items-center gap-1.5 text-ink-2">
            <span className="h-0.5 w-3.5 rounded-full bg-[var(--series-1)]" /> Strategy <span className="text-ink">{fmtMoney(hover.e, currency)}</span>
          </span>
          <span className="flex items-center gap-1.5 text-ink-2">
            <span className="h-0 w-3.5 border-t-2 border-dashed border-[var(--series-bench)]" /> Buy & hold <span className="text-ink">{fmtMoney(hover.b, currency)}</span>
          </span>
          <span className="text-ink-3">
            Drawdown <span className="text-bad">{fmtPct(hover.dd, 1)}</span>
          </span>
        </div>
      )}
      <div ref={ref} className="absolute inset-0" />
    </div>
  );
}

export function TimeSeriesChart({
  series,
  className,
  format = (x: number) => x.toFixed(2),
  zeroLine,
}: {
  series: { name: string; data: { t: number; v: number }[]; color: string; dashed?: boolean }[];
  className?: string;
  format?: (x: number) => string;
  zeroLine?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !series.some((s) => s.data.length)) return;
    const intraday = (series[0]?.data[1]?.t ?? 0) - (series[0]?.data[0]?.t ?? 0) < 86400;
    const chart = baseChart(el, { timeVisible: intraday });
    chart.applyOptions({ localization: { priceFormatter: format } });
    series.forEach((s, k) => {
      const line = chart.addSeries(LineSeries, { color: s.color, lineWidth: 2, lineStyle: s.dashed ? LineStyle.Dashed : LineStyle.Solid, priceLineVisible: false, lastValueVisible: k === 0 });
      line.setData(s.data.map((p) => ({ time: ts(p.t), value: p.v })));
      if (zeroLine && k === 0) line.createPriceLine({ price: 0, color: "rgba(255,255,255,0.25)", lineWidth: 1, lineStyle: LineStyle.Dotted, axisLabelVisible: false, title: "" });
    });
    chart.timeScale().fitContent();
    return () => chart.remove();
  }, [series, format, zeroLine]);
  return (
    <div className={cn("relative", className)}>
      {series.length > 1 && (
        <div className="pointer-events-none absolute left-3 top-2 z-10 flex gap-4 text-[12px] text-ink-2">
          {series.map((s) => (
            <span key={s.name} className="flex items-center gap-1.5">
              <span className={cn("w-3.5", s.dashed ? "h-0 border-t-2 border-dashed" : "h-0.5 rounded-full")} style={s.dashed ? { borderColor: s.color } : { background: s.color }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
      <div ref={ref} className="absolute inset-0" />
    </div>
  );
}
