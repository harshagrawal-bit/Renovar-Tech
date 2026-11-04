"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Code2, ExternalLink, Globe, Lock, MoreHorizontal, Plus, Trash2, Workflow } from "lucide-react";
import type { StrategyDTO } from "@/lib/server/strategies";
import { api } from "@/lib/client/api";
import { cn, fmtAgo, fmtNum, fmtPct, tone } from "@/lib/format";
import { Sparkline } from "../charts/svg";
import { GradeBadge } from "../report/report-view";
import { Badge, Button, ButtonLink, Card, Empty, Modal, Segmented, Skeleton, useToast } from "../ui";

export function MyStrategies() {
  const toast = useToast();
  const [items, setItems] = useState<StrategyDTO[] | null>(null);
  const [filter, setFilter] = useState<"all" | "public" | "private">("all");
  const [confirm, setConfirm] = useState<StrategyDTO | null>(null);
  const [menu, setMenu] = useState<string | null>(null);

  useEffect(() => {
    api<{ strategies: StrategyDTO[] }>("/api/strategies")
      .then((r) => setItems(r.strategies))
      .catch((e) => toast("error", (e as Error).message));
  }, [toast]);

  const setPublic = async (s: StrategyDTO, isPublic: boolean) => {
    setMenu(null);
    try {
      const { strategy } = await api<{ strategy: StrategyDTO }>(`/api/strategies/${s.id}`, { method: "PATCH", json: { isPublic } });
      setItems((xs) => xs?.map((x) => (x.id === s.id ? strategy : x)) ?? null);
      toast("success", isPublic ? "Published to the Community" : "Made private");
    } catch (e) {
      toast("error", (e as Error).message);
    }
  };
  const remove = async (s: StrategyDTO) => {
    try {
      await api(`/api/strategies/${s.id}`, { method: "DELETE" });
      setItems((xs) => xs?.filter((x) => x.id !== s.id) ?? null);
      toast("success", "Strategy deleted");
    } catch (e) {
      toast("error", (e as Error).message);
    } finally {
      setConfirm(null);
    }
  };

  const list = items?.filter((s) => filter === "all" || (filter === "public" ? s.isPublic : !s.isPublic));

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex-1">
          <h1 className="text-3xl font-semibold tracking-tight text-ink">My strategies</h1>
          <p className="mt-1.5 text-[14.5px] text-ink-2">Everything you&apos;ve saved from the Strategy Lab. Publish the ones you&apos;re proud of.</p>
        </div>
        <ButtonLink href="/lab" variant="primary">
          <Plus className="size-4" /> New strategy
        </ButtonLink>
      </div>
      <Segmented
        className="mt-6"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: `All${items ? ` (${items.length})` : ""}` },
          { value: "public", label: "Public" },
          { value: "private", label: "Private" },
        ]}
      />
      <div className="mt-5">
        {!list ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }, (_, k) => (
              <Skeleton key={k} className="h-24 rounded-2xl" />
            ))}
          </div>
        ) : list.length === 0 ? (
          <Card className="p-10">
            <Empty
              title="Nothing here yet"
              action={
                <ButtonLink href="/lab?templates=1" variant="primary">
                  Start from a template
                </ButtonLink>
              }
            >
              Build a strategy in the Lab, run it, and hit Save.
            </Empty>
          </Card>
        ) : (
          <div className="space-y-3">
            {list.map((s) => (
              <Card key={s.id} className="flex flex-col gap-4 p-4 transition-colors hover:border-line-strong sm:flex-row sm:items-center">
                <Link href={`/lab/${s.id}`} className="flex min-w-0 flex-1 items-center gap-4">
                  <span className={cn("grid size-10 shrink-0 place-items-center rounded-xl", s.kind === "code" ? "bg-[#3987e5]/15 text-[#6fb8ff]" : "bg-accent/15 text-accent")}>
                    {s.kind === "code" ? <Code2 className="size-5" /> : <Workflow className="size-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-[15px] font-semibold text-ink">{s.name}</span>
                      {s.isPublic ? (
                        <Badge tone="accent">
                          <Globe className="size-3" /> Public
                        </Badge>
                      ) : (
                        <Badge>
                          <Lock className="size-3" /> Private
                        </Badge>
                      )}
                    </div>
                    <div className="num mt-0.5 text-[12.5px] text-ink-3">
                      {s.market.symbol} · {s.market.interval} · updated {fmtAgo(s.updatedAt)}
                      {s.isPublic && ` · ${s.likes} likes · ${s.forks} forks`}
                    </div>
                  </div>
                </Link>
                <div className="hidden w-40 md:block">{s.sparkline && <Sparkline values={s.sparkline} height={40} />}</div>
                {s.stats ? (
                  <div className="num flex items-center gap-5 text-[12.5px]">
                    <div>
                      <div className="text-ink-3">CAGR</div>
                      <div className={cn("font-semibold", tone(s.stats.cagr))}>{fmtPct(s.stats.cagr, 1)}</div>
                    </div>
                    <div>
                      <div className="text-ink-3">Sharpe</div>
                      <div className="font-semibold text-ink">{fmtNum(s.stats.sharpe)}</div>
                    </div>
                    <div>
                      <div className="text-ink-3">Max DD</div>
                      <div className="font-semibold text-bad/90">{fmtPct(-s.stats.maxDrawdown, 0)}</div>
                    </div>
                    <GradeBadge grade={s.stats.grade} size="sm" />
                  </div>
                ) : (
                  <span className="text-[12.5px] text-ink-3">Not backtested</span>
                )}
                <div className="relative">
                  <button onClick={() => setMenu(menu === s.id ? null : s.id)} className="rounded-lg p-2 text-ink-3 hover:bg-white/5 hover:text-ink" aria-label="Actions">
                    <MoreHorizontal className="size-4" />
                  </button>
                  {menu === s.id && (
                    <div className="animate-fade-up absolute right-0 top-10 z-30 w-48 rounded-xl border border-line-strong bg-surface-2 p-1.5 shadow-2xl">
                      <button onClick={() => setPublic(s, !s.isPublic)} className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-ink-2 hover:bg-white/5 hover:text-ink">
                        {s.isPublic ? <Lock className="size-4" /> : <Globe className="size-4" />} {s.isPublic ? "Make private" : "Publish"}
                      </button>
                      {s.isPublic && (
                        <Link href={`/community/${s.id}`} className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-ink-2 hover:bg-white/5 hover:text-ink">
                          <ExternalLink className="size-4" /> View public page
                        </Link>
                      )}
                      <button
                        onClick={() => {
                          setMenu(null);
                          setConfirm(s);
                        }}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] text-bad hover:bg-bad/10"
                      >
                        <Trash2 className="size-4" /> Delete
                      </button>
                    </div>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
      <Modal open={!!confirm} onClose={() => setConfirm(null)} title="Delete strategy?">
        <p className="text-[14px] text-ink-2">
          “{confirm?.name}” will be permanently deleted{confirm?.isPublic ? " and removed from the Community" : ""}. Forks made by others are kept.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="ghost" onClick={() => setConfirm(null)}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => confirm && remove(confirm)}>
            Delete
          </Button>
        </div>
      </Modal>
    </div>
  );
}
