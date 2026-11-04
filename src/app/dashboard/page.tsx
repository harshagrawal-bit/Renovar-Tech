import type { Metadata } from "next";
import { Dashboard } from "@/components/app/dashboard";
import { RequireUser } from "@/components/app/require-user";
import { lessonIndex } from "@/lib/server/content";

export const metadata: Metadata = { title: "Dashboard" };

export default function Page() {
  return (
    <RequireUser>
      <Dashboard index={lessonIndex()} />
    </RequireUser>
  );
}
