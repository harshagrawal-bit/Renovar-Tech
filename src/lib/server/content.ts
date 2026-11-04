import "server-only";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export interface CourseMeta {
  slug: string;
  title: string;
  subtitle: string;
  level: "Beginner" | "Intermediate" | "Advanced";
  order: number;
  icon: string;
  description: string;
  lessons: LessonMeta[];
  minutes: number;
}

export interface LessonMeta {
  course: string;
  slug: string;
  key: string;
  title: string;
  summary: string;
  minutes: number;
  index: number;
}

export interface Lesson extends LessonMeta {
  body: string;
  prev: LessonMeta | null;
  next: LessonMeta | null;
  courseTitle: string;
}

const ROOT = path.join(process.cwd(), "content", "courses");

function frontmatter(src: string): { data: Record<string, string>; body: string } {
  const m = src.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { data: {}, body: src };
  const data: Record<string, string> = {};
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([A-Za-z0-9_]+):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1).replace(/\\"/g, '"');
    data[kv[1]] = v;
  }
  return { data, body: src.slice(m[0].length) };
}

let cache: CourseMeta[] | null = null;

export function getCourses(): CourseMeta[] {
  if (cache && process.env.NODE_ENV === "production") return cache;
  const courses: CourseMeta[] = [];
  for (const dir of readdirSync(ROOT, { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    const raw = JSON.parse(readFileSync(path.join(ROOT, dir.name, "course.json"), "utf8"));
    const lessons: LessonMeta[] = (raw.lessons as string[]).map((slug, index) => {
      const { data } = frontmatter(readFileSync(path.join(ROOT, dir.name, `${slug}.md`), "utf8"));
      return {
        course: raw.slug,
        slug,
        key: `${raw.slug}/${slug}`,
        title: data.title ?? slug,
        summary: data.summary ?? "",
        minutes: Number(data.minutes) || 8,
        index,
      };
    });
    courses.push({ ...raw, lessons, minutes: lessons.reduce((s, l) => s + l.minutes, 0) });
  }
  cache = courses.sort((a, b) => a.order - b.order);
  return cache;
}

export function getCourse(slug: string): CourseMeta | null {
  return getCourses().find((c) => c.slug === slug) ?? null;
}

export function getLesson(course: string, slug: string): Lesson | null {
  const c = getCourse(course);
  const meta = c?.lessons.find((l) => l.slug === slug);
  if (!c || !meta) return null;
  const { body } = frontmatter(readFileSync(path.join(ROOT, c.slug, `${slug}.md`), "utf8"));
  const all = getCourses().flatMap((x) => x.lessons);
  const at = all.findIndex((l) => l.key === meta.key);
  return { ...meta, body, prev: all[at - 1] ?? null, next: all[at + 1] ?? null, courseTitle: c.title };
}

/** Minutes and titles by "course/lesson" key — small enough to hand to client components. */
export function lessonIndex(): Record<string, { title: string; minutes: number; course: string; courseTitle: string }> {
  const out: Record<string, { title: string; minutes: number; course: string; courseTitle: string }> = {};
  for (const c of getCourses()) for (const l of c.lessons) out[l.key] = { title: l.title, minutes: l.minutes, course: c.slug, courseTitle: c.title };
  return out;
}
