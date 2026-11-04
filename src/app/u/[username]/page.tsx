import type { Metadata } from "next";
import { Suspense } from "react";
import { PublicProfile } from "@/components/app/profile";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Profile" };

export default function Page({ params }: PageProps<"/u/[username]">) {
  return (
    <Suspense fallback={<Skeleton className="mx-auto my-10 h-80 w-full max-w-5xl rounded-2xl" />}>
      {params.then(({ username }) => (
        <PublicProfile username={username} />
      ))}
    </Suspense>
  );
}
