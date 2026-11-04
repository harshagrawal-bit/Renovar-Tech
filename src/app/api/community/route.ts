import { NextResponse, type NextRequest } from "next/server";
import { currentUser } from "@/lib/server/auth";
import { handler } from "@/lib/server/http";
import { listPublic, type CommunityQuery } from "@/lib/server/strategies";

const SORTS = ["trending", "top", "new", "liked"] as const;

export const GET = handler(async (req: NextRequest) => {
  const p = req.nextUrl.searchParams;
  const sort = SORTS.find((s) => s === p.get("sort")) ?? "trending";
  const kind = p.get("kind") === "code" || p.get("kind") === "visual" ? (p.get("kind") as CommunityQuery["kind"]) : undefined;
  const strategies = listPublic({ sort, kind, q: p.get("q")?.slice(0, 60) || undefined, username: p.get("user") || undefined }, await currentUser());
  return NextResponse.json({ strategies });
});
