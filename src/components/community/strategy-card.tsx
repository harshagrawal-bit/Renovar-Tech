"use client";

import Link from "next/link";
import { BadgeCheck, Code2, Eye, GitFork, Heart, Workflow } from "lucide-react";
import type { StrategyDTO } from "@/lib/server/strategies";
import { cn, fmtAgo, fmtNum, fmtPct, tone } from "@/lib/format";
import { presetName } from "@/lib/markets";
import { Sparkline } from "../charts/svg";
import { GradeBadge } from "../report/report-view";
import { Badge } from "../ui";

export function StrategyCard({ s, href, showAuthor = true }: { s: StrategyDTO; href?: string; showAuthor?: boolean }) {
  const st = s.stats;
  return (
    <Link
      href={href ?? `/community/${s.id}`}
      className="group flex flex-col rounded-2xl border border-line bg-surface/50 p-4 transition-all hover:-translate-y-0.5 hover:border-line-strong hover:bg-surface/80 hover:shadow-[0_20px_60px_-30px_rgb(139_124_255/0.45)]"
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            {s.kind === "code" ? <Code2 className="size-3.5 shrink-0 text-[#6fb8ff]" /> : <Workflow className="size-3.5 shrink-0 text-accent" />}
            <h3 className="truncate text-[15px] font-semibold text-ink group-hover:text-white">{s.name}</h3>
          </div>
          <div className="mt-1 flex items-center gap-1.5 truncate text-[12px] text-ink-3">
            {showAuthor && <span className="text-ink-2">@{s.author.username}</span>}
            {showAuthor && <span>·</span>}
            <span className="num">
              {s.market.symbol} {s.market.interval}
            </span>
            <span className="truncate">· {presetName(s.market) ?? s.market.source}</span>
          </div>
        </div>
        {st && <GradeBadge grade={st.grade} size="sm" />}
      </div>

      <div className="mt-3 h-14">{s.sparkline && s.sparkline.length > 1 ? <Sparkline values={s.sparkline} height={56} /> : <div className="grid h-full place-items-center rounded-lg border border-dashed border-line text-[11.5px] text-ink-3">No backtest yet</div>}</div>

      {st ? (
        <div className="num mt-3 grid grid-cols-4 gap-2 text-center">
          {[
            { l: "CAGR", v: fmtPct(st.cagr, 1), c: tone(st.cagr) },
            { l: "Sharpe", v: fmtNum(st.sharpe), c: "text-ink" },
            { l: "Max DD", v: fmtPct(-st.maxDrawdown, 0), c: "text-bad/90" },
            { l: "Trades", v: String(st.trades), c: "text-ink" },
          ].map((x) => (
            <div key={x.l} className="rounded-lg bg-white/[0.025] py-1.5">
              <div className="text-[10px] uppercase tracking-[0.08em] text-ink-3">{x.l}</div>
              <div className={cn("text-[13px] font-semibold", x.c)}>{x.v}</div>
            </div>
          ))}
        </div>
      ) : null}

      {s.description && <p className="mt-3 line-clamp-2 text-[12.5px] leading-relaxed text-ink-2">{s.description}</p>}

      <div className="mt-auto flex items-center gap-3 pt-3 text-[12px] text-ink-3">
        {st && (st.verified ? (
          <span className="flex items-center gap-1 text-accent-2" title="Results re-computed on our server">
            <BadgeCheck className="size-3.5" /> Verified
          </span>
        ) : (
          <span title="Code strategies run in your browser; stats are reported by the author">Self-reported</span>
        ))}
        {s.tags.slice(0, 2).map((t) => (
          <Badge key={t}>{t}</Badge>
        ))}
        <span className="ml-auto flex items-center gap-3">
          <span className={cn("flex items-center gap-1", s.likedByMe && "text-[#ff7a9a]")}>
            <Heart className={cn("size-3.5", s.likedByMe && "fill-current")} /> {s.likes}
          </span>
          <span className="flex items-center gap-1">
            <GitFork className="size-3.5" /> {s.forks}
          </span>
          <span className="hidden items-center gap-1 sm:flex">
            <Eye className="size-3.5" /> {s.views}
          </span>
        </span>
      </div>
      <div className="mt-2 text-[11px] text-ink-3">{s.isPublic && s.publishedAt ? `Published ${fmtAgo(s.publishedAt)}` : `Updated ${fmtAgo(s.updatedAt)}`}</div>
    </Link>
  );
}
