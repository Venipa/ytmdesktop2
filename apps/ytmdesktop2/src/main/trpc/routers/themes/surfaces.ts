import type { ThemesConfig } from "./types";

const SURFACES = [
	{ key: "pageOpacity", selector: "ytmusic-player-page.ytmusic-app", color: "var(--ytmd-page-color, #000)" },
	{ key: "barOpacity", selector: "#player-bar-background.ytmusic-app-layout", color: "var(--ytmd-bar-color, var(--ytmusic-player-bar-background, #000))" },
	{ key: "menuOpacity", selector: "tp-yt-paper-dialog, tp-yt-paper-listbox.ytmusic-menu-popup-renderer, .ytMusicMiniPlayerVolumePopup", color: "var(--ytmd-menu-color, #0f0f0f)" },
] as const;

/** Rules for the surface opacities (in percent) and cover blur (in px) that are set; the others keep what theme and blur give them. */
export function surfaceRules(config: ThemesConfig): string {
	const blur = config.thumbnailBlur;
	const blurRule = typeof blur === "number" && blur >= 0 && blur <= 100 ? `:root { --ytmd-thumbnail-blur: ${blur}px; }\n` : "";
	const page = config.pageOpacity;
	// Read by thumbnail-bg.scss, where the cover lies over the page background.
	const pageRule = typeof page === "number" && page >= 0 && page <= 100 ? `:root { --ytmd-page-opacity: ${page / 100}; }\n` : "";
	const opacityRules = SURFACES.flatMap(({ key, selector, color }) => {
		const value = config[key];
		// The value ends up in a stylesheet and can be edited by hand in the settings file.
		if (typeof value !== "number" || !(value >= 0 && value <= 100)) return [];
		return `${selector} { background: rgb(from ${color} r g b / ${value}%) !important; }\n`;
	}).join("");
	return blurRule + pageRule + opacityRules;
}
