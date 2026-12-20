"use client";

import { cn } from "@/lib/cn";
import {
  type CpuArch,
  type DownloadPlatform,
  type LatestRelease,
  type ReleaseAsset,
  DOWNLOAD_PLATFORMS,
  formatBytes,
  getDownloadLabel,
  getReleasesUrl,
  groupDownloadsByPlatform,
  pickPreferredDownload,
} from "@/lib/downloads";
import { buttonVariants } from "fumadocs-ui/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "fumadocs-ui/components/ui/popover";
import { ScrollArea, ScrollViewport } from "fumadocs-ui/components/ui/scroll-area";
import { ArrowUpRightIcon, ChevronDownIcon, DownloadIcon } from "lucide-react";
import { type ComponentProps, type ReactNode, useEffect, useState } from "react";

function detectPlatform(): DownloadPlatform {
  if (typeof navigator === "undefined") {
    return "windows";
  }

  const uaData = (
    navigator as Navigator & {
      userAgentData?: { platform?: string };
    }
  ).userAgentData;
  const platform = uaData?.platform?.toLowerCase();
  if (platform) {
    if (platform.includes("mac")) return "macos";
    if (platform.includes("linux")) return "linux";
    if (platform.includes("win")) return "windows";
  }

  const ua = navigator.userAgent.toLowerCase();
  if (ua.includes("mac")) return "macos";
  if (ua.includes("linux") || ua.includes("x11")) return "linux";
  return "windows";
}

/** Only Chromium tells the processor, and only when asked this way. */
interface ArchHints {
  getHighEntropyValues?: (hints: string[]) => Promise<{ architecture?: string }>;
}

async function detectCpuArch(): Promise<CpuArch> {
  const { userAgentData } = navigator as Navigator & { userAgentData?: ArchHints };
  const hints = await userAgentData?.getHighEntropyValues?.(["architecture"]).catch(() => null);
  if (hints?.architecture === "arm") return "arm64";
  if (hints?.architecture === "x86") return "x64";

  // Safari and Firefox say "Intel" on every Mac; most Macs in use are Apple Silicon.
  const ua = navigator.userAgent.toLowerCase();
  return /mac|arm64|aarch64/.test(ua) ? "arm64" : "unknown";
}

/** macOS trusts detection; elsewhere only arm64 is detectable, so default to x64 instead of the first asset. */
function preferredArch(platform: DownloadPlatform, arch: CpuArch): CpuArch {
  if (platform === "macos") return arch;
  return arch === "arm64" ? "arm64" : "x64";
}

/** The file for the visitor's system. The server does not know it and picks Windows. */
function useDownload(release: LatestRelease | null): { asset?: ReleaseAsset; platform: DownloadPlatform } {
  const [system, setSystem] = useState<{ platform: DownloadPlatform; arch: CpuArch }>({ platform: "windows", arch: "unknown" });
  useEffect(() => {
    const platform = detectPlatform();
    detectCpuArch().then((arch) => setSystem({ platform, arch }));
  }, []);

  const { platform, arch } = system;
  const assets = release ? groupDownloadsByPlatform(release.assets)[platform] : [];
  return { asset: pickPreferredDownload(assets, preferredArch(platform, arch)), platform };
}

/** As wide as the longest label, so nothing moves when the visitor's system is known. */
function DownloadLabel({ platform }: { platform: DownloadPlatform }) {
  return (
    <span className="grid justify-items-center">
      {DOWNLOAD_PLATFORMS.map(({ id, label }) => (
        <span key={id} className={cn("col-start-1 row-start-1", id !== platform && "invisible")}>
          Download for {label}
        </span>
      ))}
    </span>
  );
}

export function DownloadButton({
  release,
  fallbackUrl,
  short,
  ...props
}: { release: LatestRelease | null; fallbackUrl: string; short?: boolean } & ComponentProps<"a">) {
  const { asset, platform } = useDownload(release);

  return (
    <a {...props} href={asset?.browser_download_url ?? fallbackUrl}>
      <DownloadIcon className={short ? "size-3.5" : "size-4"} />
      {short ? "Download" : release ? <DownloadLabel platform={platform} /> : "Download latest"}
    </a>
  );
}

const segment =
  "transition-colors hover:bg-fd-primary-foreground/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fd-ring motion-reduce:transition-none";

/** One button for the visitor's system, every other file in the menu next to it. */
export function DownloadSplitButton({ release, beta }: { release: LatestRelease | null; beta: LatestRelease | null }) {
  const { asset, platform } = useDownload(release);

  if (!release) {
    return (
      <a href={getReleasesUrl()} target="_blank" rel="noreferrer" className={cn(buttonVariants({ variant: "primary" }), "h-12 gap-2 rounded-lg px-6 text-base")}>
        Open GitHub Releases
        <ArrowUpRightIcon aria-hidden className="size-4" />
      </a>
    );
  }

  const groups = groupDownloadsByPlatform(release.assets);

  return (
    <div className="inline-flex h-12 rounded-lg bg-fd-primary text-fd-primary-foreground">
      <a
        href={asset?.browser_download_url ?? release.html_url}
        className={cn("inline-flex items-center gap-2 rounded-l-lg px-4 font-semibold sm:px-6", segment)}
      >
        <DownloadIcon aria-hidden className="size-5" />
        <DownloadLabel platform={platform} />
        <span className="min-w-12 text-right text-xs font-normal tabular-nums">{asset ? formatBytes(asset.size) : null}</span>
      </a>
      <Popover>
        <PopoverTrigger
          aria-label="More download options"
          className={cn("grid w-11 cursor-pointer place-items-center rounded-r-lg border-l border-fd-primary-foreground/20", segment)}
        >
          <ChevronDownIcon aria-hidden className="size-4" />
        </PopoverTrigger>
        <PopoverContent align="end" sideOffset={8} className="w-72 overflow-hidden bg-fd-popover p-0">
          <ScrollArea>
            {/* Radix lays the content out as a table, which grows past the menu. */}
            <ScrollViewport className="max-h-(--radix-popover-content-available-height) p-1.5 [&>div]:block!">
              {DOWNLOAD_PLATFORMS.map(({ id, label }) => {
                const others = groups[id].filter((item) => item !== asset);
                return others.length > 0 ? (
                  <div key={id} role="group" aria-label={label}>
                    <p className="px-3 pt-2 pb-1 text-xs text-fd-muted-foreground">{label}</p>
                    {others.map((item) => (
                      <MenuItem key={item.name} asset={item} />
                    ))}
                  </div>
                ) : null;
              })}
              <div className="mt-1.5 border-t border-fd-border pt-1.5">
                {beta ? <MenuLink href={beta.html_url}>Beta {beta.tag_name}</MenuLink> : null}
                <MenuLink href={getReleasesUrl()}>All releases and older versions</MenuLink>
              </div>
            </ScrollViewport>
          </ScrollArea>
        </PopoverContent>
      </Popover>
    </div>
  );
}

const menuRow =
  "flex items-center gap-3 rounded-md px-3 py-1.5 transition-colors hover:bg-fd-accent focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-fd-ring motion-reduce:transition-none";

function MenuItem({ asset }: { asset: ReleaseAsset }) {
  const label = getDownloadLabel(asset);
  return (
    <a href={asset.browser_download_url} className={menuRow}>
      <span className="font-medium whitespace-nowrap">{label.title}</span>
      <span className="min-w-0 flex-1 truncate text-xs text-fd-muted-foreground">{label.description}</span>
      <span className="text-xs whitespace-nowrap text-fd-muted-foreground tabular-nums">{formatBytes(asset.size)}</span>
    </a>
  );
}

function MenuLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={cn(menuRow, "text-fd-muted-foreground hover:text-fd-foreground")}>
      {children}
    </a>
  );
}
