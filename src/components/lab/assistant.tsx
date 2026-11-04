"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, ArrowRight, Check, Cpu, Sparkles, Wand2 } from "lucide-react";
import { EXAMPLE_PROMPTS, parseStrategy, type ParseResult } from "@/engine/nlp";
import type { VisualStrategy } from "@/engine/types";
import { api } from "@/lib/client/api";
import { useSession } from "@/lib/client/session";
import { cn } from "@/lib/format";
import { Badge, Button, Segmented, Textarea } from "../ui";

type Engine = "builtin" | "llm";

type LlmResult = { visual?: VisualStrategy; code?: string; direction?: "long" | "short" | "both"; explanation?: string; model?: string };

export function Assistant({
  onApplyVisual,
  onApplyCode,
}: {
  onApplyVisual: (v: VisualStrategy, direction: "long" | "short" | "both") => void;
  onApplyCode: (code: string) => void;
}) {
  const { user } = useSession();
  const [prompt, setPrompt] = useState("");
  const [engine, setEngine] = useState<Engine>("builtin");
  const [llm, setLlm] = useState<{ available: boolean; model: string | null } | null>(null);
  const [mode, setMode] = useState<"visual" | "code">("visual");
  const [parsed, setParsed] = useState<ParseResult | null>(null);
  const [ai, setAi] = useState<LlmResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<{ available: boolean; model: string | null }>("/api/ai/strategy")
      .then(setLlm)
      .catch(() => setLlm({ available: false, model: null }));
  }, []);

  const build = async () => {
    setError(null);
    setAi(null);
    setParsed(null);
    if (!prompt.trim()) return;
    if (engine === "builtin") {
      setParsed(parseStrategy(prompt));
      return;
    }
    setBusy(true);
    try {
      setAi(await api<LlmResult>("/api/ai/strategy", { method: "POST", json: { prompt, mode } }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const ok = parsed && (parsed.strategy.longEntry.conditions.length > 0 || parsed.strategy.shortEntry.conditions.length > 0);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-accent/20 bg-[radial-gradient(120%_100%_at_0%_0%,rgb(139_124_255/0.12),transparent_60%)] p-4">
        <div className="flex items-center gap-2 text-[13.5px] font-semibold text-ink">
          <Sparkles className="size-4 text-accent" /> Describe your idea in plain English
        </div>
        <p className="mt-1 text-[12px] leading-relaxed text-ink-3">
          Mention entries, exits and risk — indicators, levels, crossovers, stops, targets and time limits are all understood. You can always fine-tune the result in the Visual builder.
        </p>
        <Textarea
          className="mt-3 min-h-[112px] bg-bg/60 text-[13.5px]"
          placeholder="e.g. Buy when RSI 14 drops below 30 while price is above the 200 SMA; sell when RSI crosses above 60. 5% stop loss."
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) build();
          }}
        />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {llm?.available && (
            <Segmented
              size="sm"
              value={engine}
              onChange={setEngine}
              options={[
                { value: "builtin", label: "Built-in", icon: <Wand2 className="size-3.5" /> },
                { value: "llm", label: llm.model ?? "AI model", icon: <Cpu className="size-3.5" /> },
              ]}
            />
          )}
          {engine === "llm" && (
            <Segmented
              size="sm"
              value={mode}
              onChange={setMode}
              options={[
                { value: "visual", label: "Rules" },
                { value: "code", label: "Code" },
              ]}
            />
          )}
          <Button variant="primary" size="sm" className="ml-auto" onClick={build} loading={busy} disabled={!prompt.trim() || (engine === "llm" && !user)}>
            Build strategy <ArrowRight className="size-3.5" />
          </Button>
        </div>
        {engine === "llm" && !user && <p className="mt-2 text-[12px] text-warn">Sign in to use the AI model.</p>}
      </div>

      {!parsed && !ai && (
        <div>
          <div className="mb-2 text-[11.5px] font-semibold uppercase tracking-[0.1em] text-ink-3">Try an example</div>
          <div className="space-y-1.5">
            {EXAMPLE_PROMPTS.map((p) => (
              <button
                key={p}
                onClick={() => {
                  setPrompt(p);
                  setParsed(parseStrategy(p));
                  setEngine("builtin");
                }}
                className="block w-full rounded-xl border border-line bg-surface/40 px-3 py-2 text-left text-[12.5px] leading-relaxed text-ink-2 transition-colors hover:border-line-strong hover:text-ink"
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div className="flex gap-2 rounded-xl border border-bad/30 bg-bad/5 p-3 text-[12.5px] text-ink-2">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-bad" />
          <span>
            {error}{" "}
            <button className="text-accent hover:underline" onClick={() => (setEngine("builtin"), setParsed(parseStrategy(prompt)), setError(null))}>
              Use the built-in parser instead
            </button>
          </span>
        </div>
      )}

      {parsed && (
        <div className="animate-fade-up rounded-2xl border border-line bg-surface/40 p-4">
          <div className="text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-3">What I understood</div>
          <ul className="mt-2.5 space-y-1.5">
            {parsed.understood.map((u) => (
              <li key={u} className="flex gap-2 text-[13px] text-ink">
                <Check className="mt-0.5 size-4 shrink-0 text-good" /> {u}
              </li>
            ))}
            <li className="flex gap-2 text-[13px] text-ink-2">
              <Check className="mt-0.5 size-4 shrink-0 text-good" /> Direction: {parsed.direction === "both" ? "long & short" : `${parsed.direction} only`}
            </li>
          </ul>
          {parsed.unparsed.length > 0 && (
            <div className="mt-3 rounded-xl border border-warn/25 bg-warn/5 p-3">
              <div className="flex items-center gap-1.5 text-[12px] font-medium text-warn">
                <AlertTriangle className="size-3.5" /> Not understood — add these by hand in the Visual builder
              </div>
              <ul className="mt-1.5 space-y-1 text-[12.5px] text-ink-2">
                {parsed.unparsed.map((u) => (
                  <li key={u}>“{u}”</li>
                ))}
              </ul>
            </div>
          )}
          <Button variant="primary" size="sm" className="mt-4 w-full" disabled={!ok} onClick={() => onApplyVisual(parsed.strategy, parsed.direction)}>
            Use these rules
          </Button>
        </div>
      )}

      {ai && (
        <div className="animate-fade-up rounded-2xl border border-line bg-surface/40 p-4">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold uppercase tracking-[0.1em] text-ink-3">AI draft</span>
            {ai.model && <Badge tone="accent">{ai.model}</Badge>}
          </div>
          {ai.explanation && <p className="mt-2 text-[13px] leading-relaxed text-ink-2">{ai.explanation}</p>}
          {ai.code && <pre className="mt-3 max-h-60 overflow-auto rounded-xl border border-line bg-[#070a12] p-3 font-mono text-[11.5px] leading-relaxed text-ink-2">{ai.code}</pre>}
          <p className={cn("mt-3 text-[11.5px] text-ink-3")}>AI output can be wrong. Review the rules, then run — the lookahead test will flag any use of future data.</p>
          <Button
            variant="primary"
            size="sm"
            className="mt-3 w-full"
            onClick={() => (ai.code ? onApplyCode(ai.code) : ai.visual && onApplyVisual(ai.visual, ai.direction ?? "long"))}
          >
            {ai.code ? "Open in code editor" : "Use these rules"}
          </Button>
        </div>
      )}
    </div>
  );
}
