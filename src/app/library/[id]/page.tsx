import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { AlertTriangle, ArrowUpRight, BookOpen, ChevronRight, Code2, FlaskConical, Lightbulb, ListChecks, Scale, Workflow } from "lucide-react";
import { LiveReport } from "@/components/library/live-report";
import { EvidenceBadge } from "@/components/library/screener";
import { SiteFooter } from "@/components/site/header";
import { Badge, ButtonLink } from "@/components/ui";
import { describeGroup, describeRisk, RULE_GROUPS } from "@/lib/describe";
import { labHref, LIBRARY, LIBRARY_MAP, scholarUrl, type LibraryEntry } from "@/lib/library";

export function generateStaticParams() {
  return LIBRARY.map((e) => ({ id: e.id }));
}

export async function generateMetadata({ params }: PageProps<"/library/[id]">): Promise<Metadata> {
  const e = LIBRARY_MAP[(await params).id];
  return e ? { title: e.name, description: e.tagline } : {};
}

const COMPLEXITY = ["", "Simple", "Moderate", "Advanced"];

export default async function LibraryEntryPage({ params }: PageProps<"/library/[id]">) {
  const e = LIBRARY_MAP[(await params).id];
  if (!e) notFound();
  const related = e.related.map((id) => LIBRARY_MAP[id]).filter(Boolean);

  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div className="glow pointer-events-none absolute -top-48 right-0 h-[380px] w-[760px]" />
        <div className="relative mx-auto max-w-[1400px] px-4 py-10 sm:px-6">
          <nav className="flex items-center gap-1.5 text-[13px] text-ink-3">
            <Link href="/library" className="hover:text-ink">
              Research Library
            </Link>
            <ChevronRight className="size-3.5" />
            <span className="text-ink-2">{e.category}</span>
          </nav>
          <div className="mt-5 flex flex-col gap-6 lg:flex-row lg:items-end">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <EvidenceBadge evidence={e.evidence} />
                <Badge tone={e.implementation === "Direct" ? "accent" : "warn"}>{e.implementation === "Direct" ? "Direct implementation" : "Adapted from the source"}</Badge>
                <Badge>{e.doc.kind === "code" ? <><Code2 className="size-3" /> Code</> : <><Workflow className="size-3" /> No-code</>}</Badge>
              </div>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight text-ink sm:text-4xl">{e.name}</h1>
              <p className="mt-2 max-w-3xl text-[16px] leading-relaxed text-ink-2">{e.tagline}</p>
            </div>
            <ButtonLink href={labHref(e)} variant="primary">
              <FlaskConical className="size-4" /> Open in Strategy Lab
            </ButtonLink>
          </div>
          <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-5 text-[13px] sm:grid-cols-3 lg:grid-cols-6">
            {[
              ["Category", e.category],
              ["Markets", e.assetClasses.join(", ")],
              ["Rebalancing", e.rebalancing],
              ["Typical holding", e.holding],
              ["Complexity", COMPLEXITY[e.complexity]],
              ["Sources", `${e.sources.length} ${e.sources.length > 1 ? "references" : "reference"}`],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-[11px] font-medium uppercase tracking-[0.08em] text-ink-3">{k}</dt>
                <dd className="mt-1 font-medium text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="mx-auto w-full max-w-[1400px] px-4 py-10 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
          <article className="min-w-0 space-y-8 text-[15px] leading-relaxed text-ink-2">
            <Section icon={<Lightbulb className="size-4 text-accent" />} title="The idea">
              <p>{e.idea}</p>
            </Section>
            <Section icon={<Scale className="size-4 text-accent" />} title="Why it might work">
              <Bullets items={e.why} />
            </Section>
            <Section icon={<ListChecks className="size-4 text-accent" />} title="Rules">
              <ol className="list-decimal space-y-1.5 pl-5 marker:text-ink-3">
                {e.rules.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ol>
            </Section>
            <Section icon={<Workflow className="size-4 text-accent" />} title="How our version differs from the source">
              <p>{e.ourVersion}</p>
            </Section>
            <Section icon={<AlertTriangle className="size-4 text-warn" />} title="Caveats & failure modes">
              <Bullets items={e.caveats} />
            </Section>
            <Section icon={<BookOpen className="size-4 text-accent" />} title="Sources">
              <ul className="space-y-3">
                {e.sources.map((s) => (
                  <li key={s.title} className="text-[14px]">
                    <span className="text-ink-2">{s.authors}</span> ({s.year}). <span className="font-medium text-ink">{s.title}</span>. <i className="text-ink-3">{s.venue}</i>.{" "}
                    <a href={scholarUrl(s)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 whitespace-nowrap text-[12.5px] font-medium text-accent hover:underline">
                      Find {s.kind === "book" ? "book" : "paper"} <ArrowUpRight className="size-3" />
                    </a>
                  </li>
                ))}
              </ul>
            </Section>
          </article>

          <aside className="space-y-5 lg:sticky lg:top-20 lg:self-start">
            <RulesCard e={e} />
            <div className="glass rounded-2xl p-5">
              <div className="text-[14px] font-semibold text-ink">Make it your own</div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-3">
                Open it in the Lab to change parameters, add a stop or trend filter, sweep the parameters in the Robustness tab, then save or publish your version to the Community.
              </p>
              <ButtonLink href={labHref(e)} variant="secondary" size="sm" className="mt-3 w-full">
                <FlaskConical className="size-4" /> Open in Lab
              </ButtonLink>
            </div>
          </aside>
        </div>

        <div className="mt-12">
          <LiveReport id={e.id} />
        </div>

        {related.length > 0 && (
          <section className="mt-14">
            <h2 className="text-[18px] font-semibold tracking-tight text-ink">Related strategies</h2>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((r) => (
                <Link key={r.id} href={`/library/${r.id}`} className="glass group rounded-2xl p-4 transition-colors hover:border-line-strong">
                  <div className="flex flex-wrap gap-1">
                    <Badge>{r.category}</Badge>
                    <EvidenceBadge evidence={r.evidence} />
                  </div>
                  <div className="mt-2.5 flex items-center gap-1 font-semibold text-ink">
                    {r.name} <ArrowUpRight className="size-3.5 text-ink-3 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                  </div>
                  <p className="mt-1 text-[12.5px] leading-relaxed text-ink-3">{r.tagline}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        <p className="mt-12 text-[12px] leading-relaxed text-ink-3">
          Educational content. Summaries are our own words; consult the original sources for their exact methods and results. Past performance — in a paper or a backtest — does not guarantee future returns.
        </p>
      </div>
      <SiteFooter />
    </>
  );
}

function Section({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2.5 flex items-center gap-2 text-[17px] font-semibold tracking-tight text-ink">
        {icon} {title}
      </h2>
      {children}
    </section>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="space-y-1.5">
      {items.map((x) => (
        <li key={x} className="flex gap-2.5">
          <span className="mt-[9px] size-1.5 shrink-0 rounded-full bg-ink-3" />
          <span>{x}</span>
        </li>
      ))}
    </ul>
  );
}

function RulesCard({ e }: { e: LibraryEntry }) {
  const v = e.doc.visual;
  return (
    <div className="glass rounded-2xl p-5">
      <div className="text-[14px] font-semibold text-ink">Rules as implemented</div>
      <p className="mt-1 text-[12px] text-ink-3">Exactly what runs in the backtest below.</p>
      {v ? (
        <div className="mt-3 space-y-4 text-[13px]">
          {RULE_GROUPS.map((g) => {
            const lines = describeGroup(v[g.key]);
            if (!lines.length) return null;
            const logic = v[g.key].logic === "any" ? "OR" : "AND";
            return (
              <div key={g.key}>
                <div className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-ink-3">{g.label}</div>
                <ul className="mt-1.5 space-y-1">
                  {lines.map((l, k) => (
                    <li key={k} className="num text-ink-2">
                      {k > 0 && <span className="mr-1 text-[10.5px] font-semibold text-ink-3">{logic}</span>}
                      {l}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          {describeRisk(v.risk).length > 0 && (
            <div>
              <div className="text-[11.5px] font-semibold uppercase tracking-[0.1em] text-ink-3">Risk</div>
              <ul className="mt-1.5 space-y-1 text-ink-2">
                {describeRisk(v.risk).map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      ) : (
        <pre className="mt-3 max-h-[420px] overflow-auto rounded-xl border border-line bg-[#070a12] p-3 font-mono text-[11.5px] leading-relaxed text-ink-2">{e.doc.code}</pre>
      )}
    </div>
  );
}
