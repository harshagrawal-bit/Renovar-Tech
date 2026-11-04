import Link from "next/link";
import type { ReactNode } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import { AlertTriangle, ArrowRight, FlaskConical, Info, KeyRound, Lightbulb } from "lucide-react";
import { TEMPLATE_MAP } from "@/engine/templates";
import { Quiz, type QuizData } from "./quiz";

// Minimal hast shapes — enough for the two tiny rehype plugins below.
type HastNode = { type: string; tagName?: string; value?: string; properties?: Record<string, unknown>; children?: HastNode[] };

export const slugify = (s: string) =>
  s
    .toLowerCase()
    .replace(/[`*_$\\]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const textOf = (n: HastNode): string => (n.type === "text" ? (n.value ?? "") : (n.children ?? []).map(textOf).join(""));

/** `> [!TIP]` → blockquote[data-callout=tip] with the marker removed. */
function rehypeCallouts() {
  const walk = (n: HastNode) => {
    if (n.type === "element" && n.tagName === "blockquote") {
      const p = n.children?.find((c) => c.type === "element" && c.tagName === "p");
      const first = p?.children?.[0];
      const m = first?.type === "text" ? first.value?.match(/^\s*\[!(TIP|NOTE|WARNING|KEY)\]\s*/i) : null;
      if (m && first) {
        first.value = first.value!.slice(m[0].length);
        n.properties = { ...n.properties, dataCallout: m[1].toLowerCase() };
      }
    }
    n.children?.forEach(walk);
  };
  return (tree: HastNode) => walk(tree);
}

/** Stable ids on h2 for the table of contents. */
function rehypeHeadingIds() {
  const walk = (n: HastNode) => {
    if (n.type === "element" && n.tagName === "h2") n.properties = { ...n.properties, id: slugify(textOf(n)) };
    n.children?.forEach(walk);
  };
  return (tree: HastNode) => walk(tree);
}

const CALLOUT: Record<string, { label: string; icon: ReactNode; cls: string }> = {
  tip: { label: "Tip", icon: <Lightbulb className="size-4" />, cls: "border-accent-2/30 bg-accent-2/[0.05] text-accent-2" },
  note: { label: "Note", icon: <Info className="size-4" />, cls: "border-info/30 bg-info/[0.05] text-info" },
  warning: { label: "Watch out", icon: <AlertTriangle className="size-4" />, cls: "border-warn/30 bg-warn/[0.05] text-warn" },
  key: { label: "Key takeaway", icon: <KeyRound className="size-4" />, cls: "border-accent/35 bg-accent/[0.07] text-[#c4bbff]" },
};

interface LabSpec {
  template?: string;
  symbol?: string;
  source?: string;
  interval?: string;
  title?: string;
  description?: string;
}

function LabCard({ spec }: { spec: LabSpec }) {
  const t = spec.template ? TEMPLATE_MAP[spec.template] : undefined;
  const q = new URLSearchParams();
  if (spec.template) q.set("template", spec.template);
  if (spec.symbol) q.set("symbol", spec.symbol);
  if (spec.source) q.set("source", spec.source);
  if (spec.interval) q.set("interval", spec.interval);
  return (
    <div className="not-prose relative my-8 overflow-hidden rounded-2xl border border-accent/25 bg-[radial-gradient(120%_120%_at_0%_0%,rgb(139_124_255/0.14),transparent_55%),radial-gradient(100%_100%_at_100%_100%,rgb(62_230_196/0.08),transparent_50%)] p-5">
      <div className="flex items-start gap-4">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-accent to-accent-2 text-[#0b0820]">
          <FlaskConical className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-accent">Hands-on lab</div>
          <div className="mt-1 text-[16px] font-semibold leading-snug text-ink">{spec.title ?? `Try ${t?.name ?? "it"} in the Strategy Lab`}</div>
          {spec.description && <p className="mt-2 text-[14px] leading-relaxed text-ink-2">{spec.description}</p>}
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Link
              href={`/lab?${q.toString()}`}
              className="inline-flex h-9 items-center gap-2 rounded-xl bg-[linear-gradient(135deg,#a99cff,#8b7cff_45%,#5fe3cf)] px-4 text-[13px] font-semibold text-[#0b0820] no-underline hover:brightness-110"
            >
              Open in Strategy Lab <ArrowRight className="size-4" />
            </Link>
            <span className="num text-[12px] text-ink-3">
              {t?.name ?? spec.template}
              {spec.symbol ? ` · ${spec.symbol}` : ""}
              {spec.interval ? ` · ${spec.interval}` : ""}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

const components: Components = {
  pre({ node, children }) {
    const code = (node as HastNode | undefined)?.children?.[0];
    const cls = (code?.properties?.className as string[] | undefined) ?? [];
    const lang = cls.find((c) => c.startsWith("language-"))?.slice(9);
    if (code && (lang === "lab" || lang === "quiz")) {
      try {
        const data = JSON.parse(textOf(code));
        if (lang === "lab") return <LabCard spec={data as LabSpec} />;
        return <Quiz data={data as QuizData} />;
      } catch {
        return <pre>{children}</pre>;
      }
    }
    return <pre>{children}</pre>;
  },
  blockquote({ node, children }) {
    const type = (node as HastNode | undefined)?.properties?.dataCallout as string | undefined;
    const c = type ? CALLOUT[type] : undefined;
    if (!c) return <blockquote className="border-l-2 border-line-strong pl-4 italic text-ink-2">{children}</blockquote>;
    return (
      <aside className={`my-6 rounded-2xl border px-5 py-4 ${c.cls}`}>
        <div className="flex items-center gap-2 text-[12px] font-semibold uppercase tracking-[0.1em]">
          {c.icon} {c.label}
        </div>
        <div className="mt-2 text-[15.5px] leading-relaxed text-ink-2 [&>*+*]:mt-3 [&_strong]:text-ink">{children}</div>
      </aside>
    );
  },
  a({ href, children }) {
    if (href?.startsWith("/")) return <Link href={href}>{children}</Link>;
    return (
      <a href={href} target="_blank" rel="noreferrer noopener">
        {children}
      </a>
    );
  },
};

export function LessonMarkdown({ source }: { source: string }) {
  return (
    <div className="prose-lesson">
      <ReactMarkdown remarkPlugins={[remarkGfm, remarkMath]} rehypePlugins={[rehypeKatex, rehypeCallouts, rehypeHeadingIds]} components={components}>
        {source}
      </ReactMarkdown>
    </div>
  );
}

/** h2 headings for the "On this page" list. */
export function headingsOf(md: string): { id: string; text: string }[] {
  const out: { id: string; text: string }[] = [];
  let fence = false;
  for (const line of md.split("\n")) {
    if (line.startsWith("```")) fence = !fence;
    if (fence) continue;
    const m = line.match(/^##\s+(.+?)\s*$/);
    if (m) out.push({ id: slugify(m[1]), text: m[1].replace(/[`*_]/g, "") });
  }
  return out;
}
