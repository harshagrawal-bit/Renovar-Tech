import { NextResponse, type NextRequest } from "next/server";
import { assertSameOrigin, currentUser, HttpError, requireUser } from "@/lib/server/auth";
import { db, json, now } from "@/lib/server/db";
import { handler, readJson } from "@/lib/server/http";
import { recordEvent } from "@/lib/server/strategies";
import { MILESTONES, pickTrack, type Answers } from "@/lib/roadmap";

export const GET = handler(async () => {
  const user = await currentUser();
  if (!user) return NextResponse.json({ signedIn: false, lessons: {}, events: [], profile: null });
  const lessons = db().prepare("SELECT lesson_key, quiz_score, completed_at FROM lesson_progress WHERE user_id = ?").all(user.id) as Array<{
    lesson_key: string;
    quiz_score: number | null;
    completed_at: number;
  }>;
  const events = db().prepare("SELECT key FROM user_events WHERE user_id = ?").all(user.id) as Array<{ key: string }>;
  const profile = db().prepare("SELECT answers, track, updated_at FROM profiles WHERE user_id = ?").get(user.id) as
    | { answers: string; track: string; updated_at: number }
    | undefined;
  return NextResponse.json({
    signedIn: true,
    lessons: Object.fromEntries(lessons.map((l) => [l.lesson_key, { score: l.quiz_score, at: l.completed_at }])),
    events: events.map((e) => e.key),
    profile: profile ? { answers: json<Answers | null>(profile.answers, null), track: profile.track, updatedAt: profile.updated_at } : null,
  });
});

type Body =
  | { type: "lesson"; key: string; score?: number | null }
  | { type: "event"; key: string }
  | { type: "profile"; answers: Answers };

export const POST = handler(async (req: NextRequest) => {
  assertSameOrigin(req);
  const body = await readJson<Body>(req);
  // Milestone pings fire from the Lab for everyone; signed-out visitors simply aren't tracked.
  if (body.type === "event" && !(await currentUser())) return NextResponse.json({ ok: false });
  const user = await requireUser();
  if (body.type === "lesson") {
    if (!/^[a-z0-9-]+\/[a-z0-9-]+$/.test(body.key ?? "")) throw new HttpError(400, "Invalid lesson.");
    const score = typeof body.score === "number" ? Math.max(0, Math.min(1, body.score)) : null;
    db()
      .prepare(
        `INSERT INTO lesson_progress (user_id, lesson_key, quiz_score, completed_at) VALUES (?, ?, ?, ?)
         ON CONFLICT(user_id, lesson_key) DO UPDATE SET quiz_score = MAX(COALESCE(quiz_score, 0), COALESCE(excluded.quiz_score, 0))`,
      )
      .run(user.id, body.key, score, now());
  } else if (body.type === "event") {
    if (!MILESTONES[body.key]) throw new HttpError(400, "Unknown milestone.");
    recordEvent(user.id, body.key);
  } else if (body.type === "profile") {
    const a = body.answers;
    if (!a || typeof a !== "object") throw new HttpError(400, "Invalid answers.");
    const track = pickTrack(a);
    db()
      .prepare("INSERT INTO profiles (user_id, answers, track, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id) DO UPDATE SET answers = excluded.answers, track = excluded.track, updated_at = excluded.updated_at")
      .run(user.id, JSON.stringify(a), track, now());
    return NextResponse.json({ ok: true, track });
  } else {
    throw new HttpError(400, "Unknown progress type.");
  }
  return NextResponse.json({ ok: true });
});
