import { NextResponse, type NextRequest } from "next/server";
import { assertSameOrigin, requireUser } from "@/lib/server/auth";
import { handler, readJson } from "@/lib/server/http";
import { createStrategy, listMine, type StrategyInput } from "@/lib/server/strategies";

export const GET = handler(async () => NextResponse.json({ strategies: listMine(await requireUser()) }));

export const POST = handler(async (req: NextRequest) => {
  assertSameOrigin(req);
  const user = await requireUser();
  const strategy = await createStrategy(user, await readJson<StrategyInput>(req));
  return NextResponse.json({ strategy }, { status: 201 });
});
