"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, BadgeCheck, Code2, GitFork, Heart, Loader2, Pencil, Share2, Workflow } from "lucide-react";
import type { Report } from "@/engine/report";
import type { StrategyDTO } from "@/lib/server/strategies";
import { api } from "@/lib/client/api";
import { loadHistory, runStrategy, type History } from "@/lib/client/engine";
import { useSession } from "@/lib/client/session";
import { describeGroup, describeRisk, RULE_GROUPS } from "@/lib/describe";
import { cn, fmtAgo, fmtDate, fmtMoney, fmtNum, fmtPct } from "@/lib/format";
import { presetName } from "@/lib/markets";
import { PriceChart } from "../charts/tv";
import { GradeBadge, ReportView, type ReportTab } from "../report/report-view";
import { Badge, Button, Card, CardHeader, Empty, Skeleton, useToast } from "../ui";

export function StrategyDetail({ id }: { id: string }) {
  const router = useRouter();
  const toast = useToast();
  const { user } = useSession();
  const [s, setS] = useState<StrategyDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<History | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [codeParams, setCodeParams] = useState<Record<string, number>>();
  const [runError, setRunError] = useState<string | null>(null);
  const [tab, setTab] = useState<ReportTab>("overview");
  const [liking, setLiking] = useState(false);

  useEffect(() => {
    api<{ strategy: StrategyDTO }>(`/api/strategies/${id}?view=1`)
      .then((r) => setS(r.strategy))
      .catch((e) => setError((e as Error).message));
  }, [id]);

  useEffect(() => {
    if (!s) return;
    let alive = true;
    (async () => {
      try {
        const h = await loadHistory(s.market);
        if (!alive) return;
        setHistory(h);
        const out = await runStrategy(h.bars, s.settings, s.doc);
        if (!alive) return;
        setReport(out.report);
        if (out.params) setCodeParams(out.params);
      } catch (e) {
        if (alive) setRunError((e as Error).message);
      }
    })();
    return () => {
      alive = false;
    };
  }, [s]);

  const trades = useMemo(() => report?.trades ?? [], [report]);

  if (error) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24">
        <Empty icon={<AlertTriangle className="size-6 text-warn" />} title="Bot not found">
          {error}
        </Empty>
      </div>
    );
  }
  if (!s) {
    return (
      <div className="mx-auto w-full max-w-[1400px] space-y-5 px-4 py-8 sm:px-6">
        <Skeleton className="h-40 rounded-2xl" />
        <Skeleton className="h-[520px] rounded-2xl" />
      </div>
    );
  }

  const like = async () => {
    if (!user) return router.push(`/login?next=/community/${id}`);
    setLiking(true);
    try {
      const r = await api<{ liked: boolean; likes: number }>(`/api/strategies/${id}/like`, { method: "POST" });
      setS({ ...s, likedByMe: r.liked, likes: r.likes });
    } finally {
      setLiking(false);
    }
  };
  const share = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast("success", "Link copied");
    } catch {
      toast("info", window.location.href);
    }
  };
  const st = s.stats;
  const intraday = s.market.interval !== "1d" && s.market.interval !== "1w";

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-8 sm:px-6">
      <Card className="p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-[12.5px] text-ink-3">
              <Link href="/community" className="hover:text-ink">
                Community
              </Link>
              <span>/</span>
              <Badge tone={s.kind === "code" ? "info" : "accent"}>
                {s.kind === "code" ? <Code2 className="size-3" /> : <Workflow className="size-3" />} {s.kind === "code" ? "Code" : "No-code"}
              </Badge>
              {st?.verified && (
                <Badge tone="good">
                  <BadgeCheck className="size-3" /> Server-verified
                </Badge>
              )}
              {s.tags.map((t) => (
                <Badge key={t}>{t}</Badge>
              ))}
            </div>
            <h1 className="mt-3 text-[28px] font-semibold tracking-tight text-ink">{s.name}</h1>
            <div className="mt-1.5 text-[13.5px] text-ink-3">
              by{" "}
              <Link href={`/u/${s.author.username}`} className="font-medium text-ink-2 hover:text-ink">
                @{s.author.username}
              </Link>
              {s.publishedAt && <> · published {fmtAgo(s.publishedAt)}</>}
              {s.forkedFrom && (
                <>
                  {" "}
                  · forked from{" "}
                  <Link href={`/community/${s.forkedFrom.id}`} className="text-ink-2 hover:text-ink">
                    {s.forkedFrom.name}
                  </Link>
                </>
              )}
            </div>
            {s.description && <p className="mt-4 max-w-3xl whitespace-pre-line text-[14.5px] leading-relaxed text-ink-2">{s.description}</p>}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Button variant={s.likedByMe ? "secondary" : "outline"} size="sm" onClick={like} loading={liking}>
              <Heart className={cn("size-4", s.likedByMe && "fill-[#ff7a9a] text-[#ff7a9a]")} /> {s.likes}
            </Button>
            <Button variant="ghost" size="sm" onClick={share}>
              <Share2 className="size-4" /> Share
            </Button>
            {s.isOwner ? (
              <Button variant="primary" size="sm" onClick={() => router.push(`/lab/${s.id}`)}>
                <Pencil className="size-4" /> Edit in Lab
              </Button>
            ) : (
              <Button variant="primary" size="sm" onClick={() => router.push(`/lab/${s.id}`)}>
                <GitFork className="size-4" /> Fork & test
              </Button>
            )}
          </div>
        </div>
      </Card>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-5">
          <Card className="overflow-hidden">
            <CardHeader
              title={
                <span className="num">
                  {s.market.symbol} · {s.market.interval}
                </span>
              }
              subtitle={`${presetName(s.market) ?? history?.name ?? ""} · trades from the live re-run are marked on the chart`}
            />
            <div className="relative h-[420px]">
              {history ? (
                <PriceChart className="h-full" bars={history.bars} trades={trades} intraday={intraday} startTime={s.settings.startTime} />
              ) : (
                <div className="grid h-full place-items-center text-[13px] text-ink-3">
                  <Loader2 className="size-5 animate-spin" />
                </div>
              )}
            </div>
          </Card>
          {runError ? (
            <Card className="flex items-start gap-3 border-bad/30 p-4 text-[13.5px] text-ink-2">
              <AlertTriangle className="mt-0.5 size-4 shrink-0 text-bad" /> {runError}
            </Card>
          ) : report && history ? (
            <ReportView report={report} currency={history.currency} bars={history.bars} settings={s.settings} doc={s.doc} codeParams={codeParams} tab={tab} onTab={setTab} />
          ) : (
            <Card className="flex items-center gap-3 p-6 text-[13.5px] text-ink-2">
              <Loader2 className="size-4 animate-spin text-accent" /> Re-running this bot on the latest market data…
            </Card>
          )}
        </div>

        <aside className="space-y-5">
          {st && (
            <Card className="p-5">
              <div className="flex items-center gap-3">
                <GradeBadge grade={st.grade} />
                <div>
                  <div className="text-[13px] text-ink-3">Published result</div>
                  <div className="num text-[15px] font-semibold text-ink">{fmtNum(st.score, 0)}/100</div>
                </div>
              </div>
              <div className="num mt-4 grid grid-cols-2 gap-2 text-[12.5px]">
                {[
                  ["Return", fmtPct(st.totalReturn, 1, true)],
                  ["Buy & hold", fmtPct(st.benchReturn, 1, true)],
                  ["CAGR", fmtPct(st.cagr, 1)],
                  ["Sharpe", fmtNum(st.sharpe)],
                  ["Max DD", fmtPct(-st.maxDrawdown, 1)],
                  ["Win rate", fmtPct(st.winRate, 0)],
                ].map(([l, v]) => (
                  <div key={l} className="rounded-lg bg-white/[0.03] px-3 py-2">
                    <div className="text-[10.5px] uppercase tracking-[0.08em] text-ink-3">{l}</div>
                    <div className="font-semibold text-ink">{v}</div>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[11.5px] leading-relaxed text-ink-3">
                {fmtDate(st.startTime)} → {fmtDate(st.endTime)}. {st.verified ? "Recomputed on our server when published." : "Reported by the author's browser run."} The live report reflects today&apos;s data.
              </p>
            </Card>
          )}

          <Card className="p-5">
            <div className="text-[14px] font-semibold text-ink">Rules</div>
            {s.kind === "visual" && s.doc.visual ? (
              <div className="mt-3 space-y-4 text-[13px]">
                {RULE_GROUPS.map((g) => {
                  const lines = describeGroup(s.doc.visual![g.key]);
                  if (!lines.length) return null;
                  const logic = s.doc.visual![g.key].logic === "any" ? "OR" : "AND";
                  return (
                    <div key={g.key}>
                      <div className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-ink-3">{g.label}</div>
                      <ul className="mt-1.5 space-y-1">
                        {lines.map((l, k) => (
                          <li key={k} className="num text-ink-2">
                            {k > 0 && <span className="mr-1 text-[10.5px] font-semibold text-ink-3">{logic}</span>}
                            {l}
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
                {describeRisk(s.doc.visual.risk).length > 0 && (
                  <div>
                    <div className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-ink-3">Risk</div>
                    <ul className="mt-1.5 space-y-1 text-ink-2">
                      {describeRisk(s.doc.visual.risk).map((l) => (
                        <li key={l}>{l}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            ) : (
              <pre className="mt-3 max-h-[420px] overflow-auto rounded-xl border border-line bg-[#070a12] p-3 font-mono text-[11.5px] leading-relaxed text-ink-2">{s.doc.code}</pre>
            )}
          </Card>

          <Card className="p-5 text-[13px]">
            <div className="text-[14px] font-semibold text-ink">Test settings</div>
            <dl className="num mt-3 space-y-1.5">
              {[
                ["Capital", fmtMoney(s.settings.initialCapital, history?.currency)],
                ["Position size", s.settings.sizing.mode === "percentEquity" ? `${s.settings.sizing.value}% of equity` : s.settings.sizing.mode === "fixedCash" ? `${fmtMoney(s.settings.sizing.value, history?.currency)} per trade` : `${s.settings.sizing.value} units`],
                ["Commission", `${s.settings.commissionPct}%${s.settings.commissionFixed ? ` + ${s.settings.commissionFixed}` : ""}`],
                ["Slippage", `${s.settings.slippageBps} bps`],
                ["Fills", s.settings.fillAt === "nextOpen" ? "Next bar open" : "Same bar close"],
                ["Direction", s.settings.direction],
                ["Window", s.settings.startTime ? `${fmtDate(s.settings.startTime)} → ${s.settings.endTime ? fmtDate(s.settings.endTime) : "today"}` : "Full history"],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-ink-3">{k}</dt>
                  <dd className="text-right capitalize text-ink-2">{v}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </aside>
      </div>
    </div>
  );
}
