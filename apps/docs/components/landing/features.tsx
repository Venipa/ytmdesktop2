"use client";

import { DiscordIcon, LastFmIcon, ListenBrainzIcon } from "@/components/icons";
import { cn } from "@/lib/cn";
import { changelogRoute, docsRoute } from "@/lib/shared";
import { CheckIcon, InfinityIcon, LayoutGridIcon, PlugIcon, SquareCodeIcon } from "lucide-react";
import Link from "next/link";
import { type CSSProperties, type ReactNode, useEffect, useRef, useState } from "react";
import { CursorArrow, Taskbar } from "./app-window";
import { Cover, LYRICS, SongContext, SONGS, SongText } from "./songs";
import { TrayPopup } from "./tray-popup";
import { useInView } from "./use-in-view";

/** Design width of a demo in px; it is scaled to its tile. */
const DEMO_WIDTH = 400;

function Demo({ className, children }: { className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  useEffect(() => {
    if (!ref.current) return;
    const observer = new ResizeObserver(([entry]) => entry && setScale(entry.contentRect.width / DEMO_WIDTH));
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={ref} aria-hidden className="demo-slot">
      <div className={cn("demo", className)} style={{ transform: `scale(${scale})` }}>
        {children}
      </div>
    </div>
  );
}

function NowPlaying() {
  return (
    <div className="now-playing">
      <Cover />
      <div className="grow">
        <div className="strong">
          <SongText field="title" />
        </div>
        <div className="soft">
          <SongText field="artist" />
        </div>
        <div className="track">
          <span />
        </div>
      </div>
    </div>
  );
}

function LyricsDemo() {
  const [line, setLine] = useState(0);
  return (
    <Demo>
      <div className="lines" style={{ transform: `translateY(${-line * 44}px)` }}>
        {LYRICS.map((text, i) => (
          <p key={text} data-on={i === line}>
            {i === line ? <span className="sweep" onAnimationEnd={() => setLine((line + 1) % LYRICS.length)} /> : null}
            {text}
          </p>
        ))}
      </div>
    </Demo>
  );
}

function TrayDemo() {
  return (
    <Demo className="desk">
      <TrayPopup />
      <Taskbar />
      <CursorArrow className="tray-mouse" />
    </Demo>
  );
}

function DiscordDemo() {
  return (
    <Demo className="desk">
      <div className="discord">
        <div className="soft">Listening to YouTube Music</div>
        <NowPlaying />
        <div className="button">Open in Browser</div>
      </div>
    </Demo>
  );
}

function ObsDemo() {
  return (
    <Demo className="stream">
      <div className="live">
        <span />
        LIVE
      </div>
      <div className="stream-card">
        <NowPlaying />
      </div>
    </Demo>
  );
}

function ScrobbleDemo() {
  return (
    <Demo className="scrobble">
      <NowPlaying />
      <div className="half">half of the song</div>
      {[
        { name: "Last.fm", Icon: LastFmIcon },
        { name: "ListenBrainz", Icon: ListenBrainzIcon },
      ].map(({ name, Icon }) => (
        <div key={name} className="service">
          <Icon />
          {name}
          <span className="sent">
            <CheckIcon />
          </span>
        </div>
      ))}
    </Demo>
  );
}

/** Measured for v1.10.0 on one Windows PC with a 144 Hz screen. */
function CpuDemo() {
  return (
    <Demo className="cpu">
      <div className="bar">
        Before
        <span />
        <strong>12%</strong>
      </div>
      <div className="bar now-bar">
        Now
        <span />
        <strong>4%</strong>
      </div>
      <p>CPU while music plays, share of one core. Measured on one Windows PC.</p>
    </Demo>
  );
}

const demos = [
  { title: "Synced lyrics", text: "The current line fills while you listen.", href: `${docsRoute}/features/lyrics/`, demo: <LyricsDemo />, className: "md:col-span-3" },
  { title: "Tray player", text: "Controls one click away from the taskbar.", href: `${docsRoute}/features/tray-view/`, demo: <TrayDemo />, className: "md:col-span-3" },
  { title: "Discord status", text: "Friends see what you play.", href: `${docsRoute}/features/discord/`, demo: <DiscordDemo />, className: "md:col-span-2" },
  { title: "OBS overlay", text: "Now playing on your stream.", href: `${docsRoute}/features/obs/`, demo: <ObsDemo />, className: "md:col-span-2" },
  {
    title: "Scrobbling",
    text: "Last.fm and ListenBrainz, on their own or together.",
    href: `${docsRoute}/features/lastfm/`,
    demo: <ScrobbleDemo />,
    className: "md:col-span-2",
  },
  {
    title: "Light on CPU",
    text: "A third of what it needed before v1.10.0.",
    href: `${changelogRoute}/`,
    demo: <CpuDemo />,
    className: "md:col-span-2 md:row-span-2",
  },
];

const small = [
  { Icon: LayoutGridIcon, title: "Stream Deck", text: "Playback keys with the cover.", href: `${docsRoute}/integrations/streamdeck/` },
  { Icon: InfinityIcon, title: 'No more "Continue watching?"', text: "A switch keeps the music playing.", href: `${docsRoute}/features/ui-enhancements/` },
  { Icon: SquareCodeIcon, title: "Custom scripts", text: "Run your own JavaScript on the page.", href: `${docsRoute}/features/scripts/` },
  { Icon: PlugIcon, title: "Local API", text: "Control the player from other apps.", href: `${docsRoute}/api/` },
];

const tile =
  "flex flex-col justify-end gap-4 rounded-xl border border-fd-border bg-fd-card p-4 transition-[border-color] hover:border-white/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-fd-ring";

function TileText({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <h3 className="font-semibold tracking-tight">{title}</h3>
      <p className="mt-1 text-sm text-pretty text-fd-muted-foreground">{text}</p>
    </div>
  );
}

export function Features() {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref);
  const [song, setSong] = useState(0);

  return (
    <section
      ref={ref}
      aria-labelledby="features-title"
      className="landing relative"
      data-paused={!inView}
      style={{ "--tint": SONGS[song]?.color } as CSSProperties}
    >
      {/* Its loop is the length of a demo song, so the song changes exactly when every demo starts over. */}
      <span aria-hidden className="song-clock" onAnimationIteration={() => setSong((current) => (current + 1) % SONGS.length)} />
      <h2 id="features-title" className="text-3xl font-semibold tracking-tight text-balance md:text-4xl">
        Built for desktop listening
      </h2>
      <SongContext value={song}>
        <ul className="mt-8 grid gap-3 md:grid-cols-6">
          {demos.map(({ demo, className, href, ...text }) => (
            <li key={text.title} className={cn("grid", className)}>
              <Link href={href} className={tile}>
                {demo}
                <TileText {...text} />
              </Link>
            </li>
          ))}
          {small.map(({ href, Icon, ...text }) => (
            <li key={text.title} className="grid md:col-span-2">
              <Link href={href} className={cn(tile, "justify-between")}>
                <Icon aria-hidden className="size-5" />
                <TileText {...text} />
              </Link>
            </li>
          ))}
        </ul>
      </SongContext>
    </section>
  );
}
