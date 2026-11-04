"use client";

import Link from "next/link";
import { useState } from "react";
import { Activity, ArrowLeft, ArrowRight, Check, CheckCircle2, Circle, Code2, FlaskConical, Landmark, ShieldCheck, Target, type LucideIcon } from "lucide-react";
import { useProgress } from "@/lib/client/progress";
import { cn } from "@/lib/format";
import { Button, useToast } from "../ui";

export const COURSE_ICONS: Record<string, LucideIcon> = {
  landmark: Landmark,
  activity: Activity,
  target: Target,
  "flask-conical": FlaskConical,
  code: Code2,
  "shield-check": ShieldCheck,
};

export function CourseIcon({ name, className }: { name: string; className?: string }) {
  const I = COURSE_ICONS[name] ?? Landmark;
  return <I className={className} />;
}

/** "3 / 7 complete" with a bar — renders nothing for signed-out visitors. */
export function CourseProgress({ keys, className }: { keys: string[]; className?: string }) {
  const { progress } = useProgress();
  if (!progress?.signedIn) return null;
  const done = keys.filter((k) => progress.lessons[k]).length;
  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-3">
        <div className="h-full rounded-full bg-gradient-to-r from-accent to-accent-2 transition-all" style={{ width: `${(done / Math.max(1, keys.length)) * 100}%` }} />
      </div>
      <span className="num shrink-0 text-[12px] text-ink-3">
        {done}/{keys.length}
      </span>
    </div>
  );
}

export function LessonStatus({ lessonKey }: { lessonKey: string }) {
  const { progress } = useProgress();
  const done = !!progress?.lessons[lessonKey];
  return done ? <CheckCircle2 className="size-[18px] shrink-0 text-good" /> : <Circle className="size-[18px] shrink-0 text-ink-3/60" />;
}

export function LessonNavList({ lessons, current }: { lessons: { key: string; title: string; href: string; minutes: number }[]; current: string }) {
  const { progress } = useProgress();
  return (
    <ol className="space-y-0.5">
      {lessons.map((l, k) => {
        const done = !!progress?.lessons[l.key];
        const active = l.key === current;
        return (
          <li key={l.key}>
            <Link
              href={l.href}
              className={cn("flex items-start gap-2.5 rounded-lg px-2.5 py-2 text-[13px] leading-snug transition-colors", active ? "bg-white/[0.06] text-ink" : "text-ink-2 hover:bg-white/[0.03] hover:text-ink")}
            >
              <span
                className={cn(
                  "num mt-px grid size-5 shrink-0 place-items-center rounded-full text-[10.5px] font-semibold",
                  done ? "bg-good/20 text-good" : active ? "bg-accent/25 text-[#c4bbff]" : "bg-surface-3 text-ink-3",
                )}
              >
                {done ? <Check className="size-3" /> : k + 1}
              </span>
              <span className="min-w-0 flex-1">{l.title}</span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

export function LessonFooter({
  lessonKey,
  prev,
  next,
}: {
  lessonKey: string;
  prev: { href: string; title: string } | null;
  next: { href: string; title: string } | null;
}) {
  const { progress, completeLesson, signedIn } = useProgress();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const done = !!progress?.lessons[lessonKey];
  return (
    <div className="mt-14 space-y-6">
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface/50 p-5">
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-semibold text-ink">{done ? "Lesson complete" : "Finished reading?"}</div>
          <div className="text-[13px] text-ink-3">{signedIn ? (done ? "It counts toward your roadmap." : "Mark it complete to track your roadmap progress.") : "Create a free account to track progress across the Academy."}</div>
        </div>
        {signedIn ? (
          <Button
            variant={done ? "secondary" : "primary"}
            loading={busy}
            disabled={done}
            onClick={async () => {
              setBusy(true);
              try {
                await completeLesson(lessonKey);
                toast("success", "Lesson marked complete");
              } catch (e) {
                toast("error", (e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            {done ? (
              <>
                <CheckCircle2 className="size-4 text-good" /> Completed
              </>
            ) : (
              "Mark complete"
            )}
          </Button>
        ) : (
          <Link href="/signup" className="text-[13.5px] font-medium text-accent hover:underline">
            Sign up free →
          </Link>
        )}
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {prev ? (
          <Link href={prev.href} className="group rounded-2xl border border-line p-4 hover:border-line-strong hover:bg-white/[0.02]">
            <div className="flex items-center gap-1.5 text-[12px] text-ink-3">
              <ArrowLeft className="size-3.5" /> Previous
            </div>
            <div className="mt-1 text-[14px] font-medium text-ink-2 group-hover:text-ink">{prev.title}</div>
          </Link>
        ) : (
          <span />
        )}
        {next && (
          <Link href={next.href} className="group rounded-2xl border border-line p-4 text-right hover:border-accent/40 hover:bg-white/[0.02]">
            <div className="flex items-center justify-end gap-1.5 text-[12px] text-ink-3">
              Next <ArrowRight className="size-3.5" />
            </div>
            <div className="mt-1 text-[14px] font-medium text-ink-2 group-hover:text-ink">{next.title}</div>
          </Link>
        )}
      </div>
    </div>
  );
}
