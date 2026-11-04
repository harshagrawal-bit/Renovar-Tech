import { connection, NextResponse } from "next/server";
import { handler } from "@/lib/server/http";
import { libraryStats } from "@/lib/server/library";

export const GET = handler(async () => {
  await connection();
  return NextResponse.json({ stats: await libraryStats() }, { headers: { "Cache-Control": "private, max-age=300" } });
});
