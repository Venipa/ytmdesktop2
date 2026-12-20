import type { TrackData } from "@shared/track/trackData";
import { expect, it, vi } from "vitest";
import { combineScrobblers } from "./scrobbler";

const service = (connected: boolean, sent = true) => ({
	getState: () => ({ connected, processing: false }),
	handleTrackStart: vi.fn(async () => undefined),
	handleTrackChange: vi.fn(async () => sent),
});
const track = {} as TrackData;

it("sends listens only to connected services", async () => {
	const off = service(false);
	const on = service(true);
	const both = combineScrobblers(() => [off, on, undefined]);
	expect(both.getState().connected).toBe(true);
	await both.handleTrackStart(track, { epoch: 1 });
	expect(await both.handleTrackChange(track, { epoch: 1 })).toBe(true);
	expect(on.handleTrackStart).toHaveBeenCalledWith(track, { epoch: 1 });
	expect(off.handleTrackStart).not.toHaveBeenCalled();
	expect(off.handleTrackChange).not.toHaveBeenCalled();
	expect(combineScrobblers(() => [off]).getState().connected).toBe(false);
});
