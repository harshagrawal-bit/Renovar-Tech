"use client";

import { usePathname } from "next/navigation";
import { useState } from "react";
import { CheckCircle2, GraduationCap, RotateCcw, XCircle } from "lucide-react";
import { useProgress } from "@/lib/client/progress";
import { cn } from "@/lib/format";
import { Button } from "../ui";

export interface QuizData {
  questions: { q: string; options: string[]; answer: number; explain?: string }[];
}

export function Quiz({ data }: { data: QuizData }) {
  const path = usePathname();
  const key = path.replace(/^\/learn\//, "").replace(/\/$/, "");
  const { completeLesson, signedIn } = useProgress();
  const [picked, setPicked] = useState<(number | null)[]>(() => data.questions.map(() => null));
  const [checked, setChecked] = useState(false);
  const score = picked.filter((p, k) => p === data.questions[k].answer).length;
  const total = data.questions.length;

  const check = () => {
    setChecked(true);
    if (/^[a-z0-9-]+\/[a-z0-9-]+$/.test(key)) completeLesson(key, score / total).catch(() => {});
  };

  return (
    <section className="not-prose my-10 rounded-2xl border border-line bg-surface/50 p-5 sm:p-6">
      <div className="flex items-center gap-2.5">
        <span className="grid size-9 place-items-center rounded-xl bg-accent/15 text-accent">
          <GraduationCap className="size-5" />
        </span>
        <div>
          <div className="text-[15px] font-semibold text-ink">Check your understanding</div>
          <div className="text-[12.5px] text-ink-3">
            {total} questions{signedIn ? " · your best score is saved" : " · sign in to save your score"}
          </div>
        </div>
      </div>
      <ol className="mt-5 space-y-6">
        {data.questions.map((q, k) => {
          const right = picked[k] === q.answer;
          return (
            <li key={k}>
              <div className="text-[15px] font-medium leading-relaxed text-ink">
                <span className="num mr-2 text-ink-3">{k + 1}.</span>
                {q.q}
              </div>
              <div className="mt-3 grid gap-2">
                {q.options.map((o, j) => {
                  const chosen = picked[k] === j;
                  const showRight = checked && j === q.answer;
                  const showWrong = checked && chosen && j !== q.answer;
                  return (
                    <button
                      key={j}
                      disabled={checked}
                      onClick={() => setPicked((p) => p.map((x, i) => (i === k ? j : x)))}
                      className={cn(
                        "flex items-start gap-3 rounded-xl border px-3.5 py-2.5 text-left text-[14px] leading-relaxed transition-colors",
                        showRight
                          ? "border-good/40 bg-good/10 text-ink"
                          : showWrong
                            ? "border-bad/40 bg-bad/10 text-ink"
                            : chosen
                              ? "border-accent/50 bg-accent/10 text-ink"
                              : "border-line text-ink-2 hover:border-line-strong hover:bg-white/[0.02]",
                      )}
                    >
                      <span
                        className={cn(
                          "mt-1 grid size-4 shrink-0 place-items-center rounded-full border",
                          chosen || showRight ? "border-transparent" : "border-line-strong",
                          showRight ? "bg-good" : showWrong ? "bg-bad" : chosen ? "bg-accent" : "",
                        )}
                      />
                      {o}
                    </button>
                  );
                })}
              </div>
              {checked && (
                <div className={cn("mt-2.5 flex gap-2 rounded-xl px-3.5 py-2.5 text-[13.5px] leading-relaxed", right ? "bg-good/[0.06] text-ink-2" : "bg-bad/[0.06] text-ink-2")}>
                  {right ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-good" /> : <XCircle className="mt-0.5 size-4 shrink-0 text-bad" />}
                  <span>{q.explain ?? (right ? "Correct." : `The answer is: ${q.options[q.answer]}`)}</span>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <div className="mt-6 flex items-center gap-3 border-t border-line pt-5">
        {checked ? (
          <>
            <div className="num text-[15px] font-semibold text-ink">
              {score}/{total} correct
            </div>
            <span className="text-[13px] text-ink-3">{score === total ? "Perfect — lesson complete." : "Review the explanations, then try again."}</span>
            <Button
              size="sm"
              variant="ghost"
              className="ml-auto"
              onClick={() => {
                setChecked(false);
                setPicked(data.questions.map(() => null));
              }}
            >
              <RotateCcw className="size-3.5" /> Retry
            </Button>
          </>
        ) : (
          <Button variant="primary" size="sm" onClick={check} disabled={picked.some((p) => p === null)}>
            Check answers
          </Button>
        )}
      </div>
    </section>
  );
}
