"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, CalendarDays, GitFork, Heart } from "lucide-react";
import type { StrategyDTO } from "@/lib/server/strategies";
import { api } from "@/lib/client/api";
import { StrategyCard } from "../community/strategy-card";
import { Card, Empty, Skeleton } from "../ui";

type Profile = { user: { username: string; name: string; bio: string; createdAt: number }; strategies: StrategyDTO[] };

export function PublicProfile({ username }: { username: string }) {
  const [p, setP] = useState<Profile | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<Profile>(`/api/users/${encodeURIComponent(username)}`)
      .then(setP)
      .catch((e) => setError((e as Error).message));
  }, [username]);

  if (error)
    return (
      <div className="mx-auto max-w-lg px-4 py-24">
        <Empty icon={<AlertTriangle className="size-6 text-warn" />} title="Profile not found">
          {error}
        </Empty>
      </div>
    );
  if (!p) return <Skeleton className="mx-auto my-10 h-80 w-full max-w-5xl rounded-2xl" />;
  const likes = p.strategies.reduce((n, s) => n + s.likes, 0);
  const forks = p.strategies.reduce((n, s) => n + s.forks, 0);
  return (
    <div className="mx-auto w-full max-w-[1300px] px-4 py-10 sm:px-6">
      <Card className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center">
        <span className="grid size-16 place-items-center rounded-2xl bg-gradient-to-br from-accent/80 to-accent-2/70 text-2xl font-semibold uppercase text-[#0b0820]">{p.user.name.slice(0, 1)}</span>
        <div className="flex-1">
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{p.user.name}</h1>
          <div className="text-[14px] text-ink-3">@{p.user.username}</div>
          {p.user.bio && <p className="mt-2 max-w-2xl text-[14px] text-ink-2">{p.user.bio}</p>}
        </div>
        <div className="num flex gap-6 text-[13px] text-ink-3">
          <span>
            <b className="text-ink">{p.strategies.length}</b> public bots
          </span>
          <span className="flex items-center gap-1">
            <Heart className="size-3.5" /> <b className="text-ink">{likes}</b>
          </span>
          <span className="flex items-center gap-1">
            <GitFork className="size-3.5" /> <b className="text-ink">{forks}</b>
          </span>
          <span className="hidden items-center gap-1 md:flex">
            <CalendarDays className="size-3.5" /> joined {new Date(p.user.createdAt).toLocaleDateString("en-GB", { month: "short", year: "numeric" })}
          </span>
        </div>
      </Card>
      <div className="mt-6">
        {p.strategies.length === 0 ? (
          <Card className="p-10">
            <Empty title="No public bots yet">When @{p.user.username} publishes a strategy it will show up here.</Empty>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {p.strategies.map((s) => (
              <StrategyCard key={s.id} s={s} showAuthor={false} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
