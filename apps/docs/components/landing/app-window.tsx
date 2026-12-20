"use client";

import { DiscordIcon, LastFmIcon, ListenBrainzIcon } from "@/components/icons";
import { cn } from "@/lib/cn";
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BookmarkIcon,
  CheckIcon,
  CompassIcon,
  HomeIcon,
  MaximizeIcon,
  Minimize2Icon,
  PauseIcon,
  PlayIcon,
  RepeatIcon,
  SearchIcon,
  SettingsIcon,
  ShuffleIcon,
  SkipBackIcon,
  SkipForwardIcon,
  ThumbsUpIcon,
  Volume2Icon,
  XIcon,
} from "lucide-react";
import { type ReactNode, useContext } from "react";
import { Cover, CoverArt, SongContext, SONGS, SongText } from "./songs";

const QUEUE = [
  ...SONGS.map((song, i) => ({ ...song, cover: i })),
  { title: "Slow Tide", artist: SONGS[0].artist, length: "3:40", cover: 0 },
  { title: "Ash Garden", artist: SONGS[1].artist, length: "2:59", cover: 1 },
];

function ServiceIcon({ children }: { children: ReactNode }) {
  return (
    <span className="tool">
      {children}
      <span className="badge">
        <CheckIcon />
      </span>
    </span>
  );
}

/** Drawing of the app, 1280 x 720. `data-cursor` marks what the hero's mouse can point at. */
export function AppWindow({ tint }: { tint: boolean }) {
  const song = useContext(SongContext);

  return (
    <div className={cn("window", !tint && "untinted")}>
      <div className="title-bar">
        <span className="tool dim">
          <ArrowLeftIcon />
        </span>
        <span className="tool dim">
          <ArrowRightIcon />
        </span>
        <span>YouTube Music for Desktop</span>
        <span className="now">
          <SongText field="title" />
        </span>
        <span className="grow" />
        <ServiceIcon>
          <LastFmIcon />
        </ServiceIcon>
        <ServiceIcon>
          <ListenBrainzIcon />
        </ServiceIcon>
        <ServiceIcon>
          <DiscordIcon />
        </ServiceIcon>
        <span className="tool" data-cursor="gear">
          <SettingsIcon />
        </span>
        <span className="divider" />
        <span className="tool" data-cursor="minimize">
          <Minimize2Icon />
        </span>
        <span className="tool">
          <MaximizeIcon />
        </span>
        <span className="tool">
          <XIcon />
        </span>
      </div>

      <div className="top">
        <span className="brand">
          <span>
            <PlayIcon fill="currentColor" />
          </span>
          Music
        </span>
        <span className="search">
          <SearchIcon />
          Search songs, albums, artists, podcasts
        </span>
      </div>

      <div className="middle">
        <div className="side">
          <span className="active">
            <HomeIcon />
            Home
          </span>
          <span>
            <CompassIcon />
            Explore
          </span>
          <span>
            <BookmarkIcon />
            Library
          </span>
        </div>
        <div className="player">
          <Cover />
          <div className="queue">
            <div className="tabs">
              <span className="active">UP NEXT</span>
              <span>LYRICS</span>
              <span>RELATED</span>
            </div>
            {QUEUE.map((item, i) => (
              <div key={item.title} className="item" data-on={i === song}>
                <CoverArt song={item.cover} />
                <span className="grow">
                  <span className="strong">{item.title}</span>
                  <span className="soft">{item.artist}</span>
                </span>
                <span className="soft">{item.length}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="player-bar">
        <span key={song} className="progress" />
        <span className="info">
          <Cover />
          <span>
            <span className="strong">
              <SongText field="title" />
            </span>
            <span className="soft">
              <SongText field="artist" />
            </span>
          </span>
        </span>
        <span className="controls">
          <ShuffleIcon />
          <SkipBackIcon fill="currentColor" />
          <span className="play">
            <PauseIcon fill="currentColor" />
          </span>
          <span data-cursor="next">
            <SkipForwardIcon fill="currentColor" />
          </span>
          <RepeatIcon />
        </span>
        <span className="extra">
          <ThumbsUpIcon />
          <Volume2Icon />
        </span>
      </div>
    </div>
  );
}

export function Taskbar() {
  const song = useContext(SongContext);

  return (
    <div className="taskbar">
      <span className="start">
        <span />
        <span />
        <span />
        <span />
      </span>
      <span className="app-icon">
        <PlayIcon fill="currentColor" />
        <span className="app-progress">
          <span key={song} />
        </span>
      </span>
      <span className="tray-icon" data-cursor="tray">
        <PlayIcon fill="currentColor" />
      </span>
      <span className="clock">8:42 PM</span>
    </div>
  );
}

export function CursorArrow({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path d="M4 2v17l4.5-4.2 3 6.7 2.6-1.2-3-6.6H18z" fill="#000" stroke="#fff" strokeWidth="1.4" strokeLinejoin="round" />
    </svg>
  );
}
