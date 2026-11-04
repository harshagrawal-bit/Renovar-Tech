import { NextResponse, type NextRequest } from "next/server";
import { assertSameOrigin, destroySession } from "@/lib/server/auth";
import { handler } from "@/lib/server/http";

export const POST = handler(async (req: NextRequest) => {
  assertSameOrigin(req);
  await destroySession();
  return NextResponse.json({ ok: true });
});
