export interface ThemesConfig {
	enabled: boolean;
	/** Builtin theme id or "custom" */
	selected: "default" | "black" | "album-tint" | "custom";
	customFile: string | null;
	watching: boolean;
	/** Smaller player bar, queue and sidebar rows, with any theme. */
	compact?: boolean;
	thumbnailBackground?: boolean;
	/** Blur of the thumbnail background in px; null follows `blur`. */
	thumbnailBlur?: number | null;
	/** Glass / backdrop blur chrome (player page, bar, dialogs, thumbnail soften). */
	blur?: boolean;
	accentEnabled?: boolean;
	/** "cover" or a #rrggbb colour. */
	accent?: string;
	/** Tint the settings window with the accent too. */
	accentSettings?: boolean;
	/** Opacity in percent of the player page, player bar, and menus and dialogs; null keeps the theme's own. */
	pageOpacity?: number | null;
	barOpacity?: number | null;
	menuOpacity?: number | null;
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
