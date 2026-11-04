import type { Metadata } from "next";
import { Suspense } from "react";
import { BadgeCheck, Users } from "lucide-react";
import { Gallery } from "@/components/community/gallery";
import { SiteFooter } from "@/components/site/header";
import { Badge, ButtonLink } from "@/components/ui";

export const metadata: Metadata = {
  title: "Community bots",
  description: "Explore public trading strategies with verified backtests. Re-run them on live data, fork them and make them yours.",
};

export default function CommunityPage() {
  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div className="glow pointer-events-none absolute -top-48 right-0 h-[380px] w-[760px]" />
        <div className="relative mx-auto flex max-w-[1400px] flex-col gap-6 px-4 py-12 sm:px-6 md:flex-row md:items-end">
          <div className="flex-1">
            <Badge tone="accent">
              <Users className="size-3" /> Community
            </Badge>
            <h1 className="mt-4 text-4xl font-semibold tracking-tight text-ink">Public bots, honestly tested.</h1>
            <p className="mt-3 max-w-2xl text-[16px] leading-relaxed text-ink-2">
              Every card shows the strategy&apos;s real backtest. No-code bots are re-run on our server before they&apos;re listed{" "}
              <BadgeCheck className="inline size-4 text-accent-2" /> — open any bot to see the full report, re-test it on another market, or fork it.
            </p>
          </div>
          <ButtonLink href="/lab" variant="primary">
            Publish your bot
          </ButtonLink>
        </div>
      </section>
      <section className="mx-auto w-full max-w-[1400px] px-4 py-8 sm:px-6">
        <Suspense>
          <Gallery />
        </Suspense>
      </section>
      <SiteFooter />
    </>
  );
}
