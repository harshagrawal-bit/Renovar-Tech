import type { Metadata } from "next";
import { Suspense } from "react";
import { Lab } from "@/components/lab/lab";
import { LabSkeleton } from "@/components/lab/skeleton";

export const metadata: Metadata = { title: "Strategy Lab" };

export default function SavedLabPage({ params }: PageProps<"/lab/[id]">) {
  return <Suspense fallback={<LabSkeleton />}>{params.then(({ id }) => <Lab strategyId={id} />)}</Suspense>;
}
