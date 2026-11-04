import { NextResponse, type NextRequest } from "next/server";
import { assertSameOrigin, requireUser } from "@/lib/server/auth";
import { handler } from "@/lib/server/http";
import { toggleLike } from "@/lib/server/strategies";

export const POST = handler(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  assertSameOrigin(req);
  const { id } = await params;
  return NextResponse.json(toggleLike(await requireUser(), id));
});
