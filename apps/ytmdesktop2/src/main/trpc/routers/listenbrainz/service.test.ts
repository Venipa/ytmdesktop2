import type { TrackData } from "@shared/track/trackData";
import type { App } from "electron";
import { beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ enabled: true, status: 200, fetch: vi.fn(), statusSent: vi.fn() }));
vi.mock("electron", () => ({ net: { fetch: h.fetch } }));
vi.mock("@main/lib/secureStore", () => ({ default: { get: async () => "token" } }));
vi.mock("@main/core/baseProvider", () => ({
	BaseProvider: class {
		logger = { error: () => undefined };
		windowContext = { sendToAllViews: h.statusSent };
		getProvider = () => ({ get: (key: string, fallback: unknown) => (key === "listenbrainz.enabled" ? h.enabled : fallback) });
	},
}));

import ListenBrainzProvider from "./service";

const track = { video: { videoId: "a", title: "Song", author: "x" }, meta: { duration: 200, startedAt: 1700000000 } } as unknown as TrackData;
let provider: ListenBrainzProvider;

beforeEach(async () => {
	h.enabled = true;
	h.status = 200;
	h.statusSent.mockClear();
	h.fetch.mockReset().mockImplementation(async () => new Response(JSON.stringify(h.status === 401 ? { error: "Invalid authorization token." } : {}), { status: h.status }));
	provider = new ListenBrainzProvider({ getVersion: () => "1.0.0" } as App);
	await provider.OnInit();
});

it("sends the same listen once, and a new one again", async () => {
	expect(await provider.handleTrackChange(track, { epoch: 1 })).toBe(true);
	expect(await provider.handleTrackChange(track, { epoch: 1 })).toBe(false);
	expect(h.fetch).toHaveBeenCalledTimes(1);
	expect(await provider.handleTrackChange(track, { epoch: 2 })).toBe(true);
});

it("tells the windows about the stored token after the start", () => {
	provider.AfterInit();
	expect(h.statusSent).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ hasToken: true }));
});

it("sends nothing while it is switched off", async () => {
	h.enabled = false;
	await provider.handleTrackStart(track);
	expect(await provider.handleTrackChange(track, { epoch: 1 })).toBe(false);
	expect(h.fetch).not.toHaveBeenCalled();
});

it("tells the windows once about a problem, and when it works again", async () => {
	for (const status of [200, 500, 500, 401, 200, 200]) {
		h.status = status;
		await provider.handleTrackStart(track);
	}
	expect(h.statusSent.mock.calls.map(([, status]) => status.problem)).toEqual(["The last listen was not sent.", "Invalid authorization token.", null]);
});
