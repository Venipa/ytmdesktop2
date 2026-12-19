import { AfterInit, BaseProvider } from "@main/core/baseProvider";
import { defaultUrl } from "@main/infra/devUtils";
import { emitAppToast } from "@main/lib/appToast";
import { onMusicReload } from "@main/lifecycle";
import SettingsProvider from "@main/trpc/routers/settings/service";
import chromeAccentCss from "@main/trpc/routers/themes/assets/chrome/accent.scss?inline";
import chromeBlurCss from "@main/trpc/routers/themes/assets/chrome/blur.scss?inline";
import chromeCompactCss from "@main/trpc/routers/themes/assets/chrome/compact.scss?inline";
import chromeFixesCss from "@main/trpc/routers/themes/assets/chrome/fixes.scss?inline";
import chromeScrollbarCss from "@main/trpc/routers/themes/assets/chrome/scrollbar.scss?inline";
import chromeThumbnailCss from "@main/trpc/routers/themes/assets/chrome/thumbnail-bg.scss?inline";
import type { App } from "electron";
import fs from "fs";
import { debounce } from "lodash-es";
import path from "path";
import { BehaviorSubject } from "rxjs";
import { accentVariables } from "./accent";
import { compileThemeFile } from "./compiler";
import { defaultThemeScss, resolveActiveSource } from "./registry";
import { surfaceRules } from "./surfaces";
import type { ThemesConfig } from "./types";

export type { ThemesConfig } from "./types";

export default class ThemesProvider extends BaseProvider implements AfterInit {
	private fileWatcher: fs.FSWatcher | null = null;
	private settingsBound = false;
	private insertedCss: string[] = [];
	private customCss = "";
	private liveStylesKey: string | null = null;
	/** Color of YouTube's own top bar; empty until a YouTube Music page is open. */
	readonly titleBarColor = new BehaviorSubject("");
	private applyChain: Promise<void> = Promise.resolve();

	get settingsInstance(): SettingsProvider {
		return this.getProvider("settings");
	}

	constructor(private app: App) {
		super("themes");
	}

	private getDefaultCustomPath(): string {
		return path.resolve(this.app.getPath("documents"), "ytmdesktop", "custom.scss");
	}

	private getConfig(): ThemesConfig {
		return this.settingsInstance.get<ThemesConfig>("themes");
	}

	private closeWatcher(): void {
		if (this.fileWatcher) {
			this.fileWatcher.close();
			this.fileWatcher = null;
		}
	}

	private syncWatcher(): void {
		this.closeWatcher();
		const config = this.getConfig();
		if (!config.enabled || config.selected !== "custom" || !config.watching || !config.customFile) {
			return;
		}
		this.setupFileWatcher(config.customFile);
	}

	private setupFileWatcher(scssPath: string): void {
		this.closeWatcher();
		try {
			const update = debounce(() => void this.applyOrToast(), 300);
			// Any style file in the folder: a theme can @use others next to it.
			this.fileWatcher = fs.watch(path.dirname(scssPath), (_eventType, filename) => {
				if (filename && /\.(css|scss|sass)$/i.test(filename)) update();
			});

			this.fileWatcher.on("error", (error) => {
				this.logger.error(`File watcher error: ${error.message}`);
				this.fileWatcher = null;
			});

			this.logger.debug(`Watching theme file: ${scssPath}`);
		} catch (error: any) {
			this.logger.error(`Failed to setup file watcher: ${error?.message || "Unknown error"}`);
			this.fileWatcher = null;
		}
	}

	/**
	 * Insert every enabled layer in one fixed order, theme and accent last, then drop the previous ones.
	 * Runs one at a time; overlapping runs would leave styles behind that can't be removed.
	 */
	apply(): Promise<void> {
		const run = this.applyChain.then(() => this.insertLayers());
		this.applyChain = run.catch(() => undefined);
		return run;
	}

	/** The view also shows Google's consent and login pages; those keep their own look. */
	private get musicPage(): Electron.WebContents | null {
		const webContents = this.windowContext?.views?.youtubeView?.webContents;
		if (!webContents || webContents.isDestroyed()) return null;
		return webContents.getURL().startsWith(defaultUrl) ? webContents : null;
	}

	private async insertLayers(): Promise<void> {
		const webContents = this.musicPage;
		if (!webContents) return;

		const config = this.getConfig();
		const source = resolveActiveSource(config);
		let themeCss = source?.value;
		let failure: unknown;
		if (source?.type === "file") {
			// A broken file keeps its last working styles; the other layers still apply.
			try {
				this.customCss = await compileThemeFile(source.value);
			} catch (error) {
				failure = error;
			}
			themeCss = this.customCss;
		}
		const layers = [
			chromeFixesCss,
			chromeScrollbarCss,
			(config.thumbnailBackground ?? true) && chromeThumbnailCss,
			(config.blur ?? true) && chromeBlurCss,
			themeCss,
			config.compact && chromeCompactCss,
			config.accentEnabled && chromeAccentCss,
		];

		const previous = this.insertedCss;
		this.insertedCss = [];
		for (const css of layers) {
			if (css) this.insertedCss.push(await webContents.insertCSS(css));
		}
		// Keys from before a page reload no longer exist; removing them is harmless.
		for (const key of previous) await webContents.removeInsertedCSS(key).catch(() => undefined);
		await this.insertLiveStyles();
		// Not awaited: the read never settles when the page navigates away, and the next apply() waits for this one.
		void this.updateTitleBarColor();
		if (failure) throw failure;
		this.logger.debug(`Applied styles, theme: ${source?.id ?? "none"}`);
	}

	/** Swaps only the accent colour and surface opacity, so dragging those controls doesn't rebuild the whole theme. */
	private async insertLiveStyles(): Promise<void> {
		const webContents = this.musicPage;
		if (!webContents) return;

		const config = this.getConfig();
		const css = (config.accentEnabled ? accentVariables(config.accent) : "") + surfaceRules(config);
		const previous = this.liveStylesKey;
		this.liveStylesKey = css ? await webContents.insertCSS(css) : null;
		if (previous) await webContents.removeInsertedCSS(previous).catch(() => undefined);
	}

	/** Reads the color from the page, so the title bar also matches custom themes. Call after anything that changes it. */
	async updateTitleBarColor(): Promise<void> {
		const webContents = this.windowContext?.views?.youtubeView?.webContents;
		if (!webContents || webContents.isDestroyed()) return;
		try {
			this.titleBarColor.next(
				await webContents.executeJavaScript(`(() => {
					const nav = document.querySelector("#nav-bar-background");
					return nav ? getComputedStyle(nav).backgroundColor : "";
				})()`),
			);
		} catch (error) {
			this.logger.warn("Could not read the title bar color", error);
		}
	}

	/** For changes nobody waits on: tell the user when the theme could not be applied. */
	async applyOrToast(): Promise<void> {
		try {
			await this.apply();
		} catch (error) {
			this.logger.error("Failed to apply theme", error);
			const message = error instanceof Error ? error.message.split("\n")[0] : String(error);
			emitAppToast(this.windowContext, { type: "error", message: `Theme not applied: ${message}` });
		}
	}

	private async onThemesSettingChange(): Promise<void> {
		const config = this.getConfig();
		if (config.enabled && config.selected === "custom") this.ensureCustomFile();
		this.syncWatcher();
		await this.applyOrToast();
	}

	/**
	 * When Custom is selected and no file exists, seed Documents custom.scss.
	 * Never flips `enabled`.
	 */
	private ensureCustomFile(): void {
		const config = this.getConfig();
		const customPath = config.customFile ?? this.getDefaultCustomPath();
		const parent = path.dirname(customPath);

		try {
			if (!fs.existsSync(customPath)) {
				if (!fs.existsSync(parent)) fs.mkdirSync(parent, { recursive: true });
				fs.writeFileSync(customPath, defaultThemeScss);
				this.logger.debug(`Created default custom theme file at ${customPath}`);
			}
			if (!config.customFile) {
				this.settingsInstance.set("themes.customFile", customPath);
			}
		} catch (error: any) {
			this.logger.error(`Failed to ensure custom theme file: ${error?.message || "Unknown error"}`);
		}
	}

	async AfterInit() {
		if (!this.settingsBound) {
			this.settingsBound = true;
			this.settingsInstance.onSettingChange(
				["themes.enabled", "themes.selected", "themes.customFile", "themes.watching", "themes.compact", "themes.thumbnailBackground", "themes.blur", "themes.accentEnabled"],
				() => void this.onThemesSettingChange(),
			);
			this.settingsInstance.onSettingChange(["themes.accent", "themes.pageOpacity", "themes.barOpacity", "themes.menuOpacity", "themes.thumbnailBlur"], () => {
				this.applyChain = this.applyChain
					.then(() => this.insertLiveStyles())
					.catch((error) => this.logger.error("Failed to apply accent color, opacity or blur", error));
			});
		}
		await this.onThemesSettingChange();
	}
}

onMusicReload(async (ctx) => {
	const themes = ctx.getProvider("themes") as ThemesProvider | undefined;
	if (themes) await themes.applyOrToast();
});
