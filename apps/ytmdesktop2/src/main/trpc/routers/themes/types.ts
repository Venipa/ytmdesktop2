export interface ThemesConfig {
	enabled: boolean;
	/** Builtin theme id or "custom" */
	selected: "default" | "black" | "compact" | "album-tint" | "custom";
	customFile: string | null;
	watching: boolean;
	thumbnailBackground?: boolean;
	/** Glass / backdrop blur chrome (player page, bar, dialogs, thumbnail soften). */
	blur?: boolean;
	accentEnabled?: boolean;
	/** "cover" or a #rrggbb colour. */
	accent?: string;
	/** Experimental: blurred album cover in the title bar. */
	titleBarCover?: boolean;
}

/** Legacy settings shape (pre-themes migration). */
export interface LegacyCustomCssConfig {
	enabled: boolean;
	scssFile: string | null;
	watching: boolean;
	thumbnailBackground?: boolean;
}
