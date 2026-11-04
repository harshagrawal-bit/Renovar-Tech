import { NextResponse, type NextRequest } from "next/server";
import { assertSameOrigin, currentUser, requireUser } from "@/lib/server/auth";
import { handler, readJson } from "@/lib/server/http";
import { countView, deleteStrategy, getStrategy, updateStrategy, type StrategyInput } from "@/lib/server/strategies";

type Ctx = { params: Promise<{ id: string }> };

export const GET = handler(async (req: NextRequest, { params }: Ctx) => {
  const { id } = await params;
  const strategy = getStrategy(id, await currentUser());
  if (!strategy.isOwner && req.nextUrl.searchParams.get("view") === "1") countView(id);
  return NextResponse.json({ strategy });
});

export const PATCH = handler(async (req: NextRequest, { params }: Ctx) => {
  assertSameOrigin(req);
  const { id } = await params;
  const strategy = await updateStrategy(await requireUser(), id, await readJson<StrategyInput>(req));
  return NextResponse.json({ strategy });
});

export const DELETE = handler(async (req: NextRequest, { params }: Ctx) => {
  assertSameOrigin(req);
  const { id } = await params;
  deleteStrategy(await requireUser(), id);
  return NextResponse.json({ ok: true });
});
