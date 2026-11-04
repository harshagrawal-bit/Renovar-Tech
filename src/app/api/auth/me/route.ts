import { NextResponse } from "next/server";
import { currentUser } from "@/lib/server/auth";
import { handler } from "@/lib/server/http";

export const GET = handler(async () => NextResponse.json({ user: await currentUser() }));
