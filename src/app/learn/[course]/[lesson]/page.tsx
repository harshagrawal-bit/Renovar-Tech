import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Clock } from "lucide-react";
import { headingsOf, LessonMarkdown } from "@/components/academy/markdown";
import { LessonFooter, LessonNavList } from "@/components/academy/progress-ui";
import { getCourse, getCourses, getLesson } from "@/lib/server/content";

export function generateStaticParams() {
  return getCourses().flatMap((c) => c.lessons.map((l) => ({ course: c.slug, lesson: l.slug })));
}

export async function generateMetadata({ params }: PageProps<"/learn/[course]/[lesson]">): Promise<Metadata> {
  const { course, lesson } = await params;
  const l = getLesson(course, lesson);
  return l ? { title: l.title, description: l.summary } : {};
}

export default async function LessonPage({ params }: PageProps<"/learn/[course]/[lesson]">) {
  const { course: courseSlug, lesson: lessonSlug } = await params;
  const lesson = getLesson(courseSlug, lessonSlug);
  const course = getCourse(courseSlug);
  if (!lesson || !course) notFound();
  const toc = headingsOf(lesson.body);
  const href = (l: { course: string; slug: string }) => `/learn/${l.course}/${l.slug}`;

  return (
    <div className="mx-auto grid w-full max-w-[1440px] gap-10 px-4 py-10 sm:px-6 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[260px_minmax(0,1fr)_220px]">
      <aside className="hidden lg:block">
        <div className="sticky top-24">
          <Link href={`/learn/${course.slug}`} className="block rounded-xl px-2.5 text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-3 hover:text-ink">
            {course.title}
          </Link>
          <div className="mt-3 max-h-[calc(100vh-9rem)] overflow-y-auto pr-1">
            <LessonNavList current={lesson.key} lessons={course.lessons.map((l) => ({ key: l.key, title: l.title, href: href(l), minutes: l.minutes }))} />
          </div>
        </div>
      </aside>

      <article className="mx-auto w-full max-w-[760px] min-w-0">
        <nav className="flex flex-wrap items-center gap-1.5 text-[13px] text-ink-3">
          <Link href="/learn" className="hover:text-ink">
            Academy
          </Link>
          <ChevronRight className="size-3.5" />
          <Link href={`/learn/${course.slug}`} className="hover:text-ink">
            {course.title}
          </Link>
        </nav>
        <header className="mt-6 border-b border-line pb-8">
          <div className="num flex items-center gap-3 text-[12.5px] text-ink-3">
            <span>
              Lesson {lesson.index + 1} of {course.lessons.length}
            </span>
            <span className="flex items-center gap-1">
              <Clock className="size-3.5" /> {lesson.minutes} min read
            </span>
          </div>
          <h1 className="mt-3 text-[32px] font-semibold leading-tight tracking-tight text-ink sm:text-[38px]">{lesson.title}</h1>
          <p className="mt-3 text-[17px] leading-relaxed text-ink-2">{lesson.summary}</p>
        </header>
        <div className="mt-8">
          <LessonMarkdown source={lesson.body} />
        </div>
        <LessonFooter
          lessonKey={lesson.key}
          prev={lesson.prev ? { href: href(lesson.prev), title: lesson.prev.title } : null}
          next={lesson.next ? { href: href(lesson.next), title: lesson.next.title } : null}
        />
      </article>

      <aside className="hidden xl:block">
        {toc.length > 1 && (
          <div className="sticky top-24">
            <div className="text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-3">On this page</div>
            <ul className="mt-3 space-y-2 border-l border-line">
              {toc.map((h) => (
                <li key={h.id}>
                  <a href={`#${h.id}`} className="-ml-px block border-l border-transparent pl-3 text-[13px] leading-snug text-ink-3 hover:border-accent hover:text-ink">
                    {h.text}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </aside>
    </div>
  );
}
