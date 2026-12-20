import type { TrackData } from "@shared/track/trackData";
import type { App } from "electron";
import { beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ enabled: true, status: 200, fetch: vi.fn() }));
vi.mock("electron", () => ({ net: { fetch: h.fetch } }));
vi.mock("@main/lib/secureStore", () => ({ default: { get: async () => "token" } }));
vi.mock("@main/core/baseProvider", () => ({
	BaseProvider: class {
		logger = { error: () => undefined };
		getProvider = () => ({ get: (key: string, fallback: unknown) => (key === "listenbrainz.enabled" ? h.enabled : fallback) });
	},
}));

import ListenBrainzProvider from "./service";

const track = { video: { videoId: "a", title: "Song", author: "x" }, meta: { duration: 200, startedAt: 1700000000 } } as unknown as TrackData;
let provider: ListenBrainzProvider;

beforeEach(async () => {
	h.enabled = true;
	h.status = 200;
	h.fetch.mockReset().mockImplementation(async () => new Response("{}", { status: h.status }));
	provider = new ListenBrainzProvider({ getVersion: () => "1.0.0" } as App);
	await provider.OnInit();
});

it("sends the same listen once, and a new one again", async () => {
	expect(await provider.handleTrackChange(track, { epoch: 1 })).toBe(true);
	expect(await provider.handleTrackChange(track, { epoch: 1 })).toBe(false);
	expect(h.fetch).toHaveBeenCalledTimes(1);
	expect(await provider.handleTrackChange(track, { epoch: 2 })).toBe(true);
});

it("sends nothing while it is switched off", async () => {
	h.enabled = false;
	await provider.handleTrackStart(track);
	expect(await provider.handleTrackChange(track, { epoch: 1 })).toBe(false);
	expect(h.fetch).not.toHaveBeenCalled();
});

it("reports a refused token, but not a server error", async () => {
	h.status = 500;
	await provider.handleTrackStart(track);
	expect(provider.getStatus().rejected).toBe(false);
	h.status = 401;
	await provider.handleTrackStart(track);
	expect(provider.getStatus().rejected).toBe(true);
});
