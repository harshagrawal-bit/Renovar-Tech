"use client";

import { useCallback, useEffect, useState } from "react";
import type { Answers } from "@/lib/roadmap";
import { api } from "./api";
import { useSession } from "./session";

export interface Progress {
  signedIn: boolean;
  lessons: Record<string, { score: number | null; at: number }>;
  events: string[];
  profile: { answers: Answers | null; track: string; updatedAt: number } | null;
}

const EMPTY: Progress = { signedIn: false, lessons: {}, events: [], profile: null };
let shared: Promise<Progress> | null = null;
const listeners = new Set<(p: Progress) => void>();

function fetchProgress(force = false): Promise<Progress> {
  if (!shared || force) {
    shared = api<Progress>("/api/progress").catch(() => EMPTY);
    shared.then((p) => listeners.forEach((l) => l(p)));
  }
  return shared;
}

/** Lesson completions, roadmap milestones and questionnaire answers for the signed-in user. */
export function useProgress() {
  const { user, loading: sessionLoading } = useSession();
  const [progress, setProgress] = useState<Progress | null>(null);

  useEffect(() => {
    if (sessionLoading) return;
    let alive = true;
    const l = (p: Progress) => alive && setProgress(p);
    listeners.add(l);
    fetchProgress(!!user !== !!progress?.signedIn).then(l);
    return () => {
      alive = false;
      listeners.delete(l);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, sessionLoading]);

  const refresh = useCallback(() => fetchProgress(true), []);

  const completeLesson = useCallback(
    async (key: string, score?: number | null) => {
      if (!user) return false;
      await api("/api/progress", { method: "POST", json: { type: "lesson", key, score } });
      await fetchProgress(true);
      return true;
    },
    [user],
  );

  return { progress, loading: !progress, refresh, completeLesson, signedIn: !!user };
}
