import { ButtonLink } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-32 text-center">
      <div className="num text-[64px] font-semibold tracking-tight text-gradient">404</div>
      <h1 className="mt-2 text-2xl font-semibold text-ink">This page isn&apos;t on the chart.</h1>
      <p className="mt-2 text-[15px] text-ink-2">The link may be old, or the strategy may have been made private.</p>
      <div className="mt-8 flex gap-3">
        <ButtonLink href="/" variant="secondary">
          Home
        </ButtonLink>
        <ButtonLink href="/lab" variant="primary">
          Strategy Lab
        </ButtonLink>
      </div>
    </div>
  );
}
