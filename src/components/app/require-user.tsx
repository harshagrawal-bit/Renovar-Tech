"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Lock } from "lucide-react";
import { useSession } from "@/lib/client/session";
import { ButtonLink, Empty, Skeleton } from "../ui";

/** Renders children only for signed-in users; otherwise a sign-in prompt. */
export function RequireUser({ children }: { children: ReactNode }) {
  const { user, loading } = useSession();
  const path = usePathname();
  if (loading) return <Skeleton className="mx-auto my-10 h-72 w-full max-w-5xl rounded-2xl" />;
  if (!user)
    return (
      <div className="mx-auto max-w-lg px-4 py-24">
        <Empty
          icon={<Lock className="size-6 text-ink-3" />}
          title="Sign in to continue"
          action={
            <div className="flex gap-2">
              <ButtonLink href={`/login?next=${encodeURIComponent(path)}`} variant="primary">
                Sign in
              </ButtonLink>
              <ButtonLink href={`/signup?next=${encodeURIComponent(path)}`} variant="secondary">
                Create free account
              </ButtonLink>
            </div>
          }
        >
          This page shows your own strategies and progress.
        </Empty>
      </div>
    );
  return <>{children}</>;
}
