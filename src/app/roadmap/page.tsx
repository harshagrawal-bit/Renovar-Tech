import type { Metadata } from "next";
import { Roadmap } from "@/components/app/roadmap";
import { SiteFooter } from "@/components/site/header";
import { lessonIndex } from "@/lib/server/content";

export const metadata: Metadata = {
  title: "Your roadmap",
  description: "Answer five questions and get a personalised learning path of lessons and hands-on milestones.",
};

export default function RoadmapPage() {
  return (
    <>
      <div className="mx-auto w-full max-w-[1100px] px-4 py-10 sm:px-6">
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-semibold tracking-tight text-ink sm:text-4xl">Your path from idea to robust algo</h1>
          <p className="mx-auto mt-3 max-w-2xl text-[15.5px] text-ink-2">A personalised sequence of lessons and hands-on milestones in the Strategy Lab, based on your experience, coding comfort and goals.</p>
        </div>
        <Roadmap index={lessonIndex()} />
      </div>
      <SiteFooter />
    </>
  );
}
