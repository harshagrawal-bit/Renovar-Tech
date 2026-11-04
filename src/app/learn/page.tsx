import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Clock, FlaskConical, GraduationCap, Map } from "lucide-react";
import { CourseIcon, CourseProgress } from "@/components/academy/progress-ui";
import { SiteFooter } from "@/components/site/header";
import { Badge, ButtonLink } from "@/components/ui";
import { getCourses, getLesson } from "@/lib/server/content";

export const metadata: Metadata = {
  title: "Academy",
  description: "A structured path from market basics to robust, tested trading algorithms — with hands-on labs in the Strategy Lab.",
};

const LEVEL_TONE = { Beginner: "good", Intermediate: "warn", Advanced: "bad" } as const;

export default function AcademyPage() {
  const courses = getCourses();
  const lessons = courses.reduce((n, c) => n + c.lessons.length, 0);
  const hours = Math.round(courses.reduce((n, c) => n + c.minutes, 0) / 60);
  const labs = courses.reduce((n, c) => n + c.lessons.reduce((m, l) => m + (getLesson(c.slug, l.slug)?.body.match(/```lab/g)?.length ?? 0), 0), 0);

  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div className="bg-grid pointer-events-none absolute inset-0 opacity-60" />
        <div className="glow pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[820px] -translate-x-1/2" />
        <div className="relative mx-auto max-w-[1200px] px-4 py-16 sm:px-6 sm:py-20">
          <Badge tone="accent">
            <GraduationCap className="size-3" /> Academy
          </Badge>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight text-ink sm:text-5xl">
            Learn algorithmic trading <span className="text-gradient">by building it.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-[17px] leading-relaxed text-ink-2">
            Six courses take you from how a candle is built to walk-forward testing. Every concept ends with a lab that opens the exact strategy in the Strategy Lab, so you test the idea on real data while you read.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <ButtonLink href={`/learn/${courses[0]?.slug ?? ""}`} variant="primary" size="lg">
              Start with lesson one <ArrowRight className="size-4" />
            </ButtonLink>
            <ButtonLink href="/roadmap" variant="secondary" size="lg">
              <Map className="size-4" /> Get a personal roadmap
            </ButtonLink>
          </div>
          <div className="num mt-10 flex flex-wrap gap-x-10 gap-y-4 text-[13px] text-ink-3">
            <span className="flex items-center gap-2">
              <BookOpen className="size-4 text-accent" /> <b className="text-ink">{lessons}</b> lessons
            </span>
            <span className="flex items-center gap-2">
              <FlaskConical className="size-4 text-accent-2" /> <b className="text-ink">{labs}</b> hands-on labs
            </span>
            <span className="flex items-center gap-2">
              <Clock className="size-4 text-ink-2" /> <b className="text-ink">~{hours}</b> hours of reading
            </span>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1200px] px-4 py-14 sm:px-6">
        <div className="relative space-y-5">
          <div className="absolute bottom-10 left-[27px] top-10 hidden w-px bg-gradient-to-b from-accent/50 via-line to-accent-2/40 md:block" />
          {courses.map((c, k) => (
            <Link
              key={c.slug}
              href={`/learn/${c.slug}`}
              className="group relative flex flex-col gap-5 rounded-2xl border border-line bg-surface/40 p-5 transition-all hover:-translate-y-0.5 hover:border-accent/35 hover:bg-surface/70 md:flex-row md:items-center md:pl-5"
            >
              <span className="relative z-10 grid size-14 shrink-0 place-items-center rounded-2xl border border-line-strong bg-bg-elev text-accent shadow-[0_0_0_6px_var(--bg)] group-hover:border-accent/50">
                <CourseIcon name={c.icon} className="size-6" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="num text-[12px] font-semibold text-ink-3">COURSE {k + 1}</span>
                  <Badge tone={LEVEL_TONE[c.level]}>{c.level}</Badge>
                </div>
                <h2 className="mt-1.5 text-[19px] font-semibold tracking-tight text-ink">{c.title}</h2>
                <p className="mt-1 text-[14px] leading-relaxed text-ink-2">{c.subtitle}</p>
                <CourseProgress keys={c.lessons.map((l) => l.key)} className="mt-3 max-w-sm" />
              </div>
              <div className="num flex shrink-0 items-center gap-6 text-[12.5px] text-ink-3 md:flex-col md:items-end md:gap-1">
                <span>{c.lessons.length} lessons</span>
                <span>{c.minutes} min</span>
                <ArrowRight className="hidden size-5 text-ink-3 transition-transform group-hover:translate-x-1 group-hover:text-accent md:block" />
              </div>
            </Link>
          ))}
        </div>
      </section>
      <SiteFooter />
    </>
  );
}
