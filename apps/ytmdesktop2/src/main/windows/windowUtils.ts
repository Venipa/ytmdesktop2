import { platform } from "@electron-toolkit/utils";
import { lockAppChromeZoom } from "@main/domain/uiZoom";
import { isDevelopment, isProdDebug } from "@main/infra/devUtils";
import { createYmlStore } from "@main/lib/store/createYmlStore";
import { attachTrpcWindow } from "@main/trpc/handler";
import { createLogger } from "@shared/utils/console";
import { BrowserWindow, screen, shell, WebContentsView } from "electron";
import { join } from "path";
import appIconPath from "~/build/favicon.ico?asset";
import { registerWindowDialogResponse } from "./dialogResponse";
import { loadUrlOfWindow, syncWindowStateToWebContents } from "./webContentUtils";

export type WindowOptions = {
	path: string;
	parent: BrowserWindow;
	minHeight?: number;
	minWidth?: number;
	maxHeight?: number;
	maxWidth?: number;
	height?: number;
	width?: number;
	top?: boolean;
	showTaskBar?: boolean;
	maximizeable?: boolean;
	minimizeable?: boolean;
	show?: boolean;
	/** Electron BrowserWindow `type` (e.g. macOS `panel` for tray popups). */
	type?: Electron.BrowserWindowConstructorOptions["type"];
	/** Open detached DevTools (defaults to true in development). */
	devtools?: boolean;
	/** Transparent frameless window (no background colour / shadow) — desktop overlays. */
	transparent?: boolean;
	/** Native resize borders (default true). */
	resizable?: boolean;
	/** Extra BrowserWindow options merged last (alwaysOnTop, focusable, …). */
	extraOptions?: Electron.BrowserWindowConstructorOptions;
};
const log = createLogger("main");
export function parseScriptPath(p: string) {
	log.child("parseScriptPath").debug(__dirname, p);
	return join(__dirname, "../preload", p);
}
/** Center child over parent bounds (works across multi-monitor). */
export function centerWindowOnParent(win: BrowserWindow, parent?: BrowserWindow | null) {
	if (!win || win.isDestroyed() || !parent || parent.isDestroyed()) return;
	const parentBounds = parent.getBounds();
	const { width, height } = win.getBounds();
	const x = Math.round(parentBounds.x + (parentBounds.width - width) / 2);
	const y = Math.round(parentBounds.y + (parentBounds.height - height) / 2);
	win.setPosition(x, y);
}

/** A page that is still not ready after this long is shown as it is. */
const PAGE_READY_TIMEOUT_MS = 1500;

/** The load event fires before the page, its font and its settings are drawn; wait for the renderer's own signal. */
async function waitForPageReady(win: BrowserWindow) {
	await Promise.race([
		win.webContents.executeJavaScript("window.pageReady").catch((err) => log.warn("page ready check failed", err)),
		new Promise((resolve) => setTimeout(resolve, PAGE_READY_TIMEOUT_MS)),
	]);
}

export async function createAppWindow(appOptions?: Partial<WindowOptions>) {
	// eslint-disable-next-line prefer-const
	let {
		parent,
		path,
		minHeight,
		minWidth,
		maxHeight,
		maxWidth,
		height,
		width,
		top,
		showTaskBar,
		minimizeable,
		maximizeable,
		show,
		type,
		devtools,
		transparent,
		resizable,
		extraOptions,
	} = appOptions ?? {};
	if (!path) path = "/";
	const shouldShow = show ?? true;
	const shouldOpenDevtools = devtools ?? (isDevelopment || isProdDebug);
	// Create hidden so we can position relative to parent before first paint (avoids primary-display flash).
	const win = new BrowserWindow({
		width: width ?? 800,
		height: height ?? 600,
		minWidth: minWidth ?? 800,
		minHeight: minHeight ?? 480,
		maxWidth,
		maxHeight,
		show: false,
		minimizable: minimizeable === true,
		maximizable: maximizeable === true,
		// Transparent windows must not paint an opaque backdrop.
		...(transparent ? { transparent: true, hasShadow: false } : { backgroundColor: "#000000" }),
		resizable: resizable !== false,
		fullscreenable: !maxWidth && !maxHeight,
		icon: appIconPath,
		frame: false,
		parent,
		modal: parent && top === true,
		skipTaskbar: showTaskBar === false,
		darkTheme: true,
		...(type ? { type } : {}),
		...extraOptions,
		webPreferences: {
			// Use pluginOptions.nodeIntegration, leave this alone
			// See nklayman.github.io/vue-cli-plugin-electron-builder/guide/security.html#node-integration for more info
			nodeIntegration: import.meta.env.ELECTRON_NODE_INTEGRATION === "true",
			contextIsolation: true,
			sandbox: false,
			preload: join(__dirname, "../preload/api.js"),
			...extraOptions?.webPreferences,
		},
	});

	await loadUrlOfWindow(win, path);
	lockAppChromeZoom(win.webContents);
	if (shouldOpenDevtools) win.webContents.openDevTools({ mode: "detach" });
	win.webContents.setWindowOpenHandler(({ url }) => {
		if (url.startsWith("http")) {
			shell.openExternal(url);
		}
		return { action: "deny" };
	});
	syncWindowStateToWebContents(win)(win.webContents);
	attachTrpcWindow(win);
	if (parent) {
		centerWindowOnParent(win, parent);
		// Chromium hides a closing window before destroying it; Windows then activates the next window in Z-order
		// (often another app) instead of the owner. Hand focus back while the child is still the active window.
		win.on("close", () => {
			if (!win.isFocused() || parent.isDestroyed() || !parent.isVisible() || parent.isMinimized()) return;
			parent.focus();
		});
	}
	await waitForPageReady(win);
	if (shouldShow && !win.isDestroyed()) {
		win.show();
		win.moveTop();
	}
	return win;
}
export async function createAppDialogWindow<Action extends string = "close" | "ok">(
	appOptions?: Partial<WindowOptions> & { onResponse?: (action: Action) => void },
) {
	const win = await createAppWindow(appOptions);
	const onResponse = appOptions?.onResponse;
	if (onResponse) {
		const unregister = registerWindowDialogResponse(win.webContents.id, (action) => onResponse(action as Action));
		win.on("closed", unregister);
	}
	win.webContents.on("ipc-message", (ev, channel, data) => {
		if (channel === "window.response" && typeof data === "object" && typeof data.action === "string") {
			ev.reply("window.response", "ok");
			onResponse?.(data.action as Action);
		}
	});
	return win;
}
function getScaleFactor(win: BrowserWindow) {
	if (!platform.isWindows) {
		return 1;
	}
	const [x, y] = win.getPosition();
	const currentDisplay = screen.getDisplayNearestPoint({ x, y });
	return currentDisplay.scaleFactor;
}
function calculateSizeWithScaleFactor(x: number, y: number, width: number, height: number) {
	const currentDisplay = screen.getDisplayNearestPoint({ x, y });
	const scaleFactor = platform.isWindows ? currentDisplay.scaleFactor : 1;
	if (scaleFactor === 1) return { width, height, scaleFactor };
	return {
		width: width / scaleFactor,
		height: height / scaleFactor,
		scaleFactor,
	};
}
function getSizeOfWindowNative(win: BrowserWindow) {
	const { width, height } = win.getBounds();
	return {
		width,
		height,
	};
}
function getSizeOfWindow(win: BrowserWindow) {
	const { width, height, x, y } = win.getBounds();
	return calculateSizeWithScaleFactor(x, y, width, height);
}
function getDisplayNearestPoint(win: BrowserWindow) {
	const [x, y] = win.getPosition();
	const { bounds } = screen.getDisplayNearestPoint({ x, y });
	return bounds;
}
function getNearestDisplay(win: BrowserWindow) {
	const [x, y] = win.getPosition();
	return screen.getDisplayNearestPoint({ x, y });
}
export function getBoundsWithScaleFactor(win: BrowserWindow) {
	const { width, height, x, y } = win.getBounds();
	const { width: dWidth, height: dHeight, scaleFactor } = calculateSizeWithScaleFactor(x, y, width, height);
	return { x, y, width: dWidth, height: dHeight, scaleFactor };
}
export async function wrapWindowHandler(
	win: BrowserWindow,
	windowName: string,
	{
		width: defaultWidth,
		height: defaultHeight,
		persist,
	}: { width: number; height: number; persist?: () => boolean },
) {
	const key = "window-state";
	const name = `window-state-${windowName}`;
	const store = createYmlStore(name);
	const defaultSize = {
		width: defaultWidth,
		height: defaultHeight,
	};
	let state: { width: number; height: number; x: number; y: number; maximized?: boolean } | null = null;
	const restore = () => store.get(key, defaultSize);
	const raw = restore();
	const restored = typeof raw?.x === "number" && typeof raw?.y === "number";

	const getCurrentPosition = () => {
		const [x, y] = win.getPosition();
		const { width, height } = getSizeOfWindowNative(win);
		return {
			x,
			y,
			width,
			height,
			maximized: win.isMaximized(),
		};
	};

	const windowWithinBounds = (windowState, bounds) => {
		return (
			windowState.x >= bounds.x &&
			windowState.y >= bounds.y &&
			windowState.x + windowState.width <= bounds.x + bounds.width &&
			windowState.y + windowState.height <= bounds.y + bounds.height
		);
	};

	// Centre on the primary display; the old math ((w - w) / 2) always gave 0,0, the top left corner.
	const resetToDefaults = () => {
		const area = screen.getPrimaryDisplay().workArea;
		const { width, height } = getSizeOfWindowNative(win);
		return {
			x: Math.round(area.x + (area.width - width) / 2),
			y: Math.round(area.y + (area.height - height) / 2),
			width,
			height,
		};
	};

	const ensureVisibleOnSomeDisplay = (windowState) => {
		const visible = screen.getAllDisplays().some((display) => {
			return windowWithinBounds(windowState, display.bounds);
		});
		if (!visible) {
			// Window is partially or fully not visible now.
			// Reset it to safe defaults.
			return resetToDefaults();
		}
		return windowState;
	};
	const saveState = () => {
		if (win.isDestroyed()) return;
		if (persist && !persist()) return;
		if (!win.isMinimized() && !win.isMaximized()) {
			state = Object.assign({}, state, getCurrentPosition());
		}
		store.set(key, state);
		log.debug("saveWindowState", state);
	};
	state = ensureVisibleOnSomeDisplay(raw);

	// Electron getBounds/setBounds use DIP already — do not divide by display.scaleFactor
	// (that shrunk windows on Windows 125%/150% HiDPI).
	log.debug("restoreWindowState", state, {
		displayScaleFactor: platform.isWindows && state ? screen.getDisplayNearestPoint({ x: state.x, y: state.y }).scaleFactor : 1,
	});
	win.on("close", saveState);
	/** saved: the stored rectangle before the on-screen check, for windows that clamp it themselves. */
	return { state, saveState, restored, saved: raw as typeof state };
}
export async function onWindowLoad(
	win: WebContentsView | BrowserWindow,
	callback: () => void | Promise<void>,
	options: { once?: boolean } = { once: false },
): Promise<void> {
	if (!win.webContents.isLoading()) {
		await callback();
		return;
	}
	if (options.once) {
		await new Promise<void>((resolve) => {
			win.webContents.once("did-finish-load", () => resolve());
		});
		await callback();
		return;
	}
	win.webContents.on("did-finish-load", () => void callback());
}

export { appIconPath };
