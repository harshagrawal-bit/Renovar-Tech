import { NextResponse, type NextRequest } from "next/server";
import { assertSameOrigin, createSession, createUser, HttpError, rateLimit } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { handler, readJson } from "@/lib/server/http";

export const POST = handler(async (req: NextRequest) => {
  assertSameOrigin(req);
  rateLimit(`signup:${req.headers.get("x-forwarded-for") ?? "local"}`, 10, 3600_000);
  const body = await readJson<{ email?: string; username?: string; name?: string; password?: string }>(req);
  const email = (body.email ?? "").trim().toLowerCase();
  const username = (body.username ?? "").trim().toLowerCase();
  const name = (body.name ?? "").trim().slice(0, 60) || username;
  const password = body.password ?? "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) throw new HttpError(400, "Enter a valid email address.");
  if (!/^[a-z0-9_]{3,20}$/.test(username)) throw new HttpError(400, "Username: 3–20 characters, letters, numbers or underscores.");
  if (password.length < 8 || password.length > 200) throw new HttpError(400, "Password must be at least 8 characters.");
  const taken = db().prepare("SELECT email, username FROM users WHERE email = ? OR username = ?").get(email, username) as { email: string } | undefined;
  if (taken) throw new HttpError(409, taken.email === email ? "An account with this email already exists." : "That username is taken.");
  const user = await createUser({ email, username, name, password });
  await createSession(user.id);
  return NextResponse.json({ user });
});
