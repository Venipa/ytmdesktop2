import { describe, expect, it } from "vitest";
import { shouldCancelWindowClose, shouldHideToTray } from "./quitPolicy";

describe("shouldCancelWindowClose", () => {
	it("cancels close when idle so hide-to-tray or cleanup can run", () => {
		expect(shouldCancelWindowClose({ quitting: false, hideToTray: true })).toBe(true);
	});

	it("does not cancel close once quitting", () => {
		expect(shouldCancelWindowClose({ quitting: true })).toBe(false);
		expect(shouldCancelWindowClose({ quitting: true, hideToTray: true })).toBe(false);
	});
});

describe("shouldHideToTray", () => {
	it("does not hide on macOS before-quit even when minimizeToTray is enabled", () => {
		expect(shouldHideToTray({ trigger: "before-quit", minimizeToTray: true, isMacOS: true })).toBe(false);
	});

	it("hides on macOS window-close when minimizeToTray is enabled", () => {
		expect(shouldHideToTray({ trigger: "window-close", minimizeToTray: true, isMacOS: true })).toBe(true);
		expect(shouldHideToTray({ trigger: "window-close", minimizeToTray: false, isMacOS: true })).toBe(false);
	});

	it("hides on Windows/Linux for before-quit, window-close, and non-forced ipc-quit when minimizeToTray is enabled", () => {
		expect(shouldHideToTray({ trigger: "before-quit", minimizeToTray: true, isMacOS: false })).toBe(true);
		expect(shouldHideToTray({ trigger: "window-close", minimizeToTray: true, isMacOS: false })).toBe(true);
		expect(shouldHideToTray({ trigger: "ipc-quit", minimizeToTray: true, isMacOS: false })).toBe(true);
	});

	it("never hides when forceQuit or quitting is true on any platform", () => {
		for (const isMacOS of [true, false]) {
			for (const trigger of ["window-close", "before-quit", "ipc-quit"] as const) {
				expect(shouldHideToTray({ trigger, minimizeToTray: true, isMacOS, forceQuit: true })).toBe(false);
				expect(shouldHideToTray({ trigger, minimizeToTray: true, isMacOS, quitting: true })).toBe(false);
			}
		}
	});
});
