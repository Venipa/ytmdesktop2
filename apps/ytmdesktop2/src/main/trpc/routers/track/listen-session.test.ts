import type { TrackData } from "@shared/track/trackData";
import { beforeEach, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ connected: true, sent: [] as string[], nowPlaying: [] as TrackData[] }));
vi.mock("@main/lifecycle", () => ({
	getAppWindows: () => null,
	getYoutubeView: () => null,
	onAfterInit: () => undefined,
	requireAppWindows: () => ({ views: {}, sendToAllViews: () => undefined }),
	getLifecycleContext: () => ({
		getProvider: (name: string) =>
			name === "listenbrainz"
				? {
						getState: () => ({ connected: h.connected, processing: false }),
						handleTrackStart: async (track: TrackData) => void h.nowPlaying.push(track),
						handleTrackChange: async (track: TrackData) => h.sent.push(track.video.videoId) > 0,
					}
				: undefined,
	}),
}));
vi.mock("@main/ipc/serverEvents", () => ({ serverMain: { on: () => undefined } }));
vi.mock("@main/services/thumbnailCache", () => ({ thumbnailCache: {} }));

import { TrackService } from "./service";

const song = (id: string) => ({ video: { videoId: id, title: id, author: "x" }, meta: { duration: 200, isAudioExclusive: true } }) as unknown as TrackData;

/** The steps that the player events reach after their delays. */
type Session = {
	_pendingTrackId: string;
	_trackDataCache: unknown;
	setTrackState(fn: (state: { playing: boolean }) => void): void;
	noteProgressForLastFm(progress: number, duration: number, isPlaying: boolean): void;
	pendingScrobble: { createdAtMs: number } | null;
	trackNeedsLastFm(track: TrackData): boolean;
	onSongStart(track: TrackData): Promise<void>;
	onSongRestart(track: TrackData): Promise<void>;
	maybeScrobbleFromProgress(progress: number, duration: number): void;
};
let service: Session;

async function playTo(id: string, seconds: number) {
	service._pendingTrackId = id;
	if (service.trackNeedsLastFm(song(id))) await service.onSongStart(song(id));
	if (service.pendingScrobble) service.pendingScrobble.createdAtMs = 0;
	service.maybeScrobbleFromProgress(seconds, 200);
	await Promise.resolve();
}

beforeEach(() => {
	vi.useFakeTimers();
	h.connected = true;
	h.sent = [];
	h.nowPlaying = [];
	service = new TrackService() as unknown as Session;
	service.setTrackState((state) => void (state.playing = true));
});

it("counts a song again when another one played while tracking was off", async () => {
	await playTo("A", 150);
	h.connected = false;
	await playTo("B", 150);
	h.connected = true;
	await playTo("A", 150);
	expect(h.sent).toEqual(["A", "A"]);
});

it("never sends a listen that finished while tracking was off", async () => {
	await playTo("A", 20);
	h.connected = false;
	await playTo("A", 150);
	await playTo("B", 150);
	h.connected = true;
	await playTo("C", 20);
	expect(h.sent).toEqual([]);
});

it("forgets a looped song while tracking is off", async () => {
	await playTo("A", 20);
	h.connected = false;
	await playTo("A", 150);
	await service.onSongRestart(song("A"));
	h.connected = true;
	await playTo("A", 10);
	expect(h.sent).toEqual([]);
});

it("keeps the listen when tracking is off only for a moment", async () => {
	await playTo("A", 20);
	h.connected = false;
	await playTo("A", 40);
	h.connected = true;
	await playTo("A", 150);
	expect(h.sent).toEqual(["A"]);
});

it("starts a paused song when it plays, with that time", async () => {
	service.setTrackState((state) => void (state.playing = false));
	service._pendingTrackId = "A";
	service._trackDataCache = { id: "A", ...song("A") };
	await service.onSongStart(song("A"));
	service.noteProgressForLastFm(0, 200, false);
	expect(h.nowPlaying).toEqual([]);

	vi.advanceTimersByTime(7_200_000);
	service.setTrackState((state) => void (state.playing = true));
	service.noteProgressForLastFm(0, 200, true);
	service.noteProgressForLastFm(1, 200, true);
	expect(h.nowPlaying.map((track) => track.meta.startedAt)).toEqual([Date.now() / 1000]);
});
