import { ReleaseNotes } from "@/components/release-notes";
import { cn } from "@/lib/cn";
import { formatReleaseDate, type LatestRelease, releaseTitle } from "@/lib/downloads";
import { changelogRoute } from "@/lib/shared";
import { ChevronRightIcon } from "lucide-react";
import Link from "next/link";

export function ReleaseTimeline({ releases }: { releases: LatestRelease[] }) {
  if (releases.length === 0) return null;

  return (
    <div className="mx-auto mt-16 max-w-2xl">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="font-semibold tracking-tight">Recent releases</h3>
        <Link href={`${changelogRoute}/`} className="text-sm underline underline-offset-4">
          All releases
        </Link>
      </div>
      <ol className="mt-5 border-l border-fd-border">
        {releases.map((release, index) => (
          <li key={release.tag_name} className="relative pb-8 pl-6 last:pb-0">
            <span
              aria-hidden
              className={cn("absolute top-2 -left-[5px] size-2.5 rounded-full", index === 0 ? "bg-fd-primary" : "bg-fd-muted-foreground")}
            />
            <div className="flex flex-wrap items-baseline gap-x-3">
              <span className="font-semibold">{releaseTitle(release)}</span>
              <span className="font-mono text-xs text-fd-muted-foreground tabular-nums">
                {release.tag_name} · {formatReleaseDate(release.published_at)}
              </span>
            </div>
            <details open={index === 0} className="fold group mt-3 rounded-xl border border-fd-border bg-fd-card">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-fd-ring [&::-webkit-details-marker]:hidden">
                <ChevronRightIcon aria-hidden className="size-4 text-fd-muted-foreground transition-transform duration-200 group-open:rotate-90 motion-reduce:transition-none" />
                What&apos;s new
              </summary>
              <div className="px-4 pb-4 pl-10">
                <ReleaseNotes body={release.body} heading="h4" />
              </div>
            </details>
          </li>
        ))}
      </ol>
    </div>
  );
}
