import type { Metadata } from "next";
import { Suspense } from "react";
import { Lab } from "@/components/lab/lab";
import { LabSkeleton } from "@/components/lab/skeleton";

export const metadata: Metadata = {
  title: "Strategy Lab",
  description: "Build a trading strategy visually, in code or in plain English, then backtest it on free market data with a full professional report.",
};

export default function LabPage() {
  return (
    <Suspense fallback={<LabSkeleton />}>
      <Lab />
    </Suspense>
  );
}
