import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ChevronRight, Clock, FlaskConical, GraduationCap } from "lucide-react";
import { CourseIcon, CourseProgress, LessonStatus } from "@/components/academy/progress-ui";
import { SiteFooter } from "@/components/site/header";
import { Badge, ButtonLink } from "@/components/ui";
import { getCourse, getCourses, getLesson } from "@/lib/server/content";

export function generateStaticParams() {
  return getCourses().map((c) => ({ course: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/learn/[course]">): Promise<Metadata> {
  const c = getCourse((await params).course);
  return c ? { title: c.title, description: c.subtitle } : {};
}

const LEVEL_TONE = { Beginner: "good", Intermediate: "warn", Advanced: "bad" } as const;

export default async function CoursePage({ params }: PageProps<"/learn/[course]">) {
  const course = getCourse((await params).course);
  if (!course) notFound();
  const all = getCourses();
  const idx = all.findIndex((c) => c.slug === course.slug);
  const nextCourse = all[idx + 1];
  const extras = course.lessons.map((l) => {
    const body = getLesson(course.slug, l.slug)?.body ?? "";
    return { labs: body.match(/```lab/g)?.length ?? 0, quiz: body.includes("```quiz") };
  });

  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div className="glow pointer-events-none absolute -top-48 left-1/3 h-[380px] w-[700px]" />
        <div className="relative mx-auto max-w-[1100px] px-4 py-12 sm:px-6 sm:py-16">
          <nav className="flex items-center gap-1.5 text-[13px] text-ink-3">
            <Link href="/learn" className="hover:text-ink">
              Academy
            </Link>
            <ChevronRight className="size-3.5" />
            <span className="text-ink-2">Course {idx + 1}</span>
          </nav>
          <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-start">
            <span className="grid size-16 shrink-0 place-items-center rounded-2xl border border-line-strong bg-bg-elev text-accent">
              <CourseIcon name={course.icon} className="size-7" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={LEVEL_TONE[course.level]}>{course.level}</Badge>
                <span className="num text-[12.5px] text-ink-3">
                  {course.lessons.length} lessons · {course.minutes} min
                </span>
              </div>
              <h1 className="mt-2 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{course.title}</h1>
              <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-ink-2">{course.description}</p>
              <CourseProgress keys={course.lessons.map((l) => l.key)} className="mt-5 max-w-md" />
              <ButtonLink href={`/learn/${course.slug}/${course.lessons[0].slug}`} variant="primary" className="mt-6">
                Start the course <ArrowRight className="size-4" />
              </ButtonLink>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto w-full max-w-[1100px] px-4 py-12 sm:px-6">
        <ol className="space-y-3">
          {course.lessons.map((l, k) => (
            <li key={l.key}>
              <Link
                href={`/learn/${course.slug}/${l.slug}`}
                className="group flex items-start gap-4 rounded-2xl border border-line bg-surface/40 p-5 transition-colors hover:border-line-strong hover:bg-surface/70"
              >
                <span className="num mt-0.5 w-6 shrink-0 text-[13px] font-semibold text-ink-3">{String(k + 1).padStart(2, "0")}</span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-[16px] font-semibold text-ink group-hover:text-white">{l.title}</h2>
                  <p className="mt-1 text-[14px] leading-relaxed text-ink-2">{l.summary}</p>
                  <div className="num mt-2.5 flex flex-wrap items-center gap-4 text-[12px] text-ink-3">
                    <span className="flex items-center gap-1.5">
                      <Clock className="size-3.5" /> {l.minutes} min
                    </span>
                    {extras[k].labs > 0 && (
                      <span className="flex items-center gap-1.5 text-accent-2/90">
                        <FlaskConical className="size-3.5" /> {extras[k].labs} lab{extras[k].labs > 1 ? "s" : ""}
                      </span>
                    )}
                    {extras[k].quiz && (
                      <span className="flex items-center gap-1.5">
                        <GraduationCap className="size-3.5" /> Quiz
                      </span>
                    )}
                  </div>
                </div>
                <LessonStatus lessonKey={l.key} />
              </Link>
            </li>
          ))}
        </ol>
        {nextCourse && (
          <Link href={`/learn/${nextCourse.slug}`} className="group mt-10 flex items-center justify-between rounded-2xl border border-dashed border-line-strong p-5 hover:border-accent/40">
            <div>
              <div className="text-[12px] text-ink-3">Up next</div>
              <div className="mt-0.5 text-[15px] font-semibold text-ink">{nextCourse.title}</div>
            </div>
            <ArrowRight className="size-5 text-ink-3 transition-transform group-hover:translate-x-1 group-hover:text-accent" />
          </Link>
        )}
      </section>
      <SiteFooter />
    </>
  );
}
