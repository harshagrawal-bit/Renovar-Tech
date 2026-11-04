import { NextResponse, type NextRequest } from "next/server";
import { currentUser, HttpError } from "@/lib/server/auth";
import { db } from "@/lib/server/db";
import { handler } from "@/lib/server/http";
import { listPublic } from "@/lib/server/strategies";

export const GET = handler(async (_req: NextRequest, { params }: { params: Promise<{ username: string }> }) => {
  const { username } = await params;
  const user = db().prepare("SELECT username, name, bio, created_at FROM users WHERE username = ?").get(username.toLowerCase()) as
    | { username: string; name: string; bio: string; created_at: number }
    | undefined;
  if (!user) throw new HttpError(404, "User not found.");
  const strategies = listPublic({ sort: "new", username: user.username, limit: 60 }, await currentUser());
  return NextResponse.json({ user: { username: user.username, name: user.name, bio: user.bio, createdAt: user.created_at }, strategies });
});
