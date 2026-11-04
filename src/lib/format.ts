import { clsx, type ClassValue } from "clsx";

export const cn = (...v: ClassValue[]) => clsx(v);

const finite = (x: number | null | undefined): x is number => typeof x === "number" && Number.isFinite(x);

export function fmtNum(x: number | null | undefined, digits = 2): string {
  if (!finite(x)) return "—";
  return x.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function fmtPct(x: number | null | undefined, digits = 1, signed = false): string {
  if (!finite(x)) return "—";
  const s = x.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  return `${signed && x > 0 ? "+" : ""}${s}%`;
}

export function fmtMoney(x: number | null | undefined, currency = "", digits = 0): string {
  if (!finite(x)) return "—";
  const abs = Math.abs(x);
  const compact = abs >= 1e7;
  const v = (compact ? abs / 1e6 : abs).toLocaleString("en-US", { minimumFractionDigits: compact ? 2 : digits, maximumFractionDigits: compact ? 2 : digits });
  const sym = { USD: "$", INR: "₹", EUR: "€", GBP: "£", JPY: "¥", USDT: "$", USDC: "$", FDUSD: "$" }[currency] ?? "";
  return `${x < 0 ? "−" : ""}${sym}${v}${compact ? "M" : ""}${sym || !currency ? "" : ` ${currency}`}`;
}

export function fmtPrice(x: number | null | undefined): string {
  if (!finite(x)) return "—";
  const abs = Math.abs(x);
  const digits = abs === 0 || abs >= 1 ? 2 : abs >= 0.01 ? 4 : 6;
  return x.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function fmtDate(unixSeconds: number | null | undefined, withTime = false): string {
  if (!finite(unixSeconds) || unixSeconds <= 0) return "—";
  const d = new Date(unixSeconds * 1000);
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
    ...(withTime ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
  });
}

export function fmtAgo(ms: number | null | undefined): string {
  if (!finite(ms)) return "—";
  const s = Math.max(0, (Date.now() - ms) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)}d ago`;
  return new Date(ms).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

export const tone = (x: number | null | undefined) => (!finite(x) || x === 0 ? "text-ink-2" : x > 0 ? "text-good" : "text-bad");
