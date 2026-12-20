"use client";

import { ArrowLeftIcon, ListMusicIcon, PinIcon, SettingsIcon, Volume2Icon } from "lucide-react";
import { useContext } from "react";
import { Cover, SongContext, SongText } from "./songs";

/** The app's own player icons. */
const PLAYER_ICONS = {
  like: "m7.48 18.35 3.1 2.4c.4.4 1.3.6 1.9.6h3.8c1.2 0 2.5-.9 2.8-2.1l2.4-7.3c.5-1.4-.4-2.6-1.9-2.6h-4c-.6 0-1.1-.5-1-1.2l.5-3.2c.2-.9-.4-1.9-1.3-2.2-.8-.3-1.8.1-2.2.7l-4.1 6.1M2.38 18.35v-9.8c0-1.4.6-1.9 2-1.9h1c1.4 0 2 .5 2 1.9v9.8c0 1.4-.6 1.9-2 1.9h-1c-1.4 0-2-.5-2-1.9Z",
  previous: "M20.24 7.22v9.57c0 1.96-2.13 3.19-3.83 2.21l-4.15-2.39-4.15-2.4c-1.7-.98-1.7-3.43 0-4.41l4.15-2.4 4.15-2.39c1.7-.98 3.83.24 3.83 2.21ZM3.76 18.18V5.82",
  pause: "M10.65 19.11V4.89c0-1.35-.57-1.89-2.01-1.89H5.01C3.57 3 3 3.54 3 4.89v14.22C3 20.46 3.57 21 5.01 21h3.63c1.44 0 2.01-.54 2.01-1.89ZM21 19.11V4.89C21 3.54 20.43 3 18.99 3h-3.63c-1.43 0-2.01.54-2.01 1.89v14.22c0 1.35.57 1.89 2.01 1.89h3.63c1.44 0 2.01-.54 2.01-1.89Z",
  next: "M3.76 7.22v9.57c0 1.96 2.13 3.19 3.83 2.21l4.15-2.39 4.15-2.4c1.7-.98 1.7-3.43 0-4.41l-4.15-2.4-4.15-2.39c-1.7-.98-3.83.24-3.83 2.21ZM20.24 18.18V5.82",
};

function PlayerIcon({ name, className }: { name: keyof typeof PLAYER_ICONS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={PLAYER_ICONS[name]} />
    </svg>
  );
}

/** Drawn after the app's tray view (routes/trayview.tsx). The hero opens it and points at it, the feature tile loops in CSS. */
export function TrayPopup({ open, hover }: { open?: boolean; hover?: boolean }) {
  const song = useContext(SongContext);

  return (
    <div className="tray-popup" data-open={open} data-hover={hover}>
      <div className="bleed">
        <Cover />
      </div>
      <span className="pill" />
      <div className="chrome">
        <PinIcon />
        <ArrowLeftIcon />
        <SettingsIcon />
      </div>
      <div className="tray-body">
        <div className="head">
          <Cover />
          <div className="grow">
            <div className="strong">
              <SongText field="title" />
            </div>
            <div className="soft">
              <SongText field="artist" />
            </div>
          </div>
        </div>
        <div className="seek">
          <span key={`time-${song}`} className="elapsed" />
          <div className="track">
            <span key={song} />
          </div>
          <span>
            0<SongText field="length" />
          </span>
        </div>
        <div className="strip">
          <PlayerIcon name="like" />
          <PlayerIcon name="previous" />
          <span className="hero-button">
            <PlayerIcon name="pause" />
          </span>
          <span data-cursor="trayNext">
            <PlayerIcon name="next" />
          </span>
          <PlayerIcon name="like" className="rotate-180" />
          <span className="line" />
          <Volume2Icon />
          <ListMusicIcon />
        </div>
      </div>
    </div>
  );
}
