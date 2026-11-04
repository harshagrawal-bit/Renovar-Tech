// Plain-English → visual strategy. A deterministic, offline parser that understands the
// vocabulary of common indicator strategies. Anything it can't parse is reported back verbatim
// so the user always sees exactly what was (and wasn't) understood.

import { emptyVisual } from "./templates.ts";
import type { Comparator, Condition, Operand, RiskRules, RuleGroup, VisualStrategy } from "./types.ts";

export interface ParseResult {
  strategy: VisualStrategy;
  direction: "long" | "short" | "both";
  understood: string[];
  unparsed: string[];
}

type Group = "longEntry" | "longExit" | "shortEntry" | "shortExit";

let uid = 0;
const id = () => `n${Date.now().toString(36)}${(uid++).toString(36)}`;

const num = (s: string | undefined, d: number) => (s != null && s !== "" && Number.isFinite(+s) ? +s : d);

// --- Risk rules ------------------------------------------------------------

function extractRisk(text: string, notes: string[]): { text: string; risk: RiskRules } {
  const risk: RiskRules = {};
  const take = (re: RegExp, fn: (m: RegExpMatchArray) => void) => {
    const m = text.match(re);
    if (m) {
      fn(m);
      text = text.replace(m[0], " ");
    }
  };
  take(/(\d+(?:\.\d+)?)\s*(?:x|×)?\s*atr\s+trailing\s+stop|trailing\s+stop(?:\s+(?:of|at))?\s+(\d+(?:\.\d+)?)\s*(?:x|×)?\s*atr/, (m) => {
    risk.trailingStop = { type: "atr", value: num(m[1] ?? m[2], 2), atrPeriod: 14 };
  });
  take(/(\d+(?:\.\d+)?)\s*%\s*trailing\s+stop|trailing\s+stop(?:\s+(?:loss)?)?(?:\s+(?:of|at))?\s+(\d+(?:\.\d+)?)\s*%/, (m) => {
    risk.trailingStop = { type: "percent", value: num(m[1] ?? m[2], 5) };
  });
  take(/(\d+(?:\.\d+)?)\s*(?:x|×)?\s*atr\s+stop(?:[\s-]*loss)?|stop(?:[\s-]*loss)?(?:\s+(?:of|at))?\s+(\d+(?:\.\d+)?)\s*(?:x|×)?\s*atr/, (m) => {
    risk.stopLoss = { type: "atr", value: num(m[1] ?? m[2], 2), atrPeriod: 14 };
  });
  take(/(\d+(?:\.\d+)?)\s*%\s*(?:stop(?:[\s-]*loss)?|sl)\b|(?:stop(?:[\s-]*loss)?|sl)(?:\s+(?:of|at))?\s+(\d+(?:\.\d+)?)\s*%/, (m) => {
    risk.stopLoss = { type: "percent", value: num(m[1] ?? m[2], 5) };
  });
  take(/(\d+(?:\.\d+)?)\s*(?::\s*1|r)\s*(?:risk[\s/-]*reward|rr|r:r|target|take[\s-]*profit)?|risk[\s/-]*reward(?:\s+(?:of|ratio))?\s+(?:1\s*:\s*)?(\d+(?:\.\d+)?)/, (m) => {
    risk.takeProfit = { type: "rr", value: num(m[1] ?? m[2], 2) };
  });
  take(/(\d+(?:\.\d+)?)\s*%\s*(?:take[\s-]*profit|target|tp|profit\s+target)|(?:take[\s-]*profit|target|tp|profit\s+target)(?:\s+(?:of|at))?\s+(\d+(?:\.\d+)?)\s*%/, (m) => {
    risk.takeProfit = { type: "percent", value: num(m[1] ?? m[2], 10) };
  });
  take(/(?:exit|close|sell)\s+(?:the\s+)?(?:trade\s+|position\s+)?after\s+(\d+)\s*(?:bars?|days?|candles?|sessions?)|(?:max(?:imum)?\s+)?(?:hold(?:ing)?(?:\s+period)?|time\s+stop)(?:\s+(?:of|for))?\s+(\d+)\s*(?:bars?|days?|candles?)/, (m) => {
    risk.maxBarsInTrade = num(m[1] ?? m[2], 10);
  });
  if (risk.stopLoss) notes.push(`Stop-loss: ${risk.stopLoss.value}${risk.stopLoss.type === "atr" ? "× ATR(14)" : "%"}`);
  if (risk.takeProfit) notes.push(`Take-profit: ${risk.takeProfit.type === "rr" ? `${risk.takeProfit.value}R (multiple of the stop distance)` : `${risk.takeProfit.value}%`}`);
  if (risk.trailingStop) notes.push(`Trailing stop: ${risk.trailingStop.value}${risk.trailingStop.type === "atr" ? "× ATR(14)" : "%"}`);
  if (risk.maxBarsInTrade) notes.push(`Time stop: exit after ${risk.maxBarsInTrade} bars`);
  return { text, risk };
}

// --- Operands --------------------------------------------------------------

interface OperandMatch {
  op: Operand;
  label: string;
}

const P = "(\\d+)";
const NUMBER_ONLY = /^\s*(?:the\s+)?(?:level\s+)?(?:of\s+)?(-?\d+(?:\.\d+)?)\s*%?\s*(?:level|line|mark)?\s*$/;

/** Try each indicator pattern; returns the operand and the text that remains. */
function parseOperand(raw: string): OperandMatch | null {
  const s = ` ${raw.replace(/\b(the|its|a|an|is|are|was|price's)\b/g, " ").replace(/\s+/g, " ").trim()} `;

  const n = s.match(NUMBER_ONLY);
  if (n) return { op: { kind: "value", value: +n[1] }, label: n[1] };

  const ma = (re: RegExp, idf: string, label: string, dflt: number): OperandMatch | null => {
    const m = s.match(re);
    if (!m) return null;
    const period = num(m[1] ?? m[2], dflt);
    const vol = /volume/.test(s);
    return {
      op: { kind: "indicator", id: idf, params: { period }, ...(vol ? { source: "volume" as const } : {}) },
      label: `${label}(${period}${vol ? ", volume" : ""})`,
    };
  };

  // Breakout levels: "20 day high", "prior 10-bar low"
  const hl = s.match(new RegExp(`${P}[\\s-]*(?:day|bar|period|week|candle|session)s?[\\s-]*(high|low)`));
  if (hl) {
    const period = +hl[1];
    const output = hl[2] === "high" ? "upper" : "lower";
    return { op: { kind: "indicator", id: "donchian", params: { period }, output, offset: 1 }, label: `prior ${period}-bar ${hl[2]}` };
  }

  // Bollinger / Keltner bands
  const band = s.match(/(upper|lower|middle|mid)\s+(bollinger|keltner|bb|kc)?\s*(?:band|channel)?/);
  if (band && /(bollinger|band|bb|keltner|kc)/.test(s)) {
    const kelt = /keltner|kc/.test(s);
    const period = num(s.match(new RegExp(`${P}[\\s-]*(?:day|period|bar)?`))?.[1], 20);
    const mult = num(s.match(/(\d+(?:\.\d+)?)\s*(?:std|standard|sd|σ|x)/)?.[1], 2);
    const output = band[1] === "mid" ? "middle" : band[1];
    return {
      op: { kind: "indicator", id: kelt ? "keltner" : "bbands", params: kelt ? { period, mult, atrPeriod: 10 } : { period, mult }, output },
      label: `${kelt ? "Keltner" : "Bollinger"} ${output} band (${period}, ${mult})`,
    };
  }

  const tries: Array<() => OperandMatch | null> = [
    () => {
      if (!/macd|signal line|histogram/.test(s)) return null;
      const output = /hist/.test(s) ? "hist" : /signal/.test(s) ? "signal" : "macd";
      return { op: { kind: "indicator", id: "macd", params: { fast: 12, slow: 26, signal: 9 }, output }, label: `MACD ${output}` };
    },
    () => ma(new RegExp(`${P}[\\s-]*(?:day|period|bar|week)?s?[\\s-]*(?:ema|exponential(?: moving average)?)\\b|\\b(?:ema|exponential moving average)\\b\\s*\\(?\\s*${P}?`), "ema", "EMA", 20),
    () => ma(new RegExp(`${P}[\\s-]*(?:day|period|bar|week)?s?[\\s-]*(?:wma|weighted moving average)\\b|\\bwma\\s*\\(?\\s*${P}?`), "wma", "WMA", 20),
    () => ma(new RegExp(`${P}[\\s-]*(?:day|period|bar|week)?s?[\\s-]*(?:hma|hull(?: moving average)?)\\b|\\b(?:hma|hull)\\s*\\(?\\s*${P}?`), "hma", "HMA", 20),
    () => ma(new RegExp(`${P}[\\s-]*(?:day|period|bar)?s?[\\s-]*vwap\\b|\\bvwap\\s*\\(?\\s*${P}?`), "vwap", "VWAP", 20),
    () => ma(new RegExp(`${P}[\\s-]*(?:day|period|bar|week)?s?[\\s-]*(?:simple\\s+)?(?:sma|ma|moving average|average)\\b|\\b(?:sma|ma|moving average)\\b\\s*\\(?\\s*${P}?`), "sma", "SMA", 20),
    () => {
      const m = s.match(new RegExp(`${P}[\\s-]*(?:day|period|bar)?s?[\\s-]*rsi\\b|\\brsi\\s*\\(?\\s*${P}?`));
      if (!m) return null;
      const period = num(m[1] ?? m[2], 14);
      return { op: { kind: "indicator", id: "rsi", params: { period } }, label: `RSI(${period})` };
    },
    () => {
      const m = s.match(/(%\s*k|%\s*d|stoch(?:astic)?(?:\s+(k|d))?)/);
      if (!m) return null;
      const output = /d\b/.test(m[0].replace(/stoch(astic)?/, "")) ? "d" : "k";
      return { op: { kind: "indicator", id: "stoch", params: { kPeriod: 14, kSmooth: 3, dPeriod: 3 }, output }, label: `Stochastic %${output.toUpperCase()}` };
    },
    () => {
      const m = s.match(/(\+\s*di|di\s*\+|plus\s+di|positive\s+di|-\s*di|di\s*-|minus\s+di|negative\s+di|\badx\b)/);
      if (!m) return null;
      const t = m[0];
      const output = /\+|plus|positive/.test(t) ? "plusDI" : /-|minus|negative/.test(t) ? "minusDI" : "adx";
      const period = num(s.match(/adx\s*\(?\s*(\d+)/)?.[1], 14);
      return { op: { kind: "indicator", id: "adx", params: { period }, output }, label: output === "adx" ? `ADX(${period})` : output === "plusDI" ? "+DI" : "−DI" };
    },
    () => {
      if (!/supertrend|super trend/.test(s)) return null;
      return { op: { kind: "indicator", id: "supertrend", params: { period: 10, mult: 3 } }, label: "Supertrend(10, 3)" };
    },
    () => (/parabolic|psar|\bsar\b/.test(s) ? { op: { kind: "indicator", id: "psar", params: { step: 0.02, max: 0.2 } }, label: "Parabolic SAR" } : null),
    () => {
      const m = s.match(new RegExp(`${P}?[\\s-]*(?:day|period)?[\\s-]*\\bcci\\b\\s*\\(?\\s*${P}?`));
      if (!m) return null;
      const period = num(m[1] ?? m[2], 20);
      return { op: { kind: "indicator", id: "cci", params: { period } }, label: `CCI(${period})` };
    },
    () => (/williams|%\s*r\b/.test(s) ? { op: { kind: "indicator", id: "willr", params: { period: 14 } }, label: "Williams %R(14)" } : null),
    () => (/\bmfi\b|money flow/.test(s) ? { op: { kind: "indicator", id: "mfi", params: { period: 14 } }, label: "MFI(14)" } : null),
    () => (/\bobv\b|on[\s-]balance/.test(s) ? { op: { kind: "indicator", id: "obv", params: {} }, label: "OBV" } : null),
    () => {
      const m = s.match(new RegExp(`${P}?[\\s-]*(?:day|period)?[\\s-]*(?:\\broc\\b|rate of change|momentum)\\s*\\(?\\s*${P}?`));
      if (!m) return null;
      const period = num(m[1] ?? m[2], 10);
      return { op: { kind: "indicator", id: "roc", params: { period } }, label: `ROC(${period})` };
    },
    () => (/z[\s-]?score/.test(s) ? { op: { kind: "indicator", id: "zscore", params: { period: num(s.match(/(\d+)/)?.[1], 20) } }, label: "Z-score" } : null),
    () => {
      const m = s.match(new RegExp(`${P}?[\\s-]*(?:day|period)?[\\s-]*\\batr\\b\\s*\\(?\\s*${P}?`));
      if (!m) return null;
      const period = num(m[1] ?? m[2], 14);
      return { op: { kind: "indicator", id: "atr", params: { period } }, label: `ATR(${period})` };
    },
    () => (/\bvolume\b/.test(s) ? { op: { kind: "price", field: "volume" }, label: "Volume" } : null),
    () => (/\bopen(?:ing)?\b/.test(s) ? { op: { kind: "price", field: "open" }, label: "Open" } : null),
    () => (/\bhigh\b/.test(s) ? { op: { kind: "price", field: "high" }, label: "High" } : null),
    () => (/\blow\b/.test(s) ? { op: { kind: "price", field: "low" }, label: "Low" } : null),
    () => (/\b(close|closes|closing|price|candle|bar|it closes|market)\b/.test(s) ? { op: { kind: "price", field: "close" }, label: "Close" } : null),
  ];
  for (const t of tries) {
    const r = t();
    if (r) return r;
  }
  const lone = s.match(/(-?\d+(?:\.\d+)?)/);
  if (lone) return { op: { kind: "value", value: +lone[1] }, label: lone[1] };
  return null;
}

// --- Comparators -----------------------------------------------------------

const COMPARATORS: Array<[RegExp, Comparator]> = [
  [/\b(?:crosses|crossed|cross|crossing|breaks|broke|break|breaking|cuts|cut)\s+(?:back\s+)?(?:above|over|up\s+through|higher\s+than|out\s+above)\b|\bbreaks?\s+out\s+(?:above|over)?/, "crossesAbove"],
  [/\b(?:crosses|crossed|cross|crossing|breaks|broke|break|breaking|cuts|cut)\s+(?:back\s+)?(?:below|under|down\s+through|lower\s+than|beneath)\b|\bbreaks?\s+down\s+(?:below|through)?/, "crossesBelow"],
  [/\b(?:is\s+)?(?:above|over|greater\s+than|higher\s+than|more\s+than|exceeds?|>=?|rises\s+above|goes\s+above|moves\s+above|climbs\s+above|gets\s+above|stays\s+above|closes\s+above|trades\s+above)\b|>/, "above"],
  [/\b(?:is\s+)?(?:below|under|less\s+than|lower\s+than|beneath|<=?|drops\s+below|falls\s+below|goes\s+below|dips\s+below|moves\s+below|gets\s+below|stays\s+below|closes\s+below|trades\s+below)\b|</, "below"],
  [/\b(?:is\s+)?(?:rising|increasing|going\s+up|sloping\s+up|turning\s+up|turns\s+up)\b/, "rising"],
  [/\b(?:is\s+)?(?:falling|decreasing|going\s+down|sloping\s+down|turning\s+down|turns\s+down)\b/, "falling"],
];

const FLIP: Record<Comparator, Comparator> = {
  crossesAbove: "crossesBelow",
  crossesBelow: "crossesAbove",
  above: "below",
  below: "above",
  equals: "equals",
  rising: "falling",
  falling: "rising",
};

const OP_TEXT: Record<Comparator, string> = {
  crossesAbove: "crosses above",
  crossesBelow: "crosses below",
  above: "is above",
  below: "is below",
  equals: "is",
  rising: "is rising",
  falling: "is falling",
};

interface ParsedCond {
  cond: Condition;
  text: string;
}

function findComparator(s: string): { index: number; length: number; op: Comparator } | null {
  let best: { index: number; length: number; op: Comparator } | null = null;
  for (const [re, op] of COMPARATORS) {
    const m = s.match(re);
    if (m && m.index != null && (!best || m.index < best.index)) best = { index: m.index, length: m[0].length, op };
  }
  return best;
}

function parseCondition(raw: string, prev: Condition | null): ParsedCond[] {
  const s = raw.trim();
  if (!s) return [];

  // Supertrend / PSAR sentiment: "supertrend turns bullish", "supertrend is red"
  const st = s.match(/(supertrend|super trend)\s+(?:turns|flips|changes\s+to|becomes|is|goes)?\s*(bullish|green|up|long|positive|bearish|red|down|short|negative)/);
  if (st) {
    const up = /bullish|green|up|long|positive/.test(st[2]);
    const flip = /turns|flips|changes|becomes|goes/.test(s);
    const op: Comparator = flip ? (up ? "crossesAbove" : "crossesBelow") : up ? "above" : "below";
    const cond: Condition = { id: id(), left: { kind: "indicator", id: "supertrend", params: { period: 10, mult: 3 }, output: "direction" }, op, right: { kind: "value", value: 0 } };
    return [{ cond, text: `Supertrend direction ${OP_TEXT[op]} 0 (${up ? "bullish" : "bearish"})` }];
  }

  // MACD histogram turns positive / negative
  const hist = s.match(/(macd\s+)?histogram\s+(?:turns|flips|goes|becomes|is)?\s*(positive|negative|green|red)/);
  if (hist) {
    const pos = /positive|green/.test(hist[2]);
    const flip = /turns|flips|goes|becomes/.test(s);
    const op: Comparator = flip ? (pos ? "crossesAbove" : "crossesBelow") : pos ? "above" : "below";
    return [
      {
        cond: { id: id(), left: { kind: "indicator", id: "macd", params: { fast: 12, slow: 26, signal: 9 }, output: "hist" }, op, right: { kind: "value", value: 0 } },
        text: `MACD histogram ${OP_TEXT[op]} 0`,
      },
    ];
  }

  // "the opposite" / "cross back" → mirror of the previous condition
  if (prev && /\b(opposite|reverse|reverses|back)\b/.test(s) && !COMPARATORS.some(([re]) => re.test(s))) {
    const cond = { ...prev, id: id(), op: FLIP[prev.op] };
    return [{ cond, text: `Opposite of the entry: ${OP_TEXT[cond.op]}` }];
  }

  const found = findComparator(s);
  if (found) {
    const { op } = found;
    const leftText = s.slice(0, found.index);
    let rightText = s.slice(found.index + found.length);
    let left = parseOperand(leftText);
    if (!left && prev && /\b(it|they|that|this|them)\b|^\s*$/.test(leftText)) left = { op: prev.left, label: "same line" };
    if (!left) left = { op: { kind: "price", field: "close" }, label: "Close" };

    if (op === "rising" || op === "falling") {
      const bars = num(rightText.match(/(\d+)\s*(?:bars?|days?|candles?)/)?.[1], 1);
      return [
        {
          cond: { id: id(), left: left.op, op, right: { kind: "value", value: bars } },
          text: `${left.label} ${OP_TEXT[op]}${bars > 1 ? ` over ${bars} bars` : ""}`,
        },
      ];
    }

    // "%K crosses above %D below 20" → a second condition on the same left-hand side.
    let tail: ParsedCond[] = [];
    const second = findComparator(rightText);
    if (second && second.index > 0) {
      const rest = rightText.slice(second.index);
      rightText = rightText.slice(0, second.index);
      const leftRef: Condition = { id: "", left: left.op, op, right: { kind: "value", value: 0 } };
      tail = parseCondition(`it ${rest}`, leftRef).map((p) => ({ ...p, text: p.text.replace(/^same line/, left!.label) }));
    }

    let right = parseOperand(rightText);
    if (!right && prev && (rightText.trim() === "" || /\b(it|them|that)\b/.test(rightText))) right = { op: prev.right, label: "same line" };
    if (!right) return [];

    // "price crosses above the supertrend" compares with the line, but "supertrend crosses above 0" means direction.
    if (left.op.kind === "indicator" && left.op.id === "supertrend" && right.op.kind === "value") left.op = { ...left.op, output: "direction" };
    return [{ cond: { id: id(), left: left.op, op, right: right.op }, text: `${left.label} ${OP_TEXT[op]} ${right.label}` }, ...tail];
  }
  return [];
}

// --- Clauses ---------------------------------------------------------------

const ACTIONS: Array<[RegExp, Group]> = [
  [/\b(?:sell\s+short|short\s+sell|go\s+short|enter\s+(?:a\s+)?short|open\s+(?:a\s+)?short|short\s+(?:it|entry)|short)\b/, "shortEntry"],
  [/\b(?:buy\s+to\s+cover|cover|exit\s+(?:the\s+)?short|close\s+(?:the\s+)?short)\b/, "shortExit"],
  [/\b(?:buy|go\s+long|enter\s+(?:a\s+)?long|open\s+(?:a\s+)?long|long\s+entry|enter|get\s+in|purchase|long)\b/, "longEntry"],
  [/\b(?:sell|exit|close\s+(?:the\s+)?(?:position|trade|long)|get\s+out|take\s+profit|exit\s+long)\b/, "longExit"],
];

export function parseStrategy(input: string): ParseResult {
  const understood: string[] = [];
  const unparsed: string[] = [];
  let text = ` ${input.toLowerCase().replace(/[’']/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, " ")} `;
  const extracted = extractRisk(text, understood);
  text = extracted.text;

  // Locate every action keyword; each starts a clause that runs to the next keyword.
  type Hit = { index: number; end: number; group: Group };
  const hits: Hit[] = [];
  for (const [re, group] of ACTIONS) {
    const g = new RegExp(re.source, "g");
    for (const m of text.matchAll(g)) {
      const index = m.index ?? 0;
      if (hits.some((h) => index < h.end && index + m[0].length > h.index)) continue;
      hits.push({ index, end: index + m[0].length, group });
    }
  }
  hits.sort((a, b) => a.index - b.index);

  const strategy = emptyVisual();
  strategy.risk = extracted.risk;
  let prev: Condition | null = null;

  hits.forEach((h, k) => {
    const body = text.slice(h.end, k + 1 < hits.length ? hits[k + 1].index : text.length);
    const m = body.match(/\b(?:when(?:ever)?|if|once|as\s+soon\s+as|after|on|at)\b([\s\S]*)/);
    const condText = (m ? m[1] : body).replace(/[.;,]+\s*$/, "").replace(/\b(and then|then)\s*$/, "");
    if (!condText.trim()) return;

    const isAny = /\bor\b/.test(condText) && !/\band\b/.test(condText);
    const parts = condText.split(/\s*(?:,\s*and|\band\b|\bor\b|,|&|\bwhile\b|\bwith\b|\bprovided\b)\s*/).filter((p) => p.trim());
    const group: RuleGroup = { logic: isAny ? "any" : "all", conditions: [] };
    const descr: string[] = [];
    let local = prev;
    for (const part of parts) {
      const parsed = parseCondition(part, local);
      if (parsed.length) {
        for (const p of parsed) {
          group.conditions.push(p.cond);
          descr.push(p.text);
        }
        local = parsed[0].cond;
      } else if (part.trim().length > 2) {
        unparsed.push(part.trim());
      }
    }
    if (!group.conditions.length) return;
    const target = strategy[h.group];
    target.conditions.push(...group.conditions);
    target.logic = group.logic;
    prev = group.conditions[0];
    const name = { longEntry: "Long entry", longExit: "Long exit", shortEntry: "Short entry", shortExit: "Short exit" }[h.group];
    understood.push(`${name}: ${descr.join(group.logic === "any" ? " OR " : " AND ")}`);
  });

  // Mirror exits when only an MA-style crossover entry was given ("…and exit on the opposite").
  if (strategy.longEntry.conditions.length && !strategy.longExit.conditions.length && /opposite|reverse|cross back/.test(text)) {
    strategy.longExit.conditions = strategy.longEntry.conditions.map((c) => ({ ...c, id: id(), op: FLIP[c.op] }));
    understood.push("Long exit: opposite of the entry");
  }

  const hasLong = strategy.longEntry.conditions.length > 0;
  const hasShort = strategy.shortEntry.conditions.length > 0;
  const direction = hasLong && hasShort ? "both" : hasShort ? "short" : "long";
  if (!hasLong && !hasShort) unparsed.unshift("No entry rule found — start with something like “buy when …”.");
  return { strategy, direction, understood, unparsed };
}

export const EXAMPLE_PROMPTS = [
  "Buy when RSI 14 drops below 30 and price is above the 200 SMA, sell when RSI goes above 70, 5% stop loss",
  "Go long when the 50 EMA crosses above the 200 EMA and exit when it crosses below",
  "Buy when price breaks above the 20 day high, sell when it breaks below the 10 day low, 2 ATR stop",
  "Buy when the close crosses below the lower Bollinger band, sell when it crosses above the middle band",
  "Buy when MACD crosses above the signal line and ADX is above 25, 3% trailing stop, exit after 20 bars",
  "Go long when supertrend turns bullish, go short when supertrend turns bearish",
];
