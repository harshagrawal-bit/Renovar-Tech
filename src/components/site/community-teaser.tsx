"use client";

import { useEffect, useState } from "react";
import type { StrategyDTO } from "@/lib/server/strategies";
import { api } from "@/lib/client/api";
import { StrategyCard } from "../community/strategy-card";

export function CommunityTeaser() {
  const [items, setItems] = useState<StrategyDTO[] | null>(null);
  useEffect(() => {
    api<{ strategies: StrategyDTO[] }>("/api/community?sort=top")
      .then((r) => setItems(r.strategies.slice(0, 3)))
      .catch(() => setItems([]));
  }, []);
  if (!items?.length) return null;
  return (
    <div className="mt-10 grid gap-4 md:grid-cols-3">
      {items.map((s) => (
        <StrategyCard key={s.id} s={s} />
      ))}
    </div>
  );
}
