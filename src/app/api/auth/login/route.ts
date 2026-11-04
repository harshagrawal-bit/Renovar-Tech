import { NextResponse, type NextRequest } from "next/server";
import { assertSameOrigin, createSession, HttpError, rateLimit, toSessionUser, verifyPassword } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { handler, readJson } from "@/lib/server/http";

export const POST = handler(async (req: NextRequest) => {
  assertSameOrigin(req);
  const body = await readJson<{ login?: string; password?: string }>(req);
  const login = (body.login ?? "").trim().toLowerCase();
  rateLimit(`login:${req.headers.get("x-forwarded-for") ?? "local"}:${login}`);
  const row = db().prepare("SELECT * FROM users WHERE email = ? OR username = ?").get(login, login) as
    | { id: string; email: string; username: string; name: string; bio: string; created_at: number; password_hash: string }
    | undefined;
  if (!row || !(await verifyPassword(body.password ?? "", row.password_hash))) throw new HttpError(401, "Incorrect email/username or password.");
  await createSession(row.id);
  return NextResponse.json({ user: toSessionUser(row) });
});
