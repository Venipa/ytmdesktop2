import { DownloadButton, DownloadSplitButton } from "@/components/download";
import { JsonLd } from "@/components/json-ld";
import { Faq } from "@/components/landing/faq";
import { Features } from "@/components/landing/features";
import { Hero } from "@/components/landing/hero";
import "@/components/landing/landing.css";
import { ReleaseTimeline } from "@/components/landing/release-timeline";
import { cn } from "@/lib/cn";
import { listVisibleReleaseChannels } from "@/lib/downloads";
import {
  formatReleaseDate,
  getLatestReleasesByChannel,
  getLatestReleaseUrl,
  getRepositoryUrl,
  groupDownloadsByPlatform,
  listReleases,
  pickPrimaryDownload,
} from "@/lib/github";
import { absolutePageUrl, homeJsonLd } from "@/lib/seo";
import {
  appName,
  appTagline,
  docsRoute,
  formatStarCount,
  HERO_DOWNLOAD_ID,
  repoStars,
} from "@/lib/shared";
import { buttonVariants } from "fumadocs-ui/components/ui/button";
import { HammerIcon, PackageIcon, StarIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { alternates: { canonical: absolutePageUrl("/") } };

export default async function HomePage() {
  const [releases, recent] = await Promise.all([getLatestReleasesByChannel(), listReleases({ maxPages: 1, includePrereleases: false })]);
  const release = releases.stable ?? releases.beta ?? releases.alpha;
  const beta = release !== releases.beta && listVisibleReleaseChannels(releases).includes("beta") ? (releases.beta ?? null) : null;
  const groups = release ? groupDownloadsByPlatform(release.assets) : null;
  const anyAsset =
    (groups && (groups.windows[0] ?? groups.macos[0] ?? groups.linux[0])) ||
    (release ? pickPrimaryDownload(release.assets) : undefined);
  const downloadUrl = anyAsset?.browser_download_url ?? getLatestReleaseUrl();

  const secondary = cn(
    buttonVariants({ variant: "ghost" }),
    "gap-2 px-4 py-2 text-fd-muted-foreground hover:text-fd-foreground",
  );

  return (
    <main className="flex w-full flex-1 flex-col">
      <JsonLd data={homeJsonLd()} />
      <Hero>
        <h1 className="max-w-4xl text-5xl font-semibold tracking-[-0.035em] text-balance lg:text-6xl">
          {appTagline}
        </h1>
        <p className="mt-5 max-w-3xl text-base text-balance text-fd-muted-foreground md:text-lg">
          Last.fm, ListenBrainz, Discord, lyrics, themes and a tray player for YouTube Music.
        </p>
        <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
          <DownloadButton
            id={HERO_DOWNLOAD_ID}
            release={release ?? null}
            fallbackUrl={downloadUrl}
            className={cn(buttonVariants({ variant: "primary" }), "h-10 gap-2 rounded-lg px-5")}
          />
          <a
            href={getRepositoryUrl()}
            target="_blank"
            rel="noreferrer"
            className={cn(buttonVariants({ variant: "outline" }), "h-10 gap-2 rounded-lg px-5")}
          >
            <StarIcon className="size-4" />
            Star on GitHub
            {repoStars != null ? <span className="text-fd-muted-foreground tabular-nums">{formatStarCount(repoStars)}</span> : null}
          </a>
        </div>
      </Hero>

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-28 px-4 pt-16 pb-24 md:gap-36">
        <Features />

        <Faq />

        <section id="download" aria-labelledby="download-title" className="scroll-mt-24 border-t border-fd-border pt-16">
          <div className="text-center">
            <h2 id="download-title" className="text-3xl font-semibold tracking-tight text-balance md:text-4xl">
              Get {appName}
            </h2>
            <p className="mt-3 text-sm text-pretty text-fd-muted-foreground">
              {release ? `${release.tag_name} · ${formatReleaseDate(release.published_at)} · ` : null}
              Windows, macOS and Linux
            </p>
            <div className="mt-8">
              <DownloadSplitButton release={release ?? null} beta={beta} />
            </div>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Link href={`${docsRoute}/install/`} className={secondary}>
                <PackageIcon className="size-4" />
                Install guide
              </Link>
              <Link href={`${docsRoute}/build/`} className={secondary}>
                <HammerIcon className="size-4" />
                Build from source
              </Link>
            </div>
          </div>
          <ReleaseTimeline releases={recent.slice(0, 3)} />
        </section>
      </div>
    </main>
  );
}
