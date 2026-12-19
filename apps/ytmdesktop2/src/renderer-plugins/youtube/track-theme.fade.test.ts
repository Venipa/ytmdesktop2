import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COVER_FADE_MS, type CoverLayers, createCoverFade } from "./track-theme.fade";

describe("createCoverFade", () => {
	beforeEach(() => void vi.useFakeTimers());
	afterEach(() => void vi.useRealTimers());

	const setup = (load: (image: string) => Promise<unknown> = async () => undefined) => {
		const frames: string[] = [];
		const show = createCoverFade(load, ({ images, visible }: CoverLayers) => void frames.push(`${images.join(" ")} ${visible}`));
		return { frames, show };
	};

	it("puts the new cover on the hidden layer and drops the old one after the fade", async () => {
		const { frames, show } = setup();
		await show("a");
		await vi.advanceTimersByTimeAsync(COVER_FADE_MS);
		await show("b");
		expect(frames.at(-1)).toBe("b a 0");
		await vi.advanceTimersByTimeAsync(COVER_FADE_MS);
		expect(frames.at(-1)).toBe("b none 0");
	});

	it("waits for a running fade and then shows only the latest cover", async () => {
		const { frames, show } = setup();
		await show("a");
		void show("b");
		void show("c");
		await vi.advanceTimersByTimeAsync(COVER_FADE_MS * 3);
		expect(frames.join()).not.toContain("b");
		expect(frames.at(-1)).toBe("c none 0");
	});

	it("ignores a slow cover once a newer one was asked for", async () => {
		const { frames, show } = setup((image) => new Promise((resolve) => setTimeout(resolve, image === "slow" ? 5000 : 10)));
		void show("slow");
		void show("fast");
		await vi.advanceTimersByTimeAsync(10_000);
		expect(frames.join()).not.toContain("slow");
		expect(frames.at(-1)).toBe("none fast 1");
	});

	it("does nothing when the same cover is sent again", async () => {
		const { frames, show } = setup();
		await show("a");
		await vi.advanceTimersByTimeAsync(COVER_FADE_MS);
		const count = frames.length;
		await show("a");
		expect(frames).toHaveLength(count);
	});
});
