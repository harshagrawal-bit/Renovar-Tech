// Optional LLM assistant. Works with any OpenAI-compatible endpoint — e.g. a free local Ollama:
//   AI_BASE_URL=http://localhost:11434/v1  AI_MODEL=qwen2.5-coder:7b
// Without configuration the Lab uses its built-in offline parser instead.
import { readFileSync } from "node:fs";
import path from "node:path";
import { connection, NextResponse, type NextRequest } from "next/server";
import { assertSameOrigin, HttpError, rateLimit, requireUser } from "@/lib/server/auth";
import { handler, readJson } from "@/lib/server/http";

const config = () => ({ base: process.env.AI_BASE_URL?.replace(/\/$/, ""), model: process.env.AI_MODEL, key: process.env.AI_API_KEY });

export const GET = handler(async () => {
  await connection(); // read the env at request time, not build time
  const { base, model } = config();
  return NextResponse.json({ available: !!(base && model), model: base && model ? model : null });
});

function specExcerpt(): string {
  try {
    const spec = readFileSync(path.join(process.cwd(), "docs", "PLATFORM_SPEC.md"), "utf8");
    const start = spec.indexOf("## Visual (no-code) strategy format");
    const end = spec.indexOf("## Academy content format");
    return spec.slice(start, end > start ? end : undefined);
  } catch {
    return "";
  }
}

export const POST = handler(async (req: NextRequest) => {
  assertSameOrigin(req);
  const user = await requireUser();
  rateLimit(`ai:${user.id}`, 20, 60_000);
  const { base, model, key } = config();
  if (!base || !model) throw new HttpError(501, "No AI model is configured on this server.");
  const body = await readJson<{ prompt?: string; mode?: "visual" | "code" }>(req);
  const prompt = (body.prompt ?? "").slice(0, 4000);
  if (!prompt.trim()) throw new HttpError(400, "Describe your strategy first.");
  const mode = body.mode === "code" ? "code" : "visual";

  const system =
    `You convert trading-strategy ideas into strategies for a backtesting platform. Reply with ONE JSON object and nothing else.\n` +
    (mode === "visual"
      ? `Shape: {"visual": VisualStrategy, "direction": "long"|"short"|"both", "explanation": string}. Use only indicator ids from the table. Every condition needs a unique "id". Breakouts above a channel use offset 1.`
      : `Shape: {"code": string, "explanation": string}. "code" is JavaScript using exactly the Code strategy API (top-level const params, function init, function onBar). Never index into the future. Handle NaN warm-up.`) +
    `\n\nPlatform contract:\n${specExcerpt()}`;

  const res = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(key ? { Authorization: `Bearer ${key}` } : {}) },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: system },
        { role: "user", content: prompt },
      ],
    }),
    signal: AbortSignal.timeout(90_000),
  }).catch(() => null);
  if (!res || !res.ok) throw new HttpError(502, "The AI model didn't respond. Falling back to the built-in parser is recommended.");
  const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
  const content = data.choices?.[0]?.message?.content ?? "";
  const match = content.match(/\{[\s\S]*\}/);
  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(match ? match[0] : content);
  } catch {
    throw new HttpError(502, "The AI reply wasn't valid JSON. Try rephrasing.");
  }
  if (mode === "code" && typeof parsed.code !== "string") throw new HttpError(502, "The AI reply had no code.");
  if (mode === "visual" && (typeof parsed.visual !== "object" || !parsed.visual)) throw new HttpError(502, "The AI reply had no rules.");
  return NextResponse.json({ ...parsed, model });
});
