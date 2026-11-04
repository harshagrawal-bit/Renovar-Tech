import { NextResponse, type NextRequest } from "next/server";
import { handler } from "@/lib/server/http";
import { searchSymbols } from "@/lib/server/market";

export const GET = handler(async (req: NextRequest) => NextResponse.json({ results: await searchSymbols(req.nextUrl.searchParams.get("q") ?? "") }));
