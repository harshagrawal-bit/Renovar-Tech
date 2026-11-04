"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Flame, Plus, Search, Sparkles, Star, Heart } from "lucide-react";
import type { StrategyDTO } from "@/lib/server/strategies";
import { api } from "@/lib/client/api";
import { ButtonLink, Empty, Input, Segmented, Skeleton } from "../ui";
import { StrategyCard } from "./strategy-card";

type Sort = "trending" | "top" | "new" | "liked";
type Kind = "all" | "visual" | "code";

export function Gallery() {
  const params = useSearchParams();
  const router = useRouter();
  const [sort, setSort] = useState<Sort>((["trending", "top", "new", "liked"] as const).find((s) => s === params.get("sort")) ?? "trending");
  const [kind, setKind] = useState<Kind>((params.get("kind") as Kind) || "all");
  const [q, setQ] = useState(params.get("q") ?? "");
  const [query, setQuery] = useState(q);
  const [result, setResult] = useState<{ key: string; items?: StrategyDTO[]; error?: string } | null>(null);
  const key = `${sort}|${kind}|${query}`;
  const items = result?.key === key ? (result.items ?? null) : null;
  const error = result?.key === key ? (result.error ?? null) : null;

  useEffect(() => {
    const t = setTimeout(() => setQuery(q.trim()), 300);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const sp = new URLSearchParams();
    if (sort !== "trending") sp.set("sort", sort);
    if (kind !== "all") sp.set("kind", kind);
    if (query) sp.set("q", query);
    router.replace(`/community${sp.size ? `?${sp}` : ""}`, { scroll: false });
    let alive = true;
    const k = `${sort}|${kind}|${query}`;
    api<{ strategies: StrategyDTO[] }>(`/api/community?sort=${sort}${kind !== "all" ? `&kind=${kind}` : ""}${query ? `&q=${encodeURIComponent(query)}` : ""}`)
      .then((r) => alive && setResult({ key: k, items: r.strategies }))
      .catch((e) => alive && setResult({ key: k, error: (e as Error).message }));
    return () => {
      alive = false;
    };
  }, [sort, kind, query, router]);

  return (
    <>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <Segmented
          value={sort}
          onChange={setSort}
          options={[
            { value: "trending", label: "Trending", icon: <Flame className="size-3.5" /> },
            { value: "top", label: "Top rated", icon: <Star className="size-3.5" /> },
            { value: "new", label: "Newest", icon: <Sparkles className="size-3.5" /> },
            { value: "liked", label: "Most liked", icon: <Heart className="size-3.5" /> },
          ]}
        />
        <Segmented
          value={kind}
          onChange={setKind}
          options={[
            { value: "all", label: "All" },
            { value: "visual", label: "No-code" },
            { value: "code", label: "Code" },
          ]}
        />
        <div className="relative lg:ml-auto lg:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-3" />
          <Input className="pl-9" placeholder="Search bots, symbols, tags, authors" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>

      <div className="mt-6">
        {error ? (
          <p className="text-[13.5px] text-bad">{error}</p>
        ) : !items ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }, (_, k) => (
              <Skeleton key={k} className="h-[260px] rounded-2xl" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <Empty
            title={query ? "No bots match your search" : "No public bots yet"}
            action={
              <ButtonLink href="/lab" variant="primary">
                <Plus className="size-4" /> Build and publish the first one
              </ButtonLink>
            }
          >
            Publish a strategy from the Strategy Lab and it will appear here with its verified backtest.
          </Empty>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((s) => (
              <StrategyCard key={s.id} s={s} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
