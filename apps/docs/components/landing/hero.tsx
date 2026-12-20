"use client";

import { currentScene, initialPlayer, playerReducer, stories, storyOrder } from "@/lib/hero-story";
import { cn } from "@/lib/cn";
import { PauseIcon, PlayIcon } from "lucide-react";
import { type ReactNode, useEffect, useReducer, useRef, useState } from "react";
import { AppWindow, CursorArrow, Taskbar } from "./app-window";
import { SettingsWindow } from "./settings-window";
import { CoverArt, LYRICS, SongContext, SONGS } from "./songs";
import { TrayPopup } from "./tray-popup";
import { useInView } from "./use-in-view";

/** Design size of the desktop in px. It is scaled to the height of the stage and can get wider. */
const DESKTOP = { width: 1280, height: 760 };
const UNTINTED = "#1a1a1c";
const REST = { x: 700, y: 640 };

const description =
  "Animation of the app. First a mouse opens the settings and picks the theme Album tint from a list, and the whole app takes the color of the cover. It changes again with every skipped song. Then the app is minimized, and a click on its icon next to the clock opens a small player that skips songs too. At the end the lyrics stay on the desktop, the current line fills with color.";

/** `children` is the headline with the buttons. */
export function Hero({ children }: { children: ReactNode }) {
  const stage = useRef<HTMLDivElement>(null);
  const desktop = useRef<HTMLDivElement>(null);
  const inView = useInView(stage);
  const [player, dispatch] = useReducer(playerReducer, initialPlayer);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [cursor, setCursor] = useState(REST);

  const scene = currentScene(player);
  const scale = size.height / DESKTOP.height;
  const viewWidth = scale ? size.width / scale : DESKTOP.width;
  const width = Math.max(DESKTOP.width, viewWidth);
  const tint = scene.tint ? SONGS[scene.song]?.color : undefined;
  const left = (width - DESKTOP.width) / 2 + 100;
  // The stage is often narrower than the desktop, so the view follows the mouse.
  const maxPan = width - viewWidth;
  const pan = scene.trayOpen ? maxPan : Math.min(Math.max(cursor.x - viewWidth * 0.62, 0), maxPan);

  // On the root, so the header, the page and the footer follow the song too.
  useEffect(() => {
    document.documentElement.style.setProperty("--tint", tint ?? UNTINTED);
  }, [tint]);

  useEffect(() => {
    const root = document.documentElement;
    root.toggleAttribute("data-tinted", true);
    return () => {
      root.removeAttribute("data-tinted");
      root.style.removeProperty("--tint");
    };
  }, []);

  useEffect(() => {
    // No motion wanted: show the end result right away.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) dispatch({ type: "song", song: 0 });
    if (!stage.current) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!player.playing || !inView) return;
    const timer = setTimeout(() => dispatch({ type: "tick" }), stories[player.story].phases[player.index]?.[1] ?? 1000);
    return () => clearTimeout(timer);
  }, [player, inView]);

  useEffect(() => {
    if (scene.cursor === "hidden" || !scale) return;
    const target = desktop.current?.querySelector(`[data-cursor="${scene.cursor}"]`)?.getBoundingClientRect();
    const origin = desktop.current?.getBoundingClientRect();
    if (!target || !origin) return setCursor(REST);
    setCursor({
      x: (target.left + target.width / 2 - origin.left) / scale,
      y: (target.top + target.height / 2 - origin.top) / scale,
    });
  }, [scene.cursor, scale]);

  return (
    <section
      className="landing hero -mt-16 pt-16"
      data-paused={!inView || !player.playing}
    >
      <div className="mx-auto w-full max-w-6xl px-4 pt-12 pb-16 lg:pb-24">
        <div className="flex flex-col items-center text-center">{children}</div>

        <div className="mt-10">
          <div ref={stage} className="stage" data-ready={scale > 0}>
            <SongContext value={scene.song}>
              {/* Only once the size is known, or it would grow out of the corner on load. */}
              {scale ? (
                <div
                  ref={desktop}
                  aria-hidden
                  className="desktop"
                  style={{ width, height: DESKTOP.height, transform: `scale(${scale}) translateX(${-pan}px)` }}
                >
                  <div className="window-slot" style={{ left }}>
                    <div className="window-frame" data-open={!scene.minimized}>
                      <AppWindow tint={scene.tint} />
                    </div>
                  </div>
                  <div className="window-slot" style={{ left: left + 380, top: 84 }}>
                    <div className="window-frame" data-open={scene.settingsOpen}>
                      <SettingsWindow tint={scene.tint} selectOpen={scene.selectOpen} />
                    </div>
                  </div>
                  <Taskbar />
                  <TrayPopup open={scene.trayOpen} hover={scene.cursor === "trayNext"} />
                  <div className="mouse" style={{ transform: `translate(${cursor.x - 4}px, ${cursor.y - 2}px)`, opacity: scene.cursor === "hidden" ? 0 : 1 }}>
                    {scene.click ? <span key={player.index} className="ripple" /> : null}
                    <CursorArrow />
                  </div>
                </div>
              ) : null}
            </SongContext>
            <div aria-hidden className="overlay" data-on={scene.line !== null}>
              {scene.line === null ? null : (
                <>
                  <p key={scene.line}>
                    {LYRICS[scene.line]}
                    <span>{LYRICS[scene.line]}</span>
                  </p>
                  <p>{LYRICS[scene.line + 1]}</p>
                </>
              )}
            </div>
          </div>
          <p className="sr-only">{description}</p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 text-sm">
              <button
                type="button"
                aria-label={player.playing ? "Pause animation" : "Play animation"}
                onClick={() => dispatch({ type: "toggle" })}
                className="grid size-9 cursor-pointer place-items-center rounded-lg transition-colors hover:bg-white/10"
              >
                {player.playing ? <PauseIcon className="size-4" /> : <PlayIcon className="size-4" />}
              </button>
              {storyOrder.map((id) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={player.story === id}
                  onClick={() => dispatch({ type: "story", id })}
                  className={cn(
                    "h-9 cursor-pointer rounded-lg px-2 font-medium transition-colors hover:bg-white/10 sm:px-3",
                    player.story === id ? "text-fd-foreground" : "text-fd-muted-foreground",
                  )}
                >
                  {stories[id].label}
                </button>
              ))}
            </div>
            <div role="group" aria-label="Try a song" className="flex flex-wrap gap-1.5">
              {SONGS.map((song, i) => (
                <button
                  key={song.title}
                  type="button"
                  aria-pressed={scene.tint && scene.song === i}
                  onClick={() => dispatch({ type: "song", song: i })}
                  className="flex cursor-pointer items-center gap-2 rounded-lg border border-white/15 py-1.5 pr-2.5 pl-1.5 text-sm font-medium transition-colors hover:border-white/40 aria-pressed:border-white [&_svg]:size-7 [&_svg]:rounded"
                >
                  <CoverArt song={i} />
                  {song.title}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
