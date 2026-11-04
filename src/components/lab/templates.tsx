"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Code2, Library, Workflow } from "lucide-react";
import { TEMPLATES, type StrategyTemplate } from "@/engine/templates";
import { cn } from "@/lib/format";
import { presetName } from "@/lib/markets";
import { Badge, Modal, Segmented } from "../ui";

const CATS = ["All", "Trend", "Mean reversion", "Breakout", "Momentum"] as const;
const DIFF_TONE = { Beginner: "good", Intermediate: "warn", Advanced: "bad" } as const;

export function TemplateGallery({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (t: StrategyTemplate) => void }) {
  const [cat, setCat] = useState<(typeof CATS)[number]>("All");
  const list = TEMPLATES.filter((t) => cat === "All" || t.category === cat);
  return (
    <Modal open={open} onClose={onClose} title="Start from a template" width="max-w-4xl">
      <Segmented size="sm" value={cat} onChange={setCat} options={CATS.map((c) => ({ value: c, label: c }))} />
      <div className="mt-4 grid max-h-[62vh] gap-3 overflow-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((t) => (
          <button
            key={t.id}
            onClick={() => {
              onPick(t);
              onClose();
            }}
            className="group flex flex-col rounded-2xl border border-line bg-surface/50 p-4 text-left transition-all hover:-translate-y-0.5 hover:border-accent/40 hover:bg-surface"
          >
            <div className="flex items-center gap-2">
              <span className={cn("grid size-8 place-items-center rounded-lg", t.kind === "code" ? "bg-[#3987e5]/15 text-[#6fb8ff]" : "bg-accent/15 text-accent")}>
                {t.kind === "code" ? <Code2 className="size-4" /> : <Workflow className="size-4" />}
              </span>
              <Badge tone={DIFF_TONE[t.difficulty]}>{t.difficulty}</Badge>
              <span className="ml-auto text-[11px] text-ink-3">{t.category}</span>
            </div>
            <div className="mt-3 text-[14px] font-semibold text-ink group-hover:text-white">{t.name}</div>
            <p className="mt-1 line-clamp-3 flex-1 text-[12.5px] leading-relaxed text-ink-3">{t.description}</p>
            <div className="num mt-3 text-[11.5px] text-ink-3">
              {t.market.symbol} · {presetName(t.market) ?? t.market.source} · {t.market.interval}
            </div>
          </button>
        ))}
      </div>
      <Link href="/library" onClick={onClose} className="mt-4 flex items-center gap-2 rounded-xl border border-line bg-surface/40 px-4 py-3 text-[13px] text-ink-2 hover:border-line-strong hover:text-ink">
        <Library className="size-4 text-accent-2" /> Want ideas backed by research? Browse the Research Library — turn-of-the-month, time-series momentum, Sell in May and more.
        <ArrowRight className="ml-auto size-4 shrink-0" />
      </Link>
    </Modal>
  );
}
