import { onAccentColor } from "@shared/theme/onAccent";
import type { ThemesConfig } from "./types";

/**
 * Declares the accent colors, from the picked color or the album cover's:
 * --ytmd-accent       lines and icons on dark surfaces, lightened so they stay visible
 * --ytmd-accent-fill  the exact color, for filled areas
 * --ytmd-on-accent    text on the fill: black, or white when the fill is dark (at least 4.5:1 either way)
 */
export function accentVariables(accent: ThemesConfig["accent"]): string {
	// The value ends up in a stylesheet, so anything but a plain hex color falls back to the cover.
	const color = accent && /^#[0-9a-f]{6}$/i.test(accent) ? accent : "var(--ytmd-thumbnail-accent, #fff)";
	return `:root {
	--ytmd-accent: oklch(from ${color} max(l, 0.68) c h / 1);
	--ytmd-accent-fill: oklch(from ${color} l c h / 1);
	--ytmd-on-accent: ${onAccentColor(color)};
}
`;
}
