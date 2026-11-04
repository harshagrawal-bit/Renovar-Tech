import "server-only";
import { runVisual, buildReport } from "@/engine/report";
import { DEFAULT_SETTINGS, type BacktestSettings, type Interval, type MarketRef, type Source, type StrategyDoc } from "@/engine/types";
import { sanitizeVisual } from "@/engine/validate";
import { HttpError, type SessionUser } from "./auth";
import { db, json, newId, now } from "./db";
import { getHistory, SYMBOL_RE } from "./market";

export interface StrategyStats {
  totalReturn: number;
  cagr: number;
  sharpe: number;
  sortino: number;
  maxDrawdown: number;
  winRate: number;
  trades: number;
  profitFactor: number | null;
  psr: number | null;
  benchReturn: number;
  grade: string;
  score: number;
  startTime: number;
  endTime: number;
  verified: boolean;
}

export interface StrategyDTO {
  id: string;
  name: string;
  description: string;
  kind: "visual" | "code";
  doc: StrategyDoc;
  market: MarketRef;
  settings: BacktestSettings;
  tags: string[];
  isPublic: boolean;
  forkedFrom: { id: string; name: string; username: string } | null;
  stats: StrategyStats | null;
  sparkline: number[] | null;
  lastRunAt: number | null;
  likes: number;
  forks: number;
  views: number;
  createdAt: number;
  updatedAt: number;
  publishedAt: number | null;
  author: { username: string; name: string };
  isOwner: boolean;
  likedByMe: boolean;
}

interface Row {
  id: string;
  user_id: string;
  name: string;
  description: string;
  kind: "visual" | "code";
  doc: string;
  market: string;
  settings: string;
  tags: string;
  is_public: number;
  forked_from: string | null;
  stats: string | null;
  sparkline: string | null;
  last_run_at: number | null;
  likes: number;
  forks: number;
  views: number;
  created_at: number;
  updated_at: number;
  published_at: number | null;
  username: string;
  author_name: string;
  fork_name?: string | null;
  fork_username?: string | null;
  liked?: number | null;
}

const SELECT = `
  SELECT s.*, u.username, u.name AS author_name, f.name AS fork_name, fu.username AS fork_username
  FROM strategies s
  JOIN users u ON u.id = s.user_id
  LEFT JOIN strategies f ON f.id = s.forked_from
  LEFT JOIN users fu ON fu.id = f.user_id`;

export function toDTO(r: Row, viewer: SessionUser | null, liked = false): StrategyDTO {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    kind: r.kind,
    doc: json<StrategyDoc>(r.doc, { kind: r.kind }),
    market: json<MarketRef>(r.market, { symbol: "SPY", source: "yahoo", interval: "1d" }),
    settings: { ...DEFAULT_SETTINGS, ...json<Partial<BacktestSettings>>(r.settings, {}) },
    tags: json<string[]>(r.tags, []),
    isPublic: !!r.is_public,
    forkedFrom: r.forked_from && r.fork_name ? { id: r.forked_from, name: r.fork_name, username: r.fork_username ?? "" } : null,
    stats: json<StrategyStats | null>(r.stats, null),
    sparkline: json<number[] | null>(r.sparkline, null),
    lastRunAt: r.last_run_at,
    likes: r.likes,
    forks: r.forks,
    views: r.views,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    publishedAt: r.published_at,
    author: { username: r.username, name: r.author_name },
    isOwner: viewer?.id === r.user_id,
    likedByMe: liked,
  };
}

// --- Validation --------------------------------------------------------------

const INTERVALS: Interval[] = ["5m", "15m", "1h", "4h", "1d", "1w"];
const clamp = (x: unknown, lo: number, hi: number, d: number) => (typeof x === "number" && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);

export function cleanMarket(m: unknown): MarketRef {
  const x = (m ?? {}) as Partial<MarketRef>;
  const source: Source = x.source === "binance" ? "binance" : "yahoo";
  const symbol = typeof x.symbol === "string" && SYMBOL_RE.test(x.symbol) ? x.symbol : "SPY";
  const interval = INTERVALS.includes(x.interval as Interval) ? (x.interval as Interval) : "1d";
  return { source, symbol, interval };
}

export function cleanSettings(s: unknown): BacktestSettings {
  const x = (s ?? {}) as Partial<BacktestSettings>;
  const mode = x.sizing?.mode === "fixedCash" || x.sizing?.mode === "fixedUnits" ? x.sizing.mode : "percentEquity";
  return {
    initialCapital: clamp(x.initialCapital, 100, 1e9, DEFAULT_SETTINGS.initialCapital),
    sizing: { mode, value: clamp(x.sizing?.value, 0.0001, mode === "percentEquity" ? 1000 : 1e9, mode === "percentEquity" ? 100 : 1000) },
    commissionPct: clamp(x.commissionPct, 0, 5, DEFAULT_SETTINGS.commissionPct),
    commissionFixed: clamp(x.commissionFixed, 0, 1e6, 0),
    slippageBps: clamp(x.slippageBps, 0, 500, DEFAULT_SETTINGS.slippageBps),
    fillAt: x.fillAt === "close" ? "close" : "nextOpen",
    direction: x.direction === "short" || x.direction === "both" ? x.direction : "long",
    fractional: x.fractional !== false,
    riskFreeRate: clamp(x.riskFreeRate, 0, 25, DEFAULT_SETTINGS.riskFreeRate),
    ...(typeof x.startTime === "number" ? { startTime: x.startTime } : {}),
    ...(typeof x.endTime === "number" ? { endTime: x.endTime } : {}),
  };
}

export function cleanDoc(kind: "visual" | "code", doc: unknown): StrategyDoc {
  const d = (doc ?? {}) as StrategyDoc;
  if (kind === "code") {
    if (typeof d.code !== "string" || !d.code.trim()) throw new HttpError(400, "Code strategy is empty.");
    if (d.code.length > 60_000) throw new HttpError(400, "Code is too long (60k characters max).");
    return { kind: "code", code: d.code };
  }
  if (JSON.stringify(d.visual ?? null).length > 100_000) throw new HttpError(400, "Strategy is too large.");
  try {
    return { kind: "visual", visual: sanitizeVisual(d.visual) };
  } catch (e) {
    throw new HttpError(400, (e as Error).message);
  }
}

function cleanStats(s: unknown, verified: boolean): StrategyStats | null {
  if (!s || typeof s !== "object") return null;
  const x = s as Record<string, unknown>;
  const n = (k: string) => (typeof x[k] === "number" && Number.isFinite(x[k] as number) ? (x[k] as number) : 0);
  const nn = (k: string) => (typeof x[k] === "number" && Number.isFinite(x[k] as number) ? (x[k] as number) : null);
  return {
    totalReturn: n("totalReturn"),
    cagr: n("cagr"),
    sharpe: n("sharpe"),
    sortino: n("sortino"),
    maxDrawdown: n("maxDrawdown"),
    winRate: n("winRate"),
    trades: Math.round(n("trades")),
    profitFactor: nn("profitFactor"),
    psr: nn("psr"),
    benchReturn: n("benchReturn"),
    grade: typeof x.grade === "string" ? x.grade.slice(0, 2) : "—",
    score: n("score"),
    startTime: n("startTime"),
    endTime: n("endTime"),
    verified,
  };
}

const cleanSparkline = (s: unknown): number[] | null =>
  Array.isArray(s) ? s.slice(0, 160).map((x) => (typeof x === "number" && Number.isFinite(x) ? +x.toFixed(4) : 0)) : null;

const cleanTags = (t: unknown): string[] =>
  Array.isArray(t) ? [...new Set(t.filter((x): x is string => typeof x === "string").map((x) => x.trim().toLowerCase().slice(0, 24)).filter(Boolean))].slice(0, 6) : [];

/** Re-runs a visual strategy on the server so its published numbers can be trusted. */
export async function verifyVisualStats(doc: StrategyDoc, market: MarketRef, settings: BacktestSettings) {
  if (doc.kind !== "visual" || !doc.visual) return null;
  const hist = await getHistory(market.source, market.symbol, market.interval);
  const { run, lookahead } = runVisual(hist.bars, doc.visual, settings);
  const r = buildReport(hist.bars, run, settings, { lookahead });
  const m = r.metrics;
  const eq = r.equity;
  const stepN = Math.max(1, Math.floor(eq.length / 120));
  const sparkline = eq.filter((_, i) => i % stepN === 0 || i === eq.length - 1).map((p) => p.equity / settings.initialCapital);
  const stats: StrategyStats = {
    totalReturn: m.totalReturn,
    cagr: m.cagr,
    sharpe: m.sharpe,
    sortino: m.sortino,
    maxDrawdown: m.maxDrawdown,
    winRate: m.winRate,
    trades: m.trades,
    profitFactor: m.profitFactor,
    psr: Number.isFinite(m.psr) ? m.psr : null,
    benchReturn: m.bench.totalReturn,
    grade: r.verdict.grade,
    score: r.verdict.score,
    startTime: r.meta.startTime,
    endTime: r.meta.endTime,
    verified: true,
  };
  return { stats, sparkline };
}

// --- Queries ------------------------------------------------------------------

export function getStrategy(id: string, viewer: SessionUser | null): StrategyDTO {
  const row = db().prepare(`${SELECT} WHERE s.id = ?`).get(id) as Row | undefined;
  if (!row || (!row.is_public && row.user_id !== viewer?.id)) throw new HttpError(404, "Strategy not found.");
  const liked = viewer ? !!db().prepare("SELECT 1 FROM likes WHERE user_id = ? AND strategy_id = ?").get(viewer.id, id) : false;
  return toDTO(row, viewer, liked);
}

export function listMine(user: SessionUser): StrategyDTO[] {
  const rows = db().prepare(`${SELECT} WHERE s.user_id = ? ORDER BY s.updated_at DESC LIMIT 200`).all(user.id) as unknown as Row[];
  return rows.map((r) => toDTO(r, user));
}

export interface CommunityQuery {
  sort: "trending" | "top" | "new" | "liked";
  q?: string;
  kind?: "visual" | "code";
  username?: string;
  limit?: number;
}

export function listPublic(query: CommunityQuery, viewer: SessionUser | null): StrategyDTO[] {
  const where = ["s.is_public = 1"];
  const args: (string | number)[] = [];
  if (query.q) {
    where.push("(s.name LIKE ? OR s.description LIKE ? OR s.tags LIKE ? OR s.market LIKE ? OR u.username LIKE ?)");
    const like = `%${query.q.replace(/[%_]/g, "")}%`;
    args.push(like, like, like, like, like);
  }
  if (query.kind) {
    where.push("s.kind = ?");
    args.push(query.kind);
  }
  if (query.username) {
    where.push("u.username = ?");
    args.push(query.username);
  }
  const order = {
    // likes and forks decay with age (in days) so new work can surface
    trending: "((s.likes * 3 + s.forks * 5 + s.views * 0.1 + 1) / pow(((? - COALESCE(s.published_at, s.created_at)) / 86400000.0) + 2, 1.5)) DESC",
    top: "COALESCE(json_extract(s.stats, '$.score'), 0) DESC, s.likes DESC",
    new: "COALESCE(s.published_at, s.created_at) DESC",
    liked: "s.likes DESC, s.forks DESC",
  }[query.sort];
  if (query.sort === "trending") args.push(now());
  const limit = Math.min(60, Math.max(1, query.limit ?? 36));
  const rows = db()
    .prepare(`${SELECT} WHERE ${where.join(" AND ")} ORDER BY ${order} LIMIT ${limit}`)
    .all(...args) as unknown as Row[];
  const likedSet = new Set<string>();
  if (viewer && rows.length) {
    const ids = rows.map((r) => r.id);
    const liked = db()
      .prepare(`SELECT strategy_id FROM likes WHERE user_id = ? AND strategy_id IN (${ids.map(() => "?").join(",")})`)
      .all(viewer.id, ...ids) as Array<{ strategy_id: string }>;
    liked.forEach((l) => likedSet.add(l.strategy_id));
  }
  return rows.map((r) => toDTO(r, viewer, likedSet.has(r.id)));
}

export interface StrategyInput {
  name?: unknown;
  description?: unknown;
  kind?: unknown;
  doc?: unknown;
  market?: unknown;
  settings?: unknown;
  tags?: unknown;
  isPublic?: unknown;
  stats?: unknown;
  sparkline?: unknown;
}

const cleanName = (n: unknown) => {
  const s = typeof n === "string" ? n.trim().slice(0, 80) : "";
  if (!s) throw new HttpError(400, "Give your strategy a name.");
  return s;
};
const cleanDescription = (d: unknown) => (typeof d === "string" ? d.trim().slice(0, 4000) : "");

export async function createStrategy(user: SessionUser, input: StrategyInput, forkedFrom: string | null = null): Promise<StrategyDTO> {
  const kind = input.kind === "code" ? "code" : "visual";
  const doc = cleanDoc(kind, input.doc);
  const market = cleanMarket(input.market);
  const settings = cleanSettings(input.settings);
  const id = newId("s_");
  const t = now();
  db()
    .prepare(
      `INSERT INTO strategies (id, user_id, name, description, kind, doc, market, settings, tags, forked_from, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(id, user.id, cleanName(input.name), cleanDescription(input.description), kind, JSON.stringify(doc), JSON.stringify(market), JSON.stringify(settings), JSON.stringify(cleanTags(input.tags)), forkedFrom, t, t);
  if (input.stats) await saveStats(user, id, input.stats, input.sparkline);
  if (input.isPublic === true) await updateStrategy(user, id, { isPublic: true });
  return getStrategy(id, user);
}

function ownedRow(user: SessionUser, id: string): Row {
  const row = db().prepare(`${SELECT} WHERE s.id = ?`).get(id) as Row | undefined;
  if (!row || row.user_id !== user.id) throw new HttpError(404, "Strategy not found.");
  return row;
}

async function saveStats(user: SessionUser, id: string, stats: unknown, sparkline: unknown) {
  const row = ownedRow(user, id);
  const doc = json<StrategyDoc>(row.doc, { kind: row.kind });
  const market = json<MarketRef>(row.market, cleanMarket({}));
  const settings = cleanSettings(json(row.settings, {}));
  let s = cleanStats(stats, false);
  let sp = cleanSparkline(sparkline);
  if (row.kind === "visual") {
    try {
      const v = await verifyVisualStats(doc, market, settings);
      if (v) ({ stats: s, sparkline: sp } = v);
    } catch {
      // Provider unavailable: keep the client numbers, flagged as unverified.
    }
  }
  db().prepare("UPDATE strategies SET stats = ?, sparkline = ?, last_run_at = ? WHERE id = ?").run(JSON.stringify(s), JSON.stringify(sp), now(), id);
}

export async function updateStrategy(user: SessionUser, id: string, input: StrategyInput): Promise<StrategyDTO> {
  const row = ownedRow(user, id);
  const sets: string[] = [];
  const args: (string | number | null)[] = [];
  const set = (col: string, v: string | number | null) => {
    sets.push(`${col} = ?`);
    args.push(v);
  };
  if (input.name !== undefined) set("name", cleanName(input.name));
  if (input.description !== undefined) set("description", cleanDescription(input.description));
  if (input.doc !== undefined) {
    const kind = input.kind === "code" || input.kind === "visual" ? input.kind : row.kind;
    set("kind", kind);
    set("doc", JSON.stringify(cleanDoc(kind, input.doc)));
  }
  if (input.market !== undefined) set("market", JSON.stringify(cleanMarket(input.market)));
  if (input.settings !== undefined) set("settings", JSON.stringify(cleanSettings(input.settings)));
  if (input.tags !== undefined) set("tags", JSON.stringify(cleanTags(input.tags)));
  if (input.isPublic !== undefined) {
    const pub = input.isPublic === true;
    set("is_public", pub ? 1 : 0);
    if (pub && !row.published_at) set("published_at", now());
  }
  set("updated_at", now());
  db().prepare(`UPDATE strategies SET ${sets.join(", ")} WHERE id = ?`).run(...args, id);
  if (input.stats !== undefined) await saveStats(user, id, input.stats, input.sparkline);
  else if (input.isPublic === true && row.kind === "visual") await saveStats(user, id, json(row.stats, null), null);
  if (input.isPublic === true) recordEvent(user.id, "published");
  return getStrategy(id, user);
}

export function deleteStrategy(user: SessionUser, id: string): void {
  ownedRow(user, id);
  db().prepare("DELETE FROM strategies WHERE id = ?").run(id);
}

export async function forkStrategy(user: SessionUser, id: string): Promise<StrategyDTO> {
  const src = getStrategy(id, user);
  const copy = await createStrategy(
    user,
    {
      name: src.isOwner ? `${src.name} (copy)` : src.name,
      description: src.description,
      kind: src.kind,
      doc: src.doc,
      market: src.market,
      settings: src.settings,
      tags: src.tags,
    },
    src.id,
  );
  if (!src.isOwner) db().prepare("UPDATE strategies SET forks = forks + 1 WHERE id = ?").run(id);
  return copy;
}

export function toggleLike(user: SessionUser, id: string): { liked: boolean; likes: number } {
  const s = getStrategy(id, user);
  const conn = db();
  const existing = conn.prepare("SELECT 1 FROM likes WHERE user_id = ? AND strategy_id = ?").get(user.id, id);
  if (existing) {
    conn.prepare("DELETE FROM likes WHERE user_id = ? AND strategy_id = ?").run(user.id, id);
    conn.prepare("UPDATE strategies SET likes = MAX(0, likes - 1) WHERE id = ?").run(id);
  } else {
    conn.prepare("INSERT INTO likes (user_id, strategy_id, created_at) VALUES (?, ?, ?)").run(user.id, id, now());
    conn.prepare("UPDATE strategies SET likes = likes + 1 WHERE id = ?").run(id);
  }
  return { liked: !existing, likes: s.likes + (existing ? -1 : 1) };
}

export function countView(id: string): void {
  db().prepare("UPDATE strategies SET views = views + 1 WHERE id = ? AND is_public = 1").run(id);
}

export function recordEvent(userId: string, key: string): void {
  db().prepare("INSERT OR IGNORE INTO user_events (user_id, key, created_at) VALUES (?, ?, ?)").run(userId, key, now());
}
