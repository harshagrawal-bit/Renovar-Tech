import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthForm } from "@/components/site/auth-form";

export const metadata: Metadata = { title: "Create account" };

export default function Page() {
  return (
    <Suspense fallback={<div className="flex-1" />}>
      <AuthForm mode="signup" />
    </Suspense>
  );
}
