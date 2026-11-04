"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import CodeMirror from "@uiw/react-codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { Prec } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import { BookOpen, ChevronDown, Terminal } from "lucide-react";
import { cn } from "@/lib/format";

const theme = EditorView.theme(
  {
    "&": { backgroundColor: "transparent", color: "#d8dcea", fontSize: "12.5px", height: "100%" },
    ".cm-content": { fontFamily: "var(--font-geist-mono), ui-monospace, monospace", caretColor: "#a99cff", padding: "10px 0" },
    ".cm-gutters": { backgroundColor: "transparent", color: "#4b5266", border: "none" },
    ".cm-activeLineGutter": { backgroundColor: "transparent", color: "#9aa1b5" },
    ".cm-activeLine": { backgroundColor: "rgba(255,255,255,0.025)" },
    ".cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection": { backgroundColor: "rgba(139,124,255,0.28) !important" },
    ".cm-cursor": { borderLeftColor: "#a99cff" },
    "&.cm-focused": { outline: "none" },
    ".cm-scroller": { lineHeight: "1.65" },
    ".cm-matchingBracket": { backgroundColor: "rgba(62,230,196,0.15)", outline: "none" },
    ".cm-tooltip": { backgroundColor: "#151b29", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "10px" },
    ".cm-tooltip-autocomplete ul li[aria-selected]": { backgroundColor: "rgba(139,124,255,0.25)" },
  },
  { dark: true },
);

const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword], color: "#b9a8ff" },
  { tag: [t.function(t.variableName), t.function(t.propertyName)], color: "#6fb8ff" },
  { tag: [t.string, t.special(t.string)], color: "#7fe0b5" },
  { tag: [t.number, t.bool, t.null], color: "#f5b86a" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "#5d6680", fontStyle: "italic" },
  { tag: [t.propertyName], color: "#cfd5e6" },
  { tag: [t.operator, t.punctuation, t.bracket], color: "#8e96ab" },
  { tag: [t.definition(t.variableName)], color: "#ffffff" },
]);

export function CodeEditor({ value, onChange, onRun, logs, error }: { value: string; onChange: (v: string) => void; onRun?: () => void; logs?: string[]; error?: string | null }) {
  const [ref, setRef] = useState(false);
  const extensions = useMemo(
    () => [
      javascript(),
      theme,
      syntaxHighlighting(highlight),
      EditorView.lineWrapping,
      Prec.highest(keymap.of([{ key: "Mod-Enter", run: () => (onRun?.(), true) }])),
    ],
    [onRun],
  );
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-line bg-[#070a12]">
        <CodeMirror
          value={value}
          onChange={onChange}
          extensions={extensions}
          theme="none"
          height="100%"
          className="h-full [&_.cm-editor]:h-full"
          basicSetup={{ foldGutter: false, highlightActiveLine: true, autocompletion: true, bracketMatching: true, closeBrackets: true, tabSize: 2 }}
        />
      </div>
      {(error || (logs && logs.length > 0)) && (
        <div className="mt-2 max-h-28 overflow-auto rounded-xl border border-line bg-[#070a12] p-2.5 font-mono text-[11.5px] leading-relaxed">
          <div className="mb-1 flex items-center gap-1.5 text-[10.5px] font-semibold uppercase tracking-[0.1em] text-ink-3">
            <Terminal className="size-3" /> Console
          </div>
          {error && <div className="whitespace-pre-wrap text-bad">{error}</div>}
          {logs?.map((l, k) => (
            <div key={k} className="whitespace-pre-wrap text-ink-2">
              {l}
            </div>
          ))}
        </div>
      )}
      <button onClick={() => setRef((v) => !v)} className="mt-2 flex items-center gap-1.5 self-start text-[12px] font-medium text-ink-3 hover:text-ink">
        <BookOpen className="size-3.5" /> API reference <ChevronDown className={cn("size-3.5 transition-transform", ref && "rotate-180")} />
      </button>
      {ref && <ApiReference />}
    </div>
  );
}

const ROWS: [string, string][] = [
  ["params", "const object of numbers — tunable in the Robustness tab"],
  ["init({ data, ta, params })", "runs once; return the indicator series you need"],
  ["onBar(ctx)", "runs at each bar's close; act with buy / sell / exit"],
  ["ctx.bar", "{ time, open, high, low, close, volume } of the bar that just closed"],
  ["ctx.data / ctx.ind", "series truncated at the current bar — no future visible"],
  ["ctx.position", "{ side, qty, entryPrice, entryTime, barsHeld, unrealizedPct }"],
  ["buy({ size?, stopLoss?, takeProfit? })", "go long (reverses a short); size = 0–1 of equity"],
  ["sell(opts?)", "go short (reverses a long) — set direction to Short or Both"],
  ["exit()", "close the open position"],
  ["last(s, n = 0)", "value n bars ago"],
  ["crossover(a, b) / crossunder(a, b)", "crossed on this bar; b may be a number"],
  ["log(...args)", "prints to the console above"],
  ["ta.*", "sma ema wma hma rma rsi roc mom stdev zscore highest lowest change macd bbands atr tr stoch adx cci willr mfi obv vwap donchian keltner supertrend psar"],
];

function ApiReference() {
  return (
    <div className="mt-2 max-h-56 overflow-auto rounded-xl border border-line bg-surface/40 p-3 text-[11.5px]">
      {ROWS.map(([k, v]) => (
        <div key={k} className="grid grid-cols-[minmax(0,190px)_1fr] gap-3 border-b border-line/60 py-1.5 last:border-0">
          <code className="font-mono text-[#b9a8ff]">{k}</code>
          <span className="text-ink-2">{v}</span>
        </div>
      ))}
      <p className="mt-2 text-ink-3">
        Signals fire at the bar close and fill at the next open. Code runs in an isolated sandbox with no network access. Full guide:{" "}
        <Link href="/learn/code-and-ai/your-first-code-strategy" className="text-accent hover:underline">
          Your first code strategy
        </Link>
        .
      </p>
    </div>
  );
}
