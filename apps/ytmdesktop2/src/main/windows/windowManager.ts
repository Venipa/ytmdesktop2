import { isPremiumPage } from "@main/domain/premiumPage";
import { applyYoutubeZoom, bindYoutubeWebContents, TOOLBAR_HEIGHT } from "@main/domain/uiZoom";
import { defaultUrl, isDevelopment, isProdDebug, isProduction } from "@main/infra/devUtils";
import { toChromeUserAgent } from "@main/infra/userAgent";
import { serverMain } from "@main/ipc/serverEvents";
import { getLifecycleContext } from "@main/lifecycle";
import { CHROMECAST_SETTING_KEY, chromecastArgvFor } from "@shared/chromecast/flag";
import { logger } from "@shared/utils/console";
import translations from "@translations/index";
import { app, BrowserWindow, BrowserWindowConstructorOptions, WebContentsView } from "electron";
import { debounce } from "lodash-es";
import { join } from "path";
import appIconPath from "~/build/favicon.ico?asset";
import { createWindowContext } from "./mappedWindow";
import { createApiView, createView, googleLoginPopup } from "./view";
import { pushWindowStates, syncMainWindowStates } from "./webContentUtils";
import { getBoundsWithScaleFactor, wrapWindowHandler } from "./windowUtils";

function isChromecastSettingEnabled(): boolean {
	try {
		const settings = getLifecycleContext().getProvider("settings") as { get?: (key: string, fallback?: boolean) => boolean };
		return !!settings?.get?.(CHROMECAST_SETTING_KEY, false);
	} catch {
		return false;
	}
}

const GOOGLE_LOGIN_URL =
	"https://accounts.google.com/ServiceLogin?" +
	new URLSearchParams({
		ltmpl: "music",
		service: "youtube",
		continue: "https://www.youtube.com/signin?action_handle_signin=true&app=desktop&next=https://music.youtube.com/",
	}).toString();
export interface WindowViews extends Record<string, WebContentsView> {
	youtubeView: WebContentsView;
	toolbarView: WebContentsView;
}

export class WindowManager {
	private mainWindow: BrowserWindow | null = null;
	private views: WindowViews | null = null;
	private loadingView: WebContentsView | null = null;
	private youtubeLoad: Promise<void> | null = null;
	private isGoogleLoginProcessing = false;
	private userAgentResolved: string | null = null;

	constructor(private readonly userAgent?: string) {}

	async createRootWindow(options?: BrowserWindowConstructorOptions) {
		const bounds = {
			width: 1500,
			height: 800,
		};
		this.mainWindow = new BrowserWindow({
			...bounds,
			minWidth: 800,
			minHeight: 480,
			autoHideMenuBar: true,
			icon: appIconPath,
			backgroundColor: "#030404",
			center: true,
			closable: true,
			skipTaskbar: false,
			resizable: true,
			frame: false,
			title: translations.appName,
			darkTheme: true,
			titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "hidden",
			maximizable: true,
			show: false,
			webPreferences: {
				nodeIntegration: true,
				contextIsolation: true,
				sandbox: false,
				webSecurity: isProduction,
				allowRunningInsecureContent: !isProduction,
				backgroundThrottling: false,
				autoplayPolicy: "user-gesture-required",
				enableBlinkFeatures: "FluentScrollbars,FluentOverlayScrollbar,OverlayScrollbar",
				...(options?.webPreferences || {}),
			},
			...(options || {}),
		});

		this.setupWindowUserAgent();
		await this.setupViews();
		this.setupWindowEvents();
		await this.initializeWindowState(bounds);

		const context = createWindowContext({
			main: this.mainWindow,
			views: this.views!,
		});
		syncMainWindowStates(context);
		return context;
	}

	private setupWindowUserAgent() {
		if (!this.mainWindow) return;

		const chromeUa = this.userAgent ?? toChromeUserAgent(this.mainWindow.webContents.getUserAgent());
		this.userAgentResolved = chromeUa;
		app.userAgentFallback = chromeUa;
		this.mainWindow.webContents.setUserAgent(chromeUa);
		logger.debug("chrome user-agent", chromeUa);
	}

	private applyChromeUserAgent(view: WebContentsView) {
		const chromeUa = this.userAgentResolved ?? this.userAgent ?? toChromeUserAgent(view.webContents.getUserAgent());
		this.userAgentResolved = chromeUa;
		view.webContents.setUserAgent(chromeUa);
	}

	private async setupViews() {
		if (!this.mainWindow) return;

		// On macOS the window can be recreated: load events must not touch the old window's views.
		this.loadingView = null;
		this.views = null;

		// Start the slow YouTube Music navigation first; the two local views load beside it.
		const youtubeView = await this.createYoutubeView();
		const localViews = this.createLocalViews(youtubeView);
		this.setupViewEvents(localViews);
		serverMain.emit("app.loadStart");
		this.youtubeLoad = youtubeView.webContents.loadURL(defaultUrl);
		this.youtubeLoad.catch(() => {}); // rejection is handled where initializeWindowState awaits it
		await localViews;
	}

	private async createLocalViews(youtubeView: WebContentsView) {
		const loading = this.createLoadingView();
		const [loadingView, toolbarView] = await Promise.all([loading, this.createToolbarView(loading)]);
		this.loadingView = loadingView;
		this.views = { youtubeView, toolbarView };
	}

	private async createLoadingView() {
		const view = await createApiView("/youtube/loading", (view) => {
			if (!this.mainWindow) return;

			this.mainWindow.contentView.addChildView(view);
			if (isDevelopment || isProdDebug) view.webContents.openDevTools({ mode: "detach" });

			const [width, height] = this.mainWindow.getSize();
			view.setBounds({
				x: 0,
				y: 0,
				width,
				height,
			});
		});
		return view;
	}

	private async createYoutubeView() {
		return await createView(
			join(__dirname, "../preload/youtube.js"),
			(view) => {
				if (!this.mainWindow) return;

				this.applyChromeUserAgent(view);
				this.mainWindow.contentView.addChildView(view);
				const [width, height] = this.mainWindow.getSize();
				view.setBounds({
					y: TOOLBAR_HEIGHT,
					x: 0,
					height: height - TOOLBAR_HEIGHT,
					width,
				});
				bindYoutubeWebContents(view.webContents);

				this.setupYoutubeViewEvents(view);
			},
			{
				sandbox: false,
				contextIsolation: true,
				nodeIntegration: false,
				backgroundThrottling: false,
				additionalArguments: [chromecastArgvFor(isChromecastSettingEnabled())],
			},
		);
	}

	private async createToolbarView(loading: Promise<WebContentsView>) {
		return await createApiView(
			"/youtube/toolbar",
			async (view) => {
				const loadingView = await loading;
				if (!this.mainWindow) return;

				this.mainWindow.contentView.addChildView(view);
				this.mainWindow.contentView.addChildView(loadingView);
				const [width] = this.mainWindow.getSize();
				view.setBounds({
					height: TOOLBAR_HEIGHT,
					width,
					x: 0,
					y: 0,
				});
				if (isDevelopment) view.webContents.openDevTools({ mode: "detach" });
			},
			{ lockSize: { resize: "width" }, transparent: true },
		);
	}

	private setupYoutubeViewEvents(view: WebContentsView) {
		let lastLocation: string;

		view.webContents.on("did-navigate", (ev, location) => {
			lastLocation = location;
		});
		// YouTube asks to stay while music plays. Electron shows no dialog and just cancels the reload, after our plugins stopped.
		view.webContents.on("will-prevent-unload", (ev) => ev.preventDefault());
		// Prevent navigation if google is processing login
		view.webContents.on("will-navigate", (ev, location) => {
			if (this.isGoogleLoginProcessing) {
				ev.preventDefault();
				return;
			}
			if (!lastLocation || new URL(lastLocation).origin !== new URL(location).origin) {
				logger.info(`will-navigate: ${location}`);
			}
			if (location?.match(/^https?\:\/\/(accounts)?.google.([a-z]+)/)) {
				ev.preventDefault();
				this.handleGoogleLogin(location, view);
			} else if (isPremiumPage(location)) {
				// YTM sends signed-out users here with its own script, not a server redirect.
				void this.loginOnPremiumPage(view);
			}
		});

		// Handle YouTube Music View navigation, restart internal app service cycle if needed
		view.webContents.on("will-navigate", (ev, location) => {
			if (!lastLocation?.match(defaultUrl) && !!location?.match(defaultUrl)) {
				serverMain.emit("app.loadStart");
			} else {
				pushWindowStates(view.webContents.id);
			}
		});
		// Handle YouTube Music View redirects that may require premium subscription
		view.webContents.on("will-redirect", (event) => {
			if (isPremiumPage(event.url)) void this.loginOnPremiumPage(view);
		});
		// view.webContents.on("did-finish-load", () => {
		// 	if (this._youtubeReady) return;
		// 	setTimeout(() => {
		// 		if (this._youtubeReady) return;
		// 		logger.warn("app.loadEnd fallback after youtube did-finish-load");
		// 		serverMain.emit("app.loadEnd");
		// 	}, 2500);
		// });
		view.webContents.on("page-title-updated", (ev, title) => view.webContents.emit("window-title-updated", title));
	}

	/** Signed-out users get the login; signed-in users without Premium keep YouTube's page. */
	private async loginOnPremiumPage(view: WebContentsView) {
		if (this.isGoogleLoginProcessing) return;
		const cookies = await view.webContents.session.cookies
			.get({ url: "https://www.youtube.com", name: "SAPISID" })
			.catch(() => []);
		// Re-check: a second navigation may have started the login while the cookies were read.
		if (cookies.length > 0 || this.isGoogleLoginProcessing) return;
		await this.handleGoogleLogin(GOOGLE_LOGIN_URL, view);
	}

	private async handleGoogleLogin(location: string, view: WebContentsView) {
		this.isGoogleLoginProcessing = true;
		try {
			const isAuthenticated = await googleLoginPopup(location, this.mainWindow!);
			if (isAuthenticated) {
				serverMain.emit("app.loadStart");
				// Not reload(): the view can still be on the /musicpremium page that asked for the login.
				await view.webContents.loadURL(defaultUrl);
			}
		} catch (error) {
			logger.error("Error handling Google login", error);
		} finally {
			this.isGoogleLoginProcessing = false;
		}
	}
	private _youtubeReady: boolean = false;
	get youtubeReady() {
		return this._youtubeReady;
	}
	private setupViewEvents(viewsReady: Promise<void>) {
		const handleLoadEnd = () => {
			if (!this.mainWindow || this.mainWindow.isDestroyed() || !this.loadingView || !this.views) return;
			this.mainWindow.contentView.removeChildView(this.loadingView);
			this.mainWindow.contentView.addChildView(this.views.toolbarView);
			this._youtubeReady = true;
			applyYoutubeZoom();
		};
		const handleLoadStart = debounce(() => {
			if (!this.mainWindow || this.mainWindow.isDestroyed() || !this.loadingView || !this.views) return;
			if (!this.mainWindow.contentView.children?.find((x) => this.loadingView?.webContents && x === this.loadingView)) {
				this.mainWindow.contentView.addChildView(this.loadingView);
			}
			this._youtubeReady = false;
		}, 100);

		// The page can finish before the local views do; its loadEnd must still remove the loading view.
		serverMain.on("app.loadEnd", () => void viewsReady.then(handleLoadEnd));
		serverMain.on("app.loadStart", handleLoadStart);
	}
	private fromMaximized = false;
	private setupWindowEvents() {
		if (!this.mainWindow || !this.views) return;
		this.mainWindow.on("maximize", () => {
			this.fromMaximized = true;
			this.updateViewBounds();
		});
		this.mainWindow.on("unmaximize", () => {
			this.fromMaximized = false;
			this.updateViewBounds();
		});
		this.mainWindow.on(
			"resize",
			debounce(() => {
				this.updateViewBounds();
			}, 100),
		);
	}
	private updateViewBounds() {
		if (!this.mainWindow || !this.views) return;

		const [winWidth, winHeight] = this.mainWindow.getContentSize();
		logger.debug("updateViewBounds", { winWidth, winHeight, toolbarH: TOOLBAR_HEIGHT });
		this.views.toolbarView.setBounds({
			x: 0,
			y: 0,
			width: winWidth,
			height: TOOLBAR_HEIGHT,
		});
		this.views.youtubeView.setBounds({
			x: 0,
			y: TOOLBAR_HEIGHT,
			width: winWidth,
			height: winHeight - TOOLBAR_HEIGHT,
		});
	}
	private async initializeWindowState(bounds: { width: number; height: number }) {
		if (!this.mainWindow || !this.views) return;

		const { state } = await wrapWindowHandler(this.mainWindow, "root", { ...bounds });

		if (state?.maximized) {
			this.mainWindow.maximize();
		} else {
			this.mainWindow.setBounds({ ...state });
			logger.debug("initializeWindowState", state);
		}

		// callWindowListeners(this.mainWindow, "will-resize", state);
		logger.debug("windowState", this.mainWindow.getBounds());

		try {
			await this.youtubeLoad;
		} catch (error) {
			// Offline or redirected (Korea: /musicpremium). The window must still open.
			this.handleFailedLoad(this.views.youtubeView, error);
		}

		if (isDevelopment || isProdDebug) {
			this.views.youtubeView.webContents.openDevTools({ mode: "detach" });
		}

		if (process.platform === "darwin") {
			const bounds = getBoundsWithScaleFactor(this.mainWindow);
			this.mainWindow.setBounds({
				width: bounds.width + 1,
			});
			this.mainWindow.setBounds({
				width: bounds.width - 1,
			});
		}
	}

	private handleFailedLoad(view: WebContentsView, error: unknown) {
		logger.warn("YouTube Music did not load", error);
		// Aborted = another page took over, such as the login; a retry would interrupt it.
		if ((error as { code?: string })?.code === "ERR_ABORTED") {
			if (this.loadingView) this.mainWindow?.contentView.removeChildView(this.loadingView);
			return;
		}
		setTimeout(() => {
			if (!view.webContents || view.webContents.isDestroyed()) return;
			view.webContents.loadURL(defaultUrl).catch((err) => this.handleFailedLoad(view, err));
		}, 5000);
	}

	getWindow() {
		return this.mainWindow;
	}

	getViews() {
		return this.views;
	}
}
