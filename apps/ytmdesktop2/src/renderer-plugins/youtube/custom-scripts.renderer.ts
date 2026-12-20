import { trackControls } from "./api-controls.cmds";
import { getPagePlayerApi } from "./world0/context";
import type { RendererPluginContext, RendererPluginRegistration } from "./world0/types";

/** How long the settings wait for the first error of an async script. */
const ASYNC_WAIT_MS = 2000;

type CleanUp = () => void;
type Bridge = NonNullable<RendererPluginContext["ytmd"]>;

interface Song {
	id: string;
	title: string;
	artist: string;
}

declare global {
	interface Window {
		/** Main starts and stops the user's scripts here (routers/scripts/service.ts). */
		__YTMD_SCRIPTS__?: ReturnType<typeof createScriptHost>;
	}
}

function currentSong(): Song | null {
	const data = getPagePlayerApi()?.getVideoData?.() as { video_id?: string; title?: string; author?: string } | undefined;
	return data?.video_id ? { id: data.video_id, title: data.title ?? "", artist: data.author ?? "" } : null;
}

function player() {
	const api = getPagePlayerApi();
	if (!api) throw new Error("The player is not ready yet.");
	return api;
}

/** The `ytmd` object of one script. Everything a helper adds is undone through `cleanUps`. */
function createScriptApi(file: string, bridge: Bridge, cleanUps: CleanUp[], logError: (...args: unknown[]) => void) {
	const storeKey = (key: string) => `ytmd-script:${file}:${key}`;
	const on = (event: string, handler: (...args: unknown[]) => void) => {
		cleanUps.push(bridge.on(event, handler));
	};
	return {
		on,
		settings: bridge.settings,
		css(text: string) {
			const style = document.createElement("style");
			style.textContent = text;
			document.head.append(style);
			cleanUps.push(() => style.remove());
		},
		/** Runs for the current song and for every new one. */
		onSong(handler: (song: Song) => void) {
			let last: string | undefined;
			const update = () => {
				const song = currentSong();
				if (!song || song.id === last) return;
				last = song.id;
				handler(song);
			};
			on("trackId:change", update);
			update();
		},
		/** Runs once for every matching element, now and later. */
		onElement(selector: string, handler: (element: Element) => void) {
			const seen = new WeakSet<Element>();
			let frame = 0;
			const update = () => {
				frame = 0;
				for (const element of document.querySelectorAll(selector)) {
					if (seen.has(element)) continue;
					seen.add(element);
					// One bad element must not stop the others.
					try {
						handler(element);
					} catch (error) {
						logError(`${file}: onElement failed`, error);
					}
				}
			};
			const observer = new MutationObserver(() => {
				frame ||= requestAnimationFrame(update);
			});
			observer.observe(document.documentElement, { childList: true, subtree: true });
			cleanUps.push(() => {
				observer.disconnect();
				cancelAnimationFrame(frame);
			});
			update();
		},
		/** Not while typing, and not together with Ctrl, Alt or Cmd. */
		onKey(key: string, handler: (event: KeyboardEvent) => void) {
			const listener = (event: KeyboardEvent) => {
				if (event.key.toLowerCase() !== key.toLowerCase() || event.ctrlKey || event.altKey || event.metaKey) return;
				const target = event.composedPath()[0];
				if (target instanceof HTMLElement && (target.isContentEditable || target.matches("input, textarea, select"))) return;
				// YouTube Music has its own keys; the script's one wins.
				event.preventDefault();
				event.stopImmediatePropagation();
				handler(event);
			};
			window.addEventListener("keydown", listener, true);
			cleanUps.push(() => window.removeEventListener("keydown", listener, true));
		},
		player: {
			play: () => void trackControls.play(player()),
			pause: () => void trackControls.pause(player()),
			next: () => void trackControls.next(player()),
			previous: () => void trackControls.prev(player()),
			/** Jumps to a time in seconds. */
			seek: (seconds: number) => void trackControls.seek(player(), { time: seconds * 1000, type: "seek" }),
		},
		/** Kept after a restart, separate for every script. */
		store: {
			get(key: string): unknown {
				const value = localStorage.getItem(storeKey(key));
				return value === null ? undefined : JSON.parse(value);
			},
			set(key: string, value: unknown) {
				if (value === undefined) localStorage.removeItem(storeKey(key));
				else localStorage.setItem(storeKey(key), JSON.stringify(value));
			},
		},
	};
}

type ScriptApi = ReturnType<typeof createScriptApi>;
type ScriptModule = { default?: (ytmd: ScriptApi) => unknown };

export function createScriptHost(bridge: Bridge, logError: (...args: unknown[]) => void) {
	const running = new Map<string, CleanUp[]>();

	const runCleanUps = (file: string, cleanUps: CleanUp[]) => {
		// The script's own clean-up was added last and goes first.
		for (const cleanUp of cleanUps.splice(0).reverse()) {
			try {
				cleanUp();
			} catch (error) {
				logError(`${file}: clean-up failed`, error);
			}
		}
	};
	const stop = (file: string) => {
		const cleanUps = running.get(file);
		running.delete(file);
		if (cleanUps) runCleanUps(file, cleanUps);
	};

	return {
		stop,
		async start(file: string, load: (script: ScriptModule) => void): Promise<{ error: string | null }> {
			stop(file);
			const cleanUps: CleanUp[] = [];
			running.set(file, cleanUps);
			const run = async () => {
				const script: ScriptModule = {};
				load(script);
				if (typeof script.default !== "function") throw new Error("The default export is not a function.");
				const result = await script.default(createScriptApi(file, bridge, cleanUps, logError));
				if (typeof result === "function") cleanUps.push(result as CleanUp);
				// An async script can be switched off before it is done.
				if (running.get(file) !== cleanUps) runCleanUps(file, cleanUps);
				return { error: null };
			};
			const done = run().catch((error) => {
				logError(`${file}: failed`, error);
				if (running.get(file) === cleanUps) running.delete(file);
				runCleanUps(file, cleanUps);
				return { error: error instanceof Error ? error.message : String(error) };
			});
			// An async script may take as long as it wants; only an early error reaches the settings.
			return Promise.race([done, new Promise<{ error: null }>((resolve) => setTimeout(resolve, ASYNC_WAIT_MS, { error: null }))]);
		},
	};
}

const customScriptsRenderer: RendererPluginRegistration = {
	id: "custom-scripts",
	enabled: true,
	start(ctx) {
		const { ytmd } = ctx;
		// The view also shows Google's sign-in pages. Scripts never run there.
		if (!ytmd || location.hostname !== "music.youtube.com") return;
		window.__YTMD_SCRIPTS__ = createScriptHost(ytmd, (...args) => ctx.log.error(...args));
		ytmd.emit("scripts:ready");
	},
};

export default customScriptsRenderer;
