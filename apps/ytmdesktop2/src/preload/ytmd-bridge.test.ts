import { beforeEach, expect, it, vi } from "vitest";

const listeners = new Map<string, (...args: unknown[]) => void>();
vi.mock("electron", () => ({
	ipcRenderer: {
		on: (event: string, handler: (...args: unknown[]) => void) => listeners.set(event, handler),
		off: vi.fn(),
		send: vi.fn(),
	},
}));

import { createYtmdBridge } from "./ytmd-bridge";

beforeEach(() => listeners.clear());

it("lets the page read only player settings and write none", async () => {
	const get = vi.fn(async () => true);
	const { settings } = createYtmdBridge({ get });
	for (const key of ["player.res", "volumeRatio.enabled", "app.cpuTamer"]) expect(await settings.get(key)).toBe(true);
	get.mockClear();
	for (const key of ["api", "api.lan", "lastfm.name", "app", "themes.customFile", "playerx", "", ["api"] as unknown as string]) {
		await expect(settings.get(key)).rejects.toThrow("blocked");
	}
	expect(get).not.toHaveBeenCalled();
	expect(Object.keys(settings)).toEqual(["get"]);
});

it("tells the page only about changes it may read", () => {
	const handler = vi.fn();
	createYtmdBridge({ get: vi.fn() }).on("settingsProvider.change", handler);
	const change = listeners.get("settingsProvider.change");
	change?.({}, "api.port", 1, 2);
	expect(handler).not.toHaveBeenCalled();
	change?.({}, "player.res.enabled", true, false);
	expect(handler).toHaveBeenCalledWith("player.res.enabled", true, false);
});
