import type { Metadata } from "next";
import { Suspense } from "react";
import { StrategyDetail } from "@/components/community/detail";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Community bot" };

export default function Page({ params }: PageProps<"/community/[id]">) {
  return (
    <Suspense fallback={<Skeleton className="m-8 h-96 rounded-2xl" />}>
      {params.then(({ id }) => (
        <StrategyDetail id={id} />
      ))}
    </Suspense>
  );
}
