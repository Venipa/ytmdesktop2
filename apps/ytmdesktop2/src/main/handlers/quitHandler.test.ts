import { EventEmitter } from "node:events";
import { afterEach, describe, expect, it, vi } from "vitest";

type FakeEvent = {
	defaultPrevented: boolean;
	preventDefault(): void;
};

function createFakeEvent(): FakeEvent {
	return {
		defaultPrevented: false,
		preventDefault() {
			this.defaultPrevented = true;
		},
	};
}

async function flushImmediate(): Promise<void> {
	for (let i = 0; i < 10; i += 1) {
		await Promise.resolve();
	}
	await new Promise<void>((resolve) => setImmediate(resolve));
}

async function setupQuitHandler(opts: { isMacOS: boolean; minimizeToTray: boolean }) {
	vi.resetModules();

	const appEmitter = new EventEmitter();
	const powerMonitorEmitter = new EventEmitter();
	const serverMainEmitter = new EventEmitter();
	const windowEmitter = new EventEmitter();
	const setTrayState = vi.fn();
	const runLifecycle = vi.fn(async () => {});
	const saveToDrive = vi.fn();
	const exec = vi.fn(async () => {});

	let windowOpen = true;
	let windowVisible = true;
	let electronIsQuitting = false;
	let shutdownCount = 0;
	let appQuitCalls = 0;

	const emitCancelable = (emitter: EventEmitter, eventName: string) => {
		const ev = createFakeEvent();
		emitter.emit(eventName, ev);
		return ev;
	};

	const closeMainWindow = () => {
		if (!windowOpen) return;
		const ev = emitCancelable(windowEmitter, "close");
		if (ev.defaultPrevented) return;
		windowOpen = false;
		if (electronIsQuitting) {
			shutdownCount += 1;
		} else {
			appEmitter.emit("window-all-closed");
		}
	};

	// Mirrors Electron's Browser::Quit():
	//   is_quitting_ = HandleBeforeQuit();
	//   if (!is_quitting_) return;
	//   if (WindowList::IsEmpty()) NotifyAndShutdown(); else CloseAllWindows();
	const browserQuit = () => {
		appQuitCalls += 1;
		if (electronIsQuitting) return;
		const ev = emitCancelable(appEmitter, "before-quit");
		electronIsQuitting = !ev.defaultPrevented;
		if (!electronIsQuitting) return;
		if (!windowOpen) {
			shutdownCount += 1;
		} else {
			closeMainWindow();
		}
	};

	const mockApp = Object.assign(appEmitter, {
		quit: vi.fn(() => browserQuit()),
		relaunch: vi.fn(),
		exit: vi.fn(),
	});

	vi.doMock("@electron-toolkit/utils", () => ({
		platform: {
			isMacOS: opts.isMacOS,
			isWindows: !opts.isMacOS,
			isLinux: false,
		},
	}));

	vi.doMock("electron", () => ({
		app: mockApp,
		powerMonitor: powerMonitorEmitter,
	}));

	vi.doMock("electron-updater", () => ({
		autoUpdater: {
			quitAndInstall: vi.fn(),
		},
	}));

	vi.doMock("@main/infra/devUtils", () => ({
		isDevelopment: false,
	}));

	vi.doMock("@main/ipc/serverEvents", () => ({
		serverMain: serverMainEmitter,
	}));

	vi.doMock("@main/lifecycle", () => ({
		runLifecycle,
	}));

	vi.doMock("@shared/utils/console", () => ({
		logger: {
			error: vi.fn(),
			warn: vi.fn(),
			info: vi.fn(),
			debug: vi.fn(),
		},
	}));

	vi.doMock("./trayState", () => ({
		setTrayState,
	}));

	const mainWindow = {
		main: Object.assign(windowEmitter, {
			isDestroyed: () => !windowOpen,
			isVisible: () => windowVisible,
			hide: vi.fn(() => {
				windowVisible = false;
			}),
			setSkipTaskbar: vi.fn(),
		}),
		views: {},
	};

	const serviceCollection = {
		getTypedProvider: (name: string) => {
			if (name === "settings") {
				return {
					get: (key: string) => (key === "app.minimizeTrayOverride" ? opts.minimizeToTray : undefined),
					saveToDrive,
				};
			}
			return undefined;
		},
		exec,
	};

	const { attachQuitHandler, isAppQuitting } = await import("./quitHandler");
	attachQuitHandler(mainWindow as never, serviceCollection as never);

	return {
		appEmitter,
		mockApp,
		powerMonitorEmitter,
		serverMainEmitter,
		windowEmitter,
		mainWindow,
		setTrayState,
		runLifecycle,
		saveToDrive,
		exec,
		browserQuit,
		closeMainWindow,
		isAppQuitting,
		getState: () => ({
			windowOpen,
			windowVisible,
			electronIsQuitting,
			shutdownCount,
			appQuitCalls,
		}),
	};
}

afterEach(() => {
	vi.resetModules();
	vi.clearAllMocks();
});

describe("attachQuitHandler", () => {
	it("quits macOS in a single attempt when minimizeToTray is disabled and defers inner app.quit past microtasks", async () => {
		const ctx = await setupQuitHandler({ isMacOS: true, minimizeToTray: false });

		ctx.browserQuit();
		expect(ctx.isAppQuitting()).toBe(true);
		expect(ctx.getState().shutdownCount).toBe(0);

		// Microtasks alone must not invoke app.quit() before the outer before-quit turn finishes unwinding.
		await Promise.resolve();
		await Promise.resolve();
		expect(ctx.mockApp.quit).toHaveBeenCalledTimes(0);

		await flushImmediate();
		expect(ctx.saveToDrive).toHaveBeenCalledTimes(1);
		expect(ctx.exec).toHaveBeenCalledWith("OnDestroy");
		expect(ctx.runLifecycle).toHaveBeenCalledWith("destroy");
		expect(ctx.mockApp.quit).toHaveBeenCalledTimes(1);
		expect(ctx.getState().windowOpen).toBe(false);
		expect(ctx.getState().shutdownCount).toBe(1);
	});

	it("quits macOS on before-quit even when minimizeToTray is enabled, while window close hides to tray", async () => {
		const ctx = await setupQuitHandler({ isMacOS: true, minimizeToTray: true });

		// Window close (red button / Cmd+W) should hide to tray.
		ctx.closeMainWindow();
		expect(ctx.setTrayState).toHaveBeenCalledWith("hidden");
		expect(ctx.mainWindow.main.hide).toHaveBeenCalledTimes(1);
		expect(ctx.getState().windowOpen).toBe(true);
		expect(ctx.getState().windowVisible).toBe(false);
		expect(ctx.isAppQuitting()).toBe(false);

		// Cmd+Q / Menu Bar Quit / Dock Quit (before-quit) should quit in 1 attempt.
		ctx.browserQuit();
		expect(ctx.isAppQuitting()).toBe(true);
		await flushImmediate();
		expect(ctx.mockApp.quit).toHaveBeenCalledTimes(1);
		expect(ctx.getState().windowOpen).toBe(false);
		expect(ctx.getState().shutdownCount).toBe(1);
	});

	it("completes macOS quit on window-all-closed when quitting is already marked true", async () => {
		const ctx = await setupQuitHandler({ isMacOS: true, minimizeToTray: false });

		// Simulate an interrupted quit where quitting is already true and then all windows close.
		ctx.browserQuit();
		expect(ctx.isAppQuitting()).toBe(true);

		ctx.appEmitter.emit("window-all-closed");
		await flushImmediate();

		expect(ctx.mockApp.quit).toHaveBeenCalled();
		expect(ctx.getState().shutdownCount).toBe(1);
	});

	it("hides to tray on Windows for before-quit, window-close, and non-forced ipc-quit, and quits on forced ipc-quit", async () => {
		const ctx = await setupQuitHandler({ isMacOS: false, minimizeToTray: true });

		ctx.browserQuit();
		expect(ctx.isAppQuitting()).toBe(false);
		expect(ctx.setTrayState).toHaveBeenCalledWith("hidden");

		ctx.closeMainWindow();
		expect(ctx.isAppQuitting()).toBe(false);
		expect(ctx.getState().windowOpen).toBe(true);

		ctx.serverMainEmitter.emit("app.quit", null, false);
		await flushImmediate();
		expect(ctx.isAppQuitting()).toBe(false);
		expect(ctx.mockApp.quit).toHaveBeenCalledTimes(0);

		ctx.serverMainEmitter.emit("app.quit", null, true);
		await flushImmediate();
		expect(ctx.isAppQuitting()).toBe(true);
		expect(ctx.mockApp.quit).toHaveBeenCalledTimes(1);
		expect(ctx.getState().shutdownCount).toBe(1);
	});

	it("does not preventDefault on before-quit after powerMonitor shutdown", async () => {
		const ctx = await setupQuitHandler({ isMacOS: true, minimizeToTray: true });

		ctx.powerMonitorEmitter.emit("shutdown");
		expect(ctx.isAppQuitting()).toBe(true);

		const ev = createFakeEvent();
		ctx.appEmitter.emit("before-quit", ev);
		expect(ev.defaultPrevented).toBe(false);

		await flushImmediate();
		expect(ctx.mockApp.quit).toHaveBeenCalledTimes(1);
		expect(ctx.getState().shutdownCount).toBe(1);
	});
});
