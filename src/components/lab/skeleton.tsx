import { Skeleton } from "../ui";

export function LabSkeleton() {
  return (
    <div className="mx-auto w-full max-w-[1640px] px-4 py-5 sm:px-6">
      <Skeleton className="h-[116px] rounded-2xl" />
      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(420px,480px)_1fr]">
        <Skeleton className="h-[680px] rounded-2xl" />
        <Skeleton className="h-[680px] rounded-2xl" />
      </div>
    </div>
  );
}
