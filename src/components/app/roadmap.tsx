"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ArrowRight, BookOpen, Check, CheckCircle2, Circle, Clock, FlaskConical, Map, RotateCcw, Sparkles } from "lucide-react";
import { api } from "@/lib/client/api";
import { useProgress, type Progress } from "@/lib/client/progress";
import { cn } from "@/lib/format";
import { pickTrack, TRACKS, weeksEstimate, type Answers, type Track, type TrackId } from "@/lib/roadmap";
import { Badge, Button, ButtonLink, Card, Segmented, Skeleton, useToast } from "../ui";

export type LessonIndex = Record<string, { title: string; minutes: number; course: string; courseTitle: string }>;

const LOCAL_KEY = "rq_roadmap_answers";

export interface NextStep {
  kind: "lesson" | "milestone";
  title: string;
  href: string;
  detail: string;
}

export function trackProgress(track: Track, p: Progress | null, index: LessonIndex) {
  const lessons = track.stages.flatMap((s) => s.lessons);
  const milestones = track.stages.flatMap((s) => s.milestones);
  const lessonDone = (k: string) => !!p?.lessons[k];
  const msDone = (k: string) => !!p?.events.includes(k);
  const done = lessons.filter(lessonDone).length + milestones.filter((m) => msDone(m.key)).length;
  const total = lessons.length + milestones.length;
  let next: NextStep | null = null;
  for (const s of track.stages) {
    const l = s.lessons.find((k) => !lessonDone(k));
    if (l) {
      next = { kind: "lesson", title: index[l]?.title ?? l, href: `/learn/${l}`, detail: `${s.title} · ${index[l]?.minutes ?? 10} min lesson` };
      break;
    }
    const m = s.milestones.find((x) => !msDone(x.key));
    if (m) {
      next = { kind: "milestone", title: m.title, href: m.href, detail: `${s.title} · hands-on` };
      break;
    }
  }
  return { done, total, pct: Math.round((done / Math.max(1, total)) * 100), next, lessonDone, msDone };
}

const Q: { key: keyof Omit<Answers, "markets">; title: string; options: { value: string; label: string; hint: string }[] }[] = [
  {
    key: "experience",
    title: "How much trading experience do you have?",
    options: [
      { value: "new", label: "I'm new", hint: "Candles, orders and indicators are new to me" },
      { value: "some", label: "Some", hint: "I've traded or used indicators on charts" },
      { value: "experienced", label: "Experienced", hint: "I trade actively or have built systems" },
    ],
  },
  {
    key: "coding",
    title: "How comfortable are you with code?",
    options: [
      { value: "none", label: "No code", hint: "I'd rather build visually or in plain English" },
      { value: "some", label: "A little", hint: "I can read and tweak simple scripts" },
      { value: "fluent", label: "Fluent", hint: "JavaScript / Python don't scare me" },
    ],
  },
  {
    key: "goal",
    title: "What do you want most right now?",
    options: [
      { value: "learn", label: "Understand the craft", hint: "Learn how algorithmic trading really works" },
      { value: "build", label: "Build my first bot", hint: "Turn an idea into a tested strategy" },
      { value: "validate", label: "Validate my ideas", hint: "Stress-test strategies like a professional" },
      { value: "share", label: "Share & collaborate", hint: "Publish bots and learn from others" },
    ],
  },
  {
    key: "hours",
    title: "How much time can you give it each week?",
    options: [
      { value: "1-2", label: "1–2 hours", hint: "A lesson or two on weekends" },
      { value: "3-5", label: "3–5 hours", hint: "Steady progress" },
      { value: "6+", label: "6+ hours", hint: "I'm all in" },
    ],
  },
];

const MARKETS = [
  { value: "us", label: "US stocks", href: "/lab?symbol=SPY&source=yahoo" },
  { value: "india", label: "Indian stocks", href: "/lab?symbol=%5ENSEI&source=yahoo" },
  { value: "crypto", label: "Crypto", href: "/lab?symbol=BTCUSDT&source=binance" },
  { value: "forex", label: "Forex", href: "/lab?symbol=EURUSD%3DX&source=yahoo" },
  { value: "commodities", label: "Commodities", href: "/lab?symbol=GC%3DF&source=yahoo" },
];

function Questionnaire({ initial, onDone }: { initial: Answers | null; onDone: (a: Answers) => void }) {
  const [a, setA] = useState<Partial<Answers>>(initial ?? { markets: [] });
  const [step, setStep] = useState(0);
  const total = Q.length + 1;
  const q = Q[step];
  const complete = Q.every((x) => a[x.key]) && (a.markets?.length ?? 0) > 0;

  return (
    <Card className="mx-auto max-w-2xl overflow-hidden">
      <div className="h-1 bg-surface-3">
        <div className="h-full bg-gradient-to-r from-accent to-accent-2 transition-all" style={{ width: `${((step + 1) / total) * 100}%` }} />
      </div>
      <div className="p-6 sm:p-8">
        <div className="num text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-3">
          Question {step + 1} of {total}
        </div>
        {q ? (
          <>
            <h2 className="mt-2 text-[22px] font-semibold tracking-tight text-ink">{q.title}</h2>
            <div className="mt-6 grid gap-2.5">
              {q.options.map((o) => (
                <button
                  key={o.value}
                  onClick={() => {
                    setA({ ...a, [q.key]: o.value });
                    setTimeout(() => setStep((s) => s + 1), 140);
                  }}
                  className={cn(
                    "flex items-center gap-4 rounded-2xl border px-4 py-3.5 text-left transition-all",
                    a[q.key] === o.value ? "border-accent/60 bg-accent/10" : "border-line hover:border-line-strong hover:bg-white/[0.02]",
                  )}
                >
                  <span className={cn("grid size-5 shrink-0 place-items-center rounded-full border", a[q.key] === o.value ? "border-accent bg-accent text-[#0b0820]" : "border-line-strong")}>
                    {a[q.key] === o.value && <Check className="size-3" />}
                  </span>
                  <span>
                    <span className="block text-[15px] font-medium text-ink">{o.label}</span>
                    <span className="block text-[13px] text-ink-3">{o.hint}</span>
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <h2 className="mt-2 text-[22px] font-semibold tracking-tight text-ink">Which markets interest you?</h2>
            <p className="mt-1 text-[13.5px] text-ink-3">Pick any — all are free to test.</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {MARKETS.map((m) => {
                const on = a.markets?.includes(m.value);
                return (
                  <button
                    key={m.value}
                    onClick={() => setA({ ...a, markets: on ? a.markets!.filter((x) => x !== m.value) : [...(a.markets ?? []), m.value] })}
                    className={cn("rounded-xl border px-4 py-2.5 text-[14px] font-medium transition-colors", on ? "border-accent/60 bg-accent/10 text-ink" : "border-line text-ink-2 hover:border-line-strong")}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </>
        )}
        <div className="mt-8 flex items-center justify-between">
          <Button variant="ghost" size="sm" disabled={step === 0} onClick={() => setStep((s) => s - 1)}>
            Back
          </Button>
          {step === Q.length ? (
            <Button variant="primary" disabled={!complete} onClick={() => onDone(a as Answers)}>
              Build my roadmap <Sparkles className="size-4" />
            </Button>
          ) : (
            a[q.key] && (
              <Button variant="secondary" size="sm" onClick={() => setStep((s) => s + 1)}>
                Next
              </Button>
            )
          )}
        </div>
      </div>
    </Card>
  );
}

function subscribeStorage(onChange: () => void) {
  window.addEventListener("storage", onChange);
  return () => window.removeEventListener("storage", onChange);
}

function readLocalAnswers() {
  try {
    return localStorage.getItem(LOCAL_KEY);
  } catch {
    return null;
  }
}

export function Roadmap({ index }: { index: LessonIndex }) {
  const { progress, signedIn, refresh } = useProgress();
  const toast = useToast();
  const [chosen, setChosen] = useState<Answers | null>(null);
  const [trackChoice, setTrackChoice] = useState<TrackId | null>(null);
  const [editing, setEditing] = useState(false);
  // undefined on the server and during hydration, so the skeleton renders until the browser value is known
  const localRaw = useSyncExternalStore(subscribeStorage, readLocalAnswers, () => undefined);
  const local = useMemo(() => {
    try {
      return localRaw ? (JSON.parse(localRaw) as Answers) : null;
    } catch {
      return null;
    }
  }, [localRaw]);

  const saved = progress?.profile?.answers ?? null;
  const answers = chosen ?? saved ?? local;
  const trackId = trackChoice ?? (chosen ? pickTrack(chosen) : saved ? (progress!.profile!.track as TrackId) : local ? pickTrack(local) : null);
  const hydrated = !!progress && localRaw !== undefined;

  // Answers given before signing up are copied to the account once it exists.
  useEffect(() => {
    if (signedIn && progress && !progress.profile?.answers && local) api("/api/progress", { method: "POST", json: { type: "profile", answers: local } }).catch(() => {});
  }, [signedIn, progress, local]);

  const submit = async (a: Answers) => {
    setChosen(a);
    setTrackChoice(null);
    setEditing(false);
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(a));
    } catch {}
    if (signedIn) {
      try {
        await api("/api/progress", { method: "POST", json: { type: "profile", answers: a } });
        refresh();
      } catch (e) {
        toast("error", (e as Error).message);
      }
    }
  };

  const track = trackId ? TRACKS[trackId] : null;
  const minutes = useMemo(() => Object.fromEntries(Object.entries(index).map(([k, v]) => [k, v.minutes])), [index]);
  const tp = track ? trackProgress(track, progress, index) : null;

  if (!hydrated) return <Skeleton className="mx-auto h-96 max-w-3xl rounded-2xl" />;
  if (!track || !answers || editing) return <Questionnaire initial={answers} onDone={submit} />;

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden">
        <div className="relative p-6 sm:p-8">
          <div className="glow pointer-events-none absolute -right-20 -top-32 h-72 w-[520px]" />
          <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end">
            <div className="flex-1">
              <Badge tone="accent">
                <Map className="size-3" /> Your roadmap
              </Badge>
              <h2 className="mt-3 text-[28px] font-semibold tracking-tight text-ink">{track.title}</h2>
              <p className="mt-1.5 max-w-2xl text-[15px] text-ink-2">{track.tagline}</p>
              <div className="num mt-4 flex flex-wrap gap-x-6 gap-y-2 text-[13px] text-ink-3">
                <span className="flex items-center gap-1.5">
                  <Clock className="size-4" /> about {weeksEstimate(track, answers.hours, minutes)} weeks at {answers.hours} h/week
                </span>
                <span className="flex items-center gap-1.5">
                  <BookOpen className="size-4" /> {track.stages.reduce((n, s) => n + s.lessons.length, 0)} lessons
                </span>
                <span className="flex items-center gap-1.5">
                  <FlaskConical className="size-4" /> {track.stages.reduce((n, s) => n + s.milestones.length, 0)} hands-on milestones
                </span>
              </div>
            </div>
            <div className="w-full max-w-xs">
              <div className="flex items-baseline justify-between">
                <span className="text-[13px] text-ink-3">Progress</span>
                <span className="num text-2xl font-semibold text-ink">{tp!.pct}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-3">
                <div className="h-full rounded-full bg-gradient-to-r from-accent to-accent-2" style={{ width: `${tp!.pct}%` }} />
              </div>
              {!signedIn && (
                <p className="mt-2 text-[12px] text-warn">
                  <Link href="/signup?next=/roadmap" className="underline">
                    Create a free account
                  </Link>{" "}
                  to track progress.
                </p>
              )}
            </div>
          </div>
          {tp!.next && (
            <Link
              href={tp!.next.href}
              className="relative mt-6 flex items-center gap-4 rounded-2xl border border-accent/30 bg-accent/[0.07] p-4 transition-colors hover:border-accent/50 hover:bg-accent/[0.1]"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-accent to-accent-2 text-[#0b0820]">
                {tp!.next.kind === "lesson" ? <BookOpen className="size-5" /> : <FlaskConical className="size-5" />}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-accent">Up next</div>
                <div className="truncate text-[15px] font-semibold text-ink">{tp!.next.title}</div>
                <div className="text-[12.5px] text-ink-3">{tp!.next.detail}</div>
              </div>
              <ArrowRight className="size-5 text-accent" />
            </Link>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t border-line px-6 py-3 sm:px-8">
          <span className="text-[12.5px] text-ink-3">Switch track</span>
          <Segmented
            size="sm"
            value={track.id}
            onChange={setTrackChoice}
            options={(Object.keys(TRACKS) as TrackId[]).map((k) => ({ value: k, label: TRACKS[k].title.replace(" Track", "") }))}
          />
          <Button variant="ghost" size="sm" className="ml-auto" onClick={() => setEditing(true)}>
            <RotateCcw className="size-3.5" /> Retake questions
          </Button>
        </div>
      </Card>

      <ol className="relative space-y-4">
        <div className="absolute bottom-6 left-[23px] top-6 hidden w-px bg-line sm:block" />
        {track.stages.map((s, k) => {
          const items = s.lessons.length + s.milestones.length;
          const done = s.lessons.filter(tp!.lessonDone).length + s.milestones.filter((m) => tp!.msDone(m.key)).length;
          const complete = done === items;
          return (
            <li key={s.id} className="relative sm:pl-16">
              <span
                className={cn(
                  "num absolute left-0 top-5 z-10 hidden size-12 place-items-center rounded-2xl border text-[15px] font-semibold shadow-[0_0_0_6px_var(--bg)] sm:grid",
                  complete ? "border-good/40 bg-good/15 text-good" : done > 0 ? "border-accent/50 bg-accent/15 text-[#c4bbff]" : "border-line-strong bg-bg-elev text-ink-3",
                )}
              >
                {complete ? <Check className="size-5" /> : k + 1}
              </span>
              <Card className="p-5">
                <div className="flex flex-wrap items-start gap-3">
                  <div className="flex-1">
                    <div className="text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-3 sm:hidden">Stage {k + 1}</div>
                    <h3 className="text-[17px] font-semibold text-ink">{s.title}</h3>
                    <p className="mt-0.5 text-[13.5px] text-ink-3">{s.summary}</p>
                  </div>
                  <span className="num text-[12.5px] text-ink-3">
                    {done}/{items}
                  </span>
                </div>
                <div className="mt-4 grid gap-2 md:grid-cols-2">
                  {s.lessons.map((l) => {
                    const ok = tp!.lessonDone(l);
                    return (
                      <Link key={l} href={`/learn/${l}`} className="flex items-start gap-2.5 rounded-xl border border-line px-3 py-2.5 hover:border-line-strong hover:bg-white/[0.02]">
                        {ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-good" /> : <Circle className="mt-0.5 size-4 shrink-0 text-ink-3/60" />}
                        <span className="min-w-0">
                          <span className={cn("block text-[13.5px] leading-snug", ok ? "text-ink-3 line-through decoration-ink-3/40" : "text-ink")}>{index[l]?.title ?? l}</span>
                          <span className="block text-[11.5px] text-ink-3">
                            {index[l]?.courseTitle} · {index[l]?.minutes} min
                          </span>
                        </span>
                      </Link>
                    );
                  })}
                  {s.milestones.map((m) => {
                    const ok = tp!.msDone(m.key);
                    return (
                      <Link
                        key={m.key}
                        href={m.href}
                        className="flex items-start gap-2.5 rounded-xl border border-dashed border-accent-2/30 bg-accent-2/[0.03] px-3 py-2.5 hover:border-accent-2/50"
                      >
                        {ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-good" /> : <FlaskConical className="mt-0.5 size-4 shrink-0 text-accent-2" />}
                        <span className="min-w-0">
                          <span className={cn("block text-[13.5px] leading-snug", ok ? "text-ink-3 line-through decoration-ink-3/40" : "text-ink")}>{m.title}</span>
                          <span className="block text-[11.5px] text-ink-3">{m.description}</span>
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </Card>
            </li>
          );
        })}
      </ol>

      {answers.markets.length > 0 && (
        <Card className="flex flex-wrap items-center gap-3 p-5">
          <span className="text-[13.5px] text-ink-2">Jump into your markets:</span>
          {MARKETS.filter((m) => answers.markets.includes(m.value)).map((m) => (
            <ButtonLink key={m.value} href={m.href} size="sm" variant="secondary">
              {m.label} <ArrowRight className="size-3.5" />
            </ButtonLink>
          ))}
        </Card>
      )}
    </div>
  );
}
