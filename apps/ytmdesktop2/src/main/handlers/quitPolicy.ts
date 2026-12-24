let quitting = false;

export function isAppQuitting(): boolean {
	return quitting;
}

export function markAppQuitting(): void {
	quitting = true;
}

export type QuitTrigger = "window-close" | "before-quit" | "ipc-quit";

/** True = preventDefault on BrowserWindow `close` / `before-quit`. */
export function shouldCancelWindowClose(opts: { quitting: boolean; hideToTray?: boolean }): boolean {
	if (opts.quitting) return false;
	return true;
}

/** True = hide the main window to the tray instead of quitting the process. */
export function shouldHideToTray(opts: {
	trigger: QuitTrigger;
	minimizeToTray: boolean;
	isMacOS: boolean;
	forceQuit?: boolean;
	quitting?: boolean;
}): boolean {
	if (!opts.minimizeToTray || opts.forceQuit || opts.quitting) return false;
	if (opts.isMacOS && opts.trigger === "before-quit") return false;
	return true;
}
