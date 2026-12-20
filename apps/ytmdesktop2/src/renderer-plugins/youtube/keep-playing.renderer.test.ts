import { afterEach, beforeEach, expect, it, vi } from "vitest";
import keepPlayingRenderer from "./keep-playing.renderer";
import type { RendererPluginContext } from "./world0/types";

beforeEach(() => {
	vi.useFakeTimers();
	vi.stubGlobal("window", { _lact: 0 });
});
afterEach(() => {
	vi.useRealTimers();
	vi.unstubAllGlobals();
});

it("keeps YouTube's activity time fresh only while the setting is on", async () => {
	let change: (key: string, value: unknown) => void = () => undefined;
	const ytmd = {
		settings: { get: async () => false },
		on: (_event: string, handler: typeof change) => {
			change = handler;
			return () => undefined;
		},
	};
	await keepPlayingRenderer.start?.({ ytmd } as unknown as RendererPluginContext);
	const page = window as unknown as { _lact: number };
	vi.advanceTimersByTime(3_600_000);
	expect(page._lact).toBe(0);

	change("player.keepPlaying", true);
	vi.advanceTimersByTime(3_600_000);
	expect(Date.now() - page._lact).toBeLessThanOrEqual(60_000);

	change("player.keepPlaying", false);
	const stopped = page._lact;
	vi.advanceTimersByTime(3_600_000);
	expect(page._lact).toBe(stopped);
});
