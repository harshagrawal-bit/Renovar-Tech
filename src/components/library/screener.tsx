"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, BookMarked, Search, Users } from "lucide-react";
import { api } from "@/lib/client/api";
import { cn, fmtNum, fmtPct } from "@/lib/format";
import { ASSET_CLASSES, LIBRARY, LIBRARY_CATEGORIES, type AssetClass, type Evidence, type LibraryCategory, type LibraryEntry } from "@/lib/library";
import type { LibraryStats } from "@/lib/server/library";
import { Sparkline } from "../charts/svg";
import { Badge, Input, Select, Skeleton } from "../ui";

type SortKey = "name" | "cagr" | "volatility" | "sharpe" | "maxDrawdown" | "exposure";

const COLUMNS: { key: SortKey; label: string; hint: string }[] = [
  { key: "cagr", label: "CAGR", hint: "Compound annual growth rate over the full history" },
  { key: "volatility", label: "Volatility", hint: "Annualised standard deviation of returns" },
  { key: "sharpe", label: "Sharpe", hint: "Annualised excess return per unit of volatility (4% risk-free)" },
  { key: "maxDrawdown", label: "Max DD", hint: "Largest peak-to-trough fall in equity" },
  { key: "exposure", label: "In market", hint: "Share of bars with an open position" },
];

export function EvidenceBadge({ evidence }: { evidence: Evidence }) {
  return evidence === "Peer-reviewed" ? (
    <Badge tone="good">
      <BookMarked className="size-3" /> Peer-reviewed
    </Badge>
  ) : (
    <Badge tone="info">
      <Users className="size-3" /> Practitioner
    </Badge>
  );
}

export function Screener() {
  const [stats, setStats] = useState<Record<string, LibraryStats> | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [category, setCategory] = useState<LibraryCategory | "all">("all");
  const [asset, setAsset] = useState<AssetClass | "all">("all");
  const [evidence, setEvidence] = useState<Evidence | "all">("all");
  const [sort, setSort] = useState<{ key: SortKey; desc: boolean }>({ key: "name", desc: false });

  useEffect(() => {
    let alive = true;
    api<{ stats: Record<string, LibraryStats> }>("/api/library/stats")
      .then((r) => alive && setStats(r.stats))
      .catch((e) => alive && setFailed((e as Error).message));
    return () => {
      alive = false;
    };
  }, []);

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const list = LIBRARY.filter(
      (e) =>
        (category === "all" || e.category === category) &&
        (asset === "all" || e.assetClasses.includes(asset)) &&
        (evidence === "all" || e.evidence === evidence) &&
        (!term || [e.name, e.tagline, e.category, ...e.keywords, ...e.sources.map((s) => s.authors)].join(" ").toLowerCase().includes(term)),
    );
    const val = (e: LibraryEntry) => {
      const s = stats?.[e.id];
      if (sort.key === "name" || !s?.ok) return null;
      return s[sort.key];
    };
    return list.sort((a, b) => {
      if (sort.key === "name") return a.name.localeCompare(b.name) * (sort.desc ? -1 : 1);
      const x = val(a), y = val(b);
      if (x == null && y == null) return 0;
      if (x == null) return 1; // unavailable rows sink regardless of direction
      if (y == null) return -1;
      return (x - y) * (sort.desc ? -1 : 1);
    });
  }, [q, category, asset, evidence, sort, stats]);

  const toggle = (key: SortKey) => setSort((s) => (s.key === key ? { key, desc: !s.desc } : { key, desc: key !== "name" && key !== "volatility" && key !== "maxDrawdown" }));
  const unavailable = stats ? Object.values(stats).filter((s) => !s.ok || s.fallbackFrom).length : 0;

  return (
    <div>
      <div className="flex flex-col gap-2.5 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
          <Input className="h-10 pl-9" placeholder="Search strategies, keywords or authors — e.g. momentum, seasonality, Wilder" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 md:flex">
          <Select aria-label="Category" className="h-10 md:w-44" value={category} onChange={(e) => setCategory(e.target.value as LibraryCategory | "all")}>
            <option value="all">All categories</option>
            {LIBRARY_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <Select aria-label="Market" className="h-10 md:w-40" value={asset} onChange={(e) => setAsset(e.target.value as AssetClass | "all")}>
            <option value="all">All markets</option>
            {ASSET_CLASSES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
          <Select aria-label="Evidence" className="h-10 md:w-44" value={evidence} onChange={(e) => setEvidence(e.target.value as Evidence | "all")}>
            <option value="all">All evidence</option>
            <option>Peer-reviewed</option>
            <option>Practitioner</option>
          </Select>
        </div>
      </div>

      {/* Desktop: screener table */}
      <div className="glass mt-4 hidden overflow-hidden rounded-2xl lg:block">
        <table className="w-full text-[13px]">
          <thead>
            <tr className="border-b border-line text-left text-[11px] uppercase tracking-[0.08em] text-ink-3">
              <th className="px-4 py-3 font-medium">
                <SortButton active={sort.key === "name"} desc={sort.desc} onClick={() => toggle("name")}>
                  Strategy
                </SortButton>
              </th>
              <th className="px-3 py-3 font-medium">Rebalancing</th>
              <th className="px-3 py-3 font-medium">Tested on</th>
              {COLUMNS.map((c) => (
                <th key={c.key} className="px-3 py-3 text-right font-medium" title={c.hint}>
                  <SortButton active={sort.key === c.key} desc={sort.desc} onClick={() => toggle(c.key)} align="right">
                    {c.label}
                  </SortButton>
                </th>
              ))}
              <th className="w-[130px] px-4 py-3 font-medium">Equity</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((e) => {
              const s = stats?.[e.id];
              const ok = s?.ok ? s : null;
              return (
                <tr key={e.id} className="group border-b border-line/60 last:border-0 hover:bg-white/[0.025]">
                  <td className="max-w-[420px] px-4 py-3.5">
                    <Link href={`/library/${e.id}`} className="font-semibold text-ink group-hover:text-white">
                      {e.name}
                    </Link>
                    <div className="mt-0.5 line-clamp-1 text-[12.5px] text-ink-3">{e.tagline}</div>
                    <div className="mt-1.5 flex flex-wrap gap-1">
                      <Badge>{e.category}</Badge>
                      <EvidenceBadge evidence={e.evidence} />
                    </div>
                  </td>
                  <td className="px-3 py-3.5 text-ink-2">{e.rebalancing}</td>
                  <td className="px-3 py-3.5 text-[12.5px] text-ink-2">
                    {ok?.market ?? e.markets[0].label}
                    {ok?.fallbackFrom && <div className="mt-0.5 text-[11px] text-warn">{ok.fallbackFrom} unavailable</div>}
                  </td>
                  {stats ? (
                    ok ? (
                      <>
                        <Num v={fmtPct(ok.cagr, 1)} sub={`B&H ${fmtPct(ok.bench.cagr, 1)}`} tone={ok.cagr >= ok.bench.cagr ? "text-good" : undefined} />
                        <Num v={fmtPct(ok.volatility, 1)} sub={`B&H ${fmtPct(ok.bench.volatility, 1)}`} />
                        <Num v={fmtNum(ok.sharpe)} sub={`B&H ${fmtNum(ok.bench.sharpe)}`} tone={ok.sharpe >= ok.bench.sharpe ? "text-good" : undefined} />
                        <Num v={fmtPct(-ok.maxDrawdown, 1)} sub={`B&H ${fmtPct(-ok.bench.maxDrawdown, 1)}`} />
                        <Num v={fmtPct(ok.exposure, 0)} sub={`${ok.trades} trades`} />
                        <td className="px-4 py-3.5">
                          <Sparkline values={ok.sparkline} height={34} />
                        </td>
                      </>
                    ) : (
                      <td colSpan={6} className="px-4 py-3.5 text-right text-[12px] text-ink-3" title={s && !s.ok ? s.error : undefined}>
                        Data for {e.markets[0].label} unavailable right now — open the strategy to test another market.
                      </td>
                    )
                  ) : failed ? (
                    <td colSpan={6} className="px-4 py-3.5 text-right text-[12px] text-ink-3">
                      —
                    </td>
                  ) : (
                    <>
                      {COLUMNS.map((c) => (
                        <td key={c.key} className="px-3 py-3.5">
                          <Skeleton className="ml-auto h-4 w-14" />
                        </td>
                      ))}
                      <td className="px-4 py-3.5">
                        <Skeleton className="h-7 w-full" />
                      </td>
                    </>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        {rows.length === 0 && <p className="p-10 text-center text-[13px] text-ink-3">No strategies match these filters.</p>}
      </div>

      {/* Mobile & tablet: cards */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:hidden">
        {rows.map((e) => {
          const s = stats?.[e.id];
          const ok = s?.ok ? s : null;
          return (
            <Link key={e.id} href={`/library/${e.id}`} className="glass block rounded-2xl p-4 transition-colors hover:border-line-strong">
              <div className="flex flex-wrap gap-1">
                <Badge>{e.category}</Badge>
                <EvidenceBadge evidence={e.evidence} />
              </div>
              <div className="mt-2.5 font-semibold text-ink">{e.name}</div>
              <p className="mt-1 text-[12.5px] leading-relaxed text-ink-3">{e.tagline}</p>
              {ok ? (
                <>
                  <Sparkline values={ok.sparkline} height={36} className="mt-3" />
                  <div className="mt-1 text-[11px] text-ink-3">
                    {ok.market}
                    {ok.fallbackFrom && <span className="text-warn"> · {ok.fallbackFrom} unavailable</span>}
                  </div>
                  <div className="num mt-2 grid grid-cols-3 gap-2 text-[12px]">
                    <Mini label="CAGR" v={fmtPct(ok.cagr, 1)} />
                    <Mini label="Sharpe" v={fmtNum(ok.sharpe)} />
                    <Mini label="Max DD" v={fmtPct(-ok.maxDrawdown, 0)} />
                  </div>
                </>
              ) : stats || failed ? (
                <p className="mt-3 text-[11.5px] text-ink-3">Live stats unavailable for {e.markets[0].label} right now.</p>
              ) : (
                <Skeleton className="mt-3 h-[60px]" />
              )}
            </Link>
          );
        })}
        {rows.length === 0 && <p className="p-10 text-center text-[13px] text-ink-3 sm:col-span-2">No strategies match these filters.</p>}
      </div>

      <p className="mt-3 text-[11.5px] leading-relaxed text-ink-3">
        Statistics are computed live by the same engine as the Lab: default market, full available history, long-only, 0.1% commission + 5 bps slippage, signals filled at the next open, cash earns 0%. “B&amp;H” is buy-and-hold of the same market.
        {unavailable > 0 && ` ${unavailable} default market${unavailable > 1 ? "s" : ""} couldn't be loaded from the free data provider just now — those rows show another listed market or are blank; reload in a few minutes.`}
        {failed && ` Couldn't load statistics: ${failed}`}
      </p>
    </div>
  );
}

function SortButton({ active, desc, onClick, children, align }: { active: boolean; desc: boolean; onClick: () => void; children: ReactNode; align?: "right" }) {
  return (
    <button onClick={onClick} className={cn("inline-flex items-center gap-1 uppercase tracking-[0.08em] hover:text-ink-2", active && "text-ink", align === "right" && "flex-row-reverse")}>
      {children}
      {active && (desc ? <ArrowDown className="size-3" /> : <ArrowUp className="size-3" />)}
    </button>
  );
}

function Num({ v, sub, tone }: { v: string; sub?: string; tone?: string }) {
  return (
    <td className="num px-3 py-3.5 text-right">
      <div className={cn("font-semibold text-ink", tone)}>{v}</div>
      {sub && <div className="mt-0.5 text-[11px] text-ink-3">{sub}</div>}
    </td>
  );
}

function Mini({ label, v }: { label: string; v: string }) {
  return (
    <div className="rounded-lg bg-white/[0.03] px-2.5 py-1.5">
      <div className="text-[10px] uppercase tracking-[0.08em] text-ink-3">{label}</div>
      <div className="font-semibold text-ink">{v}</div>
    </div>
  );
}
