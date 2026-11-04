import { NextResponse, type NextRequest } from "next/server";
import type { Interval, Source } from "@/engine/types";
import { handler } from "@/lib/server/http";
import { getHistory } from "@/lib/server/market";

export const GET = handler(async (req: NextRequest) => {
  const p = req.nextUrl.searchParams;
  const hist = await getHistory((p.get("source") ?? "yahoo") as Source, p.get("symbol") ?? "", (p.get("interval") ?? "1d") as Interval);
  return NextResponse.json(hist, { headers: { "Cache-Control": "private, max-age=60" } });
});
