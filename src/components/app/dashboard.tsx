"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, Code2, FlaskConical, Globe, LayoutTemplate, Map, Sparkles, Users } from "lucide-react";
import { TEMPLATES } from "@/engine/templates";
import type { StrategyDTO } from "@/lib/server/strategies";
import { api } from "@/lib/client/api";
import { useProgress } from "@/lib/client/progress";
import { useSession } from "@/lib/client/session";
import { cn, fmtAgo, fmtNum, fmtPct, tone } from "@/lib/format";
import { MILESTONES, TRACKS, type TrackId } from "@/lib/roadmap";
import { Sparkline } from "../charts/svg";
import { GradeBadge } from "../report/report-view";
import { ButtonLink, Card, CardHeader, Skeleton, Stat } from "../ui";
import { trackProgress, type LessonIndex } from "./roadmap";

const ACTIONS = [
  { href: "/lab?templates=1", icon: LayoutTemplate, title: "Start from a template", d: `${TEMPLATES.length} classic strategies to modify` },
  { href: "/lab?mode=assistant", icon: Sparkles, title: "Describe an idea", d: "Plain English → testable rules" },
  { href: "/lab?template=code-ema-atr", icon: Code2, title: "Write code", d: "JavaScript strategy in a sandbox" },
  { href: "/community", icon: Users, title: "Explore bots", d: "Fork and improve public strategies" },
];

export function Dashboard({ index }: { index: LessonIndex }) {
  const { user } = useSession();
  const { progress } = useProgress();
  const [mine, setMine] = useState<StrategyDTO[] | null>(null);
  useEffect(() => {
    api<{ strategies: StrategyDTO[] }>("/api/strategies")
      .then((r) => setMine(r.strategies))
      .catch(() => setMine([]));
  }, []);

  const track = progress?.profile ? TRACKS[progress.profile.track as TrackId] : null;
  const tp = track ? trackProgress(track, progress, index) : null;
  const lessonsDone = progress ? Object.keys(progress.lessons).length : 0;
  const totalLessons = Object.keys(index).length;
  const firstUnread = Object.keys(index).find((k) => !progress?.lessons[k]);
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <div className="mx-auto w-full max-w-[1300px] px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex-1">
          <h1 className="text-3xl font-semibold tracking-tight text-ink">
            {hello}, {user?.name.split(" ")[0]}
          </h1>
          <p className="mt-1.5 text-[14.5px] text-ink-2">Pick up where you left off.</p>
        </div>
        <ButtonLink href="/lab" variant="primary">
          <FlaskConical className="size-4" /> Open Strategy Lab
        </ButtonLink>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Lessons completed" value={progress ? `${lessonsDone}` : "—"} sub={`of ${totalLessons}`} />
        <Stat label="Strategies saved" value={mine ? mine.length : "—"} />
        <Stat label="Public bots" value={mine ? mine.filter((s) => s.isPublic).length : "—"} sub={mine ? `${mine.reduce((n, s) => n + s.likes, 0)} likes received` : undefined} />
        <Stat label="Milestones" value={progress ? progress.events.filter((e) => MILESTONES[e]).length : "—"} sub={`of ${Object.keys(MILESTONES).length}`} />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.3fr_1fr]">
        <Card className="overflow-hidden">
          {!progress ? (
            <Skeleton className="m-5 h-40" />
          ) : track && tp ? (
            <div className="p-5">
              <div className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-accent">
                    <Map className="size-3.5" /> {track.title}
                  </div>
                  <div className="num mt-1 text-[28px] font-semibold text-ink">{tp.pct}% complete</div>
                </div>
                <Link href="/roadmap" className="text-[13px] font-medium text-ink-2 hover:text-ink">
                  Full roadmap →
                </Link>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface-3">
                <div className="h-full rounded-full bg-gradient-to-r from-accent to-accent-2" style={{ width: `${tp.pct}%` }} />
              </div>
              {tp.next && (
                <Link href={tp.next.href} className="mt-5 flex items-center gap-4 rounded-2xl border border-line bg-surface/50 p-4 hover:border-accent/40">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-accent to-accent-2 text-[#0b0820]">
                    {tp.next.kind === "lesson" ? <BookOpen className="size-5" /> : <FlaskConical className="size-5" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11.5px] text-ink-3">Up next · {tp.next.detail}</div>
                    <div className="truncate text-[15px] font-semibold text-ink">{tp.next.title}</div>
                  </div>
                  <ArrowRight className="size-5 text-accent" />
                </Link>
              )}
            </div>
          ) : (
            <div className="flex h-full flex-col justify-center p-6">
              <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.1em] text-accent">
                <Map className="size-3.5" /> Roadmap
              </div>
              <div className="mt-2 text-[20px] font-semibold text-ink">Get a personal learning path</div>
              <p className="mt-1 text-[14px] text-ink-2">Five quick questions → a sequence of lessons and hands-on milestones that fits you.</p>
              <div className="mt-4 flex gap-2">
                <ButtonLink href="/roadmap" variant="primary" size="sm">
                  Build my roadmap
                </ButtonLink>
                {firstUnread && (
                  <ButtonLink href={`/learn/${firstUnread}`} variant="ghost" size="sm">
                    Or start lesson one
                  </ButtonLink>
                )}
              </div>
            </div>
          )}
        </Card>

        <div className="grid grid-cols-2 gap-3">
          {ACTIONS.map((a) => (
            <Link key={a.href} href={a.href} className="group rounded-2xl border border-line bg-surface/40 p-4 transition-all hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface/70">
              <a.icon className="size-5 text-accent" />
              <div className="mt-3 text-[14px] font-semibold text-ink">{a.title}</div>
              <div className="mt-0.5 text-[12.5px] text-ink-3">{a.d}</div>
            </Link>
          ))}
        </div>
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Recent strategies"
          action={
            <Link href="/strategies" className="text-[13px] font-medium text-ink-2 hover:text-ink">
              View all →
            </Link>
          }
        />
        <div className="p-5 pt-3">
          {!mine ? (
            <Skeleton className="h-32" />
          ) : mine.length === 0 ? (
            <p className="py-6 text-center text-[13.5px] text-ink-3">
              No saved strategies yet.{" "}
              <Link href="/lab?templates=1" className="text-accent hover:underline">
                Start from a template
              </Link>
              .
            </p>
          ) : (
            <div className="divide-y divide-line">
              {mine.slice(0, 5).map((s) => (
                <Link key={s.id} href={`/lab/${s.id}`} className="flex items-center gap-4 py-3 hover:bg-white/[0.015]">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 truncate text-[14px] font-medium text-ink">
                      {s.name} {s.isPublic && <Globe className="size-3.5 text-accent" />}
                    </div>
                    <div className="num text-[12px] text-ink-3">
                      {s.market.symbol} · {s.market.interval} · {fmtAgo(s.updatedAt)}
                    </div>
                  </div>
                  <div className="hidden w-32 sm:block">{s.sparkline && <Sparkline values={s.sparkline} height={32} />}</div>
                  {s.stats && (
                    <>
                      <div className="num hidden w-20 text-right text-[12.5px] md:block">
                        <div className="text-ink-3">CAGR</div>
                        <div className={cn("font-semibold", tone(s.stats.cagr))}>{fmtPct(s.stats.cagr, 1)}</div>
                      </div>
                      <div className="num hidden w-16 text-right text-[12.5px] md:block">
                        <div className="text-ink-3">Sharpe</div>
                        <div className="font-semibold text-ink">{fmtNum(s.stats.sharpe)}</div>
                      </div>
                      <GradeBadge grade={s.stats.grade} size="sm" />
                    </>
                  )}
                </Link>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
