import type { RendererPluginRegistration } from "./world0/types";

const SETTING_KEY = "player.keepPlaying";
const REFRESH_MS = 60_000;

/**
 * YouTube pauses and asks "Continue watching?" when the last mouse or key press (`window._lact`) is too long ago.
 * Keeping that time fresh means it never asks.
 */
const keepPlayingRenderer: RendererPluginRegistration = {
	id: "keep-playing",
	enabled: true,
	async start(ctx) {
		let timer: ReturnType<typeof setInterval> | undefined;
		const refresh = () => {
			(window as Window & { _lact?: number })._lact = Date.now();
		};
		const apply = (enabled: boolean) => {
			clearInterval(timer);
			timer = undefined;
			if (!enabled) return;
			refresh();
			timer = setInterval(refresh, REFRESH_MS);
		};

		const unsubscribe = ctx.ytmd?.on("settingsProvider.change", (key, value) => {
			if (key === SETTING_KEY) apply(value === true);
		});
		apply((await ctx.ytmd?.settings.get(SETTING_KEY).catch(() => false)) === true);

		return () => {
			unsubscribe?.();
			apply(false);
		};
	},
};

export default keepPlayingRenderer;
