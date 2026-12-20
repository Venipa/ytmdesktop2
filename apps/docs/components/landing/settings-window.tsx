"use client";

import { DiscordIcon } from "@/components/icons";
import {
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CodeXmlIcon,
  Disc3Icon,
  DropletIcon,
  FlaskConicalIcon,
  ImageIcon,
  InfoIcon,
  MonitorIcon,
  MusicIcon,
  PaletteIcon,
  PlayIcon,
  SettingsIcon,
  ShieldIcon,
  SquareCodeIcon,
  XIcon,
} from "lucide-react";

const THEMES = ["Default", "Pure black", "Album tint", "Custom"];
const ACCENTS = ["#1d1d1f", "#ff0033", "#c084fc", "#546fc3", "#22c1a4", "#f5a524", "#ffffff"];

/** The settings window on its Themes page, 800 x 640. Drawn after routes/_settings of the app. */
export function SettingsWindow({ tint, selectOpen }: { tint: boolean; selectOpen: boolean }) {
  const selected = tint ? "Album tint" : "Default";

  return (
    <div className="settings">
      <div className="settings-bar">
        <SettingsIcon />
        Settings
        <span className="grow" />
        <span className="close" data-cursor="close">
          <XIcon />
        </span>
      </div>

      <div className="settings-body">
        <div className="nav">
          <div className="app">
            <span>
              <PlayIcon fill="currentColor" />
            </span>
            <div>
              YouTube Music
              <small>Desktop Settings</small>
            </div>
          </div>
          <small>Preferences</small>
          <p>
            <SettingsIcon /> Generic
          </p>
          <p>
            <MusicIcon /> Player <ChevronRightIcon />
          </p>
          <p className="active">
            <PaletteIcon /> Appearance <ChevronDownIcon />
          </p>
          <div className="sub">
            <p className="active">
              <CodeXmlIcon /> Themes
            </p>
            <p>
              <MonitorIcon /> Display
            </p>
          </div>
          <p>
            <DiscordIcon /> Discord
          </p>
          <p>
            <Disc3Icon /> Scrobbling
          </p>
          <p>
            <ShieldIcon /> API &amp; Integrations <ChevronRightIcon />
          </p>
          <p>
            <FlaskConicalIcon /> Experiments
          </p>
          <p>
            <SquareCodeIcon /> Scripts
          </p>
          <p>
            <InfoIcon /> About
          </p>
        </div>

        <div className="page">
          <b>Themes</b>
          <small>Pick a bundled theme or inject your own SCSS/CSS into YouTube Music.</small>

          <div className="feature">
            <div className="row">
              <span className="tile on">
                <PaletteIcon />
              </span>
              <span className="grow">Enable themes</span>
              <span className="switch on" />
            </div>
            <div className="nested">
              <div className="row">
                <span className="grow">Theme</span>
                <span className="select" data-cursor="select">
                  {selected}
                  <ChevronDownIcon />
                  <span className="options" data-open={selectOpen}>
                    {THEMES.map((name) => (
                      <span key={name} data-cursor={name === "Album tint" ? "tint" : undefined}>
                        {name}
                        {name === selected ? <CheckIcon /> : null}
                      </span>
                    ))}
                  </span>
                </span>
              </div>
              <div className="row">
                <span className="grow">
                  Reload theme
                  <small>Recompile and inject the selected theme now.</small>
                </span>
                <span className="reload">Reload</span>
              </div>
            </div>
          </div>

          <div className="feature">
            <div className="row">
              <span className="tile">
                <DropletIcon />
              </span>
              <span className="grow">
                Accent color
                <small>Colors the player controls and the current song.</small>
              </span>
              <span className="switch" />
            </div>
            <div className="nested off">
              <div className="row">
                <span className="grow">Color</span>
                {ACCENTS.map((color) => (
                  <span key={color} className="dot" style={{ background: color }} />
                ))}
              </div>
            </div>
          </div>

          <div className="feature">
            <div className="row">
              <span className="tile">
                <ImageIcon />
              </span>
              <span className="grow">
                Thumbnail background
                <small>Shows the cover behind the player page.</small>
              </span>
              <span className="switch" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
