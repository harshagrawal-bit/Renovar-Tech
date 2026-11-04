"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import type { MarketRef, Source } from "@/engine/types";
import { api } from "@/lib/client/api";
import { cn } from "@/lib/format";
import { PRESETS, type MarketPreset } from "@/lib/markets";
import { Badge, Input, Modal, Spinner } from "../ui";

type Hit = { symbol: string; name: string; source: Source; type: string; exchange: string };

const GROUPS: MarketPreset["group"][] = ["US", "India", "Crypto", "Forex", "Commodities", "Indices"];

export function MarketPicker({ open, onClose, onPick, current }: { open: boolean; onClose: () => void; onPick: (m: Pick<MarketRef, "symbol" | "source">, name: string) => void; current: MarketRef }) {
  const [q, setQ] = useState("");
  const [group, setGroup] = useState<MarketPreset["group"]>("US");
  const [result, setResult] = useState<{ term: string; hits: Hit[]; error?: string } | null>(null);
  const term = q.trim();
  const hits = term ? (result?.term === term ? result.hits : []) : null;
  const busy = !!term && result?.term !== term;
  const error = result?.term === term ? result.error : undefined;

  useEffect(() => {
    if (!term) return;
    let alive = true;
    const timer = setTimeout(() => {
      api<{ results: Hit[] }>(`/api/market/search?q=${encodeURIComponent(term)}`)
        .then((r) => alive && setResult({ term, hits: r.results }))
        .catch((e) => alive && setResult({ term, hits: [], error: (e as Error).message }));
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [term]);

  const pick = (h: { symbol: string; source: Source; name: string }) => {
    onPick({ symbol: h.symbol, source: h.source }, h.name);
    onClose();
    setQ("");
  };

  return (
    <Modal open={open} onClose={onClose} title="Choose a market" width="max-w-2xl">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
        <Input
          autoFocus
          className="pl-9"
          placeholder="Search stocks, ETFs, indices, crypto, forex — e.g. AAPL, TCS, BTC, gold"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && hits?.[0]) pick(hits[0]);
          }}
        />
        {busy && <Spinner className="absolute right-3 top-1/2 -translate-y-1/2" />}
      </div>

      {hits ? (
        <div className="mt-3 max-h-[420px] overflow-auto">
          {error && <p className="p-3 text-[13px] text-bad">{error}</p>}
          {hits.length === 0 && !busy && <p className="p-6 text-center text-[13px] text-ink-3">No matches. Yahoo symbols use suffixes like .NS (NSE), .BO (BSE), .L (London), =X (forex), =F (futures).</p>}
          {hits.map((h) => (
            <button
              key={`${h.source}:${h.symbol}`}
              onClick={() => pick(h)}
              className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-white/5"
            >
              <span className="num w-32 shrink-0 truncate text-[13.5px] font-semibold text-ink">{h.symbol}</span>
              <span className="min-w-0 flex-1 truncate text-[13px] text-ink-2">{h.name}</span>
              {h.source !== "binance" && <span className="hidden text-[11.5px] text-ink-3 sm:block">{h.exchange}</span>}
              <Badge tone={h.source === "binance" ? "warn" : "info"}>{h.source === "binance" ? "Binance" : h.type || "Yahoo"}</Badge>
            </button>
          ))}
        </div>
      ) : (
        <>
          <div className="mt-4 flex gap-1 overflow-x-auto">
            {GROUPS.map((g) => (
              <button
                key={g}
                onClick={() => setGroup(g)}
                className={cn("whitespace-nowrap rounded-lg px-3 py-1.5 text-[12.5px] font-medium", group === g ? "bg-white/[0.07] text-ink" : "text-ink-3 hover:text-ink-2")}
              >
                {g}
              </button>
            ))}
          </div>
          <div className="mt-3 grid gap-1.5 sm:grid-cols-2">
            {PRESETS.filter((p) => p.group === group).map((p) => (
              <button
                key={p.symbol}
                onClick={() => pick(p)}
                className={cn(
                  "flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-colors",
                  current.symbol === p.symbol && current.source === p.source ? "border-accent/50 bg-accent/10" : "border-line hover:border-line-strong hover:bg-white/[0.03]",
                )}
              >
                <span className="num text-[13px] font-semibold text-ink">{p.symbol}</span>
                <span className="truncate text-[12.5px] text-ink-3">{p.name}</span>
              </button>
            ))}
          </div>
          <p className="mt-4 text-[11.5px] leading-relaxed text-ink-3">
            Free data: Yahoo Finance (stocks, ETFs, indices, forex, futures — split & dividend adjusted) and Binance public market data (crypto, up to 4H bars). No API keys needed.
          </p>
        </>
      )}
    </Modal>
  );
}
