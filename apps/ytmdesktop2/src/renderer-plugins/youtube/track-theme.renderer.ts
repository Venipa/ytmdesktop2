import { createCoverFade } from "./track-theme.fade";
import type { RendererPluginRegistration } from "./world0/types";

const THUMB_STYLE_ID = "ytmd-track-theme-thumbnail";
const ACCENT_STYLE_ID = "ytmd-track-theme-accent";
const COVER_STYLE_ID = "ytmd-track-theme-cover";
const COVER_SELECTOR = ".content.ytmusic-player-page";

function setRootStyle(id: string, cssText: string | null): void {
	const existing = document.getElementById(id);
	if (!cssText) {
		existing?.remove();
		return;
	}
	let el = existing as HTMLStyleElement | null;
	if (!el) {
		el = document.createElement("style");
		el.id = id;
		(document.head ?? document.documentElement).appendChild(el);
	}
	// The same cover is pushed several times per song, and every write restyles the whole page.
	if (el.textContent !== cssText) el.textContent = cssText;
}

/** Downloads and decodes a cover, so its fade doesn't start empty. Skipped while the thumbnail background is off. */
async function loadCover(image: string): Promise<void> {
	const url = /^url\((.+)\)$/.exec(image)?.[1];
	const content = document.querySelector(COVER_SELECTOR);
	if (!url || !content || getComputedStyle(content, "::before").content === "none") return;
	const img = new Image();
	img.src = url;
	await img.decode().catch(() => undefined);
}

/** Apply main-pushed thumbnail CSS vars in page world (ytmd push allowlist). */
const trackThemeRenderer: RendererPluginRegistration = {
	id: "track-theme",
	enabled: true,
	start(ctx) {
		let stopped = false;
		// On the two layers themselves: a variable on :root would restyle the whole page twice per fade.
		const showCover = createCoverFade(loadCover, ({ images, visible }) => {
			if (stopped) return;
			const layer = (index: 0 | 1) => `{ --ytmd-cover: ${images[index]}; --ytmd-cover-shown: ${visible === index ? 1 : 0}; }`;
			setRootStyle(COVER_STYLE_ID, `${COVER_SELECTOR}::before ${layer(0)} ${COVER_SELECTOR}::after ${layer(1)}`);
		});

		const handleThumbnail = (value: unknown) => {
			if (!value || typeof value !== "string") {
				setRootStyle(THUMB_STYLE_ID, null);
				void showCover("none");
				return;
			}
			// For custom themes; the thumbnail background uses the layers above.
			setRootStyle(THUMB_STYLE_ID, `:root { --ytmd-thumbnail-url: ${value}; }`);
			void showCover(value.startsWith("url(") ? value : "none");
		};

		const handleAccent = (value: unknown) => {
			if (!value || typeof value !== "string") {
				setRootStyle(ACCENT_STYLE_ID, null);
				return;
			}
			setRootStyle(ACCENT_STYLE_ID, `:root { --ytmd-thumbnail-accent: ${value}; }`);
		};

		const unsubThumb = ctx.ytmd?.on("css.thumbnail", handleThumbnail) ?? (() => undefined);
		const unsubAccent = ctx.ytmd?.on("css.thumbnail-accent", handleAccent) ?? (() => undefined);

		return () => {
			stopped = true;
			setRootStyle(COVER_STYLE_ID, null);
			unsubThumb();
			unsubAccent();
			setRootStyle(THUMB_STYLE_ID, null);
			setRootStyle(ACCENT_STYLE_ID, null);
		};
	},
};

export default trackThemeRenderer;
