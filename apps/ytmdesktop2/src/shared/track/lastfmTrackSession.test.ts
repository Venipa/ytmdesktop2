import { describe, expect, test } from "vitest";
import {
	decideLastFmSession,
	isProgressWrap,
	lastFmArtist,
	lastFmListenKey,
	lastFmScrobbleRemainingMs,
	mergeLateLastFmMeta,
	preferLastFmTrack,
	relatedIdsIntersect,
	relatedVideoIds,
	shouldRefreshLastFmNowPlaying,
	trackNeedsLastFmPush,
} from "./lastfmTrackSession";
import type { TrackData } from "./trackData";

function makeTrack(opts: {
	videoId: string;
	counterpartVideoId?: string | null;
	isAudioExclusive: boolean;
	title?: string;
	duration?: number;
	startedAt?: number;
}): TrackData {
	return {
		video: {
			videoId: opts.videoId,
			title: opts.title ?? "Track",
			lengthSeconds: String(opts.duration ?? 200),
			channelId: "ch",
			isOwnerViewing: false,
			isCrawlable: true,
			thumbnail: { thumbnails: [] },
			averageRating: 0,
			allowRatings: true,
			viewCount: "0",
			author: "Artist",
			isPrivate: false,
			isUnpluggedCorpus: false,
			musicVideoType: opts.isAudioExclusive ? "MUSIC_VIDEO_TYPE_ATV" : "MUSIC_VIDEO_TYPE_OMV",
			isLiveContent: false,
		},
		context: {} as TrackData["context"],
		meta: {
			isAudioExclusive: opts.isAudioExclusive,
			counterpartVideoId: opts.counterpartVideoId ?? null,
			startedAt: opts.startedAt ?? 1000,
			duration: opts.duration ?? 200,
		},
		music: opts.isAudioExclusive ? { album: "Album" } : undefined,
	};
}

const cloneTrack = <T>(v: T): T => structuredClone(v);

describe("lastfmTrackSession smoke — Song↔Video", () => {
	const songId = "SONG1111111";
	const videoId = "VIDEO222222";

	test("related ids include counterpart pair", () => {
		const song = makeTrack({ videoId: songId, counterpartVideoId: videoId, isAudioExclusive: true });
		const video = makeTrack({ videoId, counterpartVideoId: songId, isAudioExclusive: false });
		expect(relatedVideoIds(song).sort()).toEqual([songId, videoId].sort());
		expect(relatedIdsIntersect(song, video)).toBe(true);
	});

	test("song-only: new session prefers song", () => {
		const song = makeTrack({ videoId: songId, isAudioExclusive: true });
		const decision = decideLastFmSession({
			track: song,
			lastRelatedIds: new Set(),
			pending: null,
			findById: () => undefined,
			cloneTrack,
		});
		expect(decision.type).toBe("new-session");
		if (decision.type === "new-session") {
			expect(decision.preferred.video.videoId).toBe(songId);
			expect(decision.preferred.meta.isAudioExclusive).toBe(true);
		}
	});

	test("video-only no counterpart: new session uses video", () => {
		const video = makeTrack({ videoId, isAudioExclusive: false });
		const decision = decideLastFmSession({
			track: video,
			lastRelatedIds: new Set(),
			pending: null,
			findById: () => undefined,
			cloneTrack,
		});
		expect(decision.type).toBe("new-session");
		if (decision.type === "new-session") {
			expect(decision.preferred.video.videoId).toBe(videoId);
		}
	});

	test("song → video before threshold: same session keep (no second NP)", () => {
		const song = makeTrack({ videoId: songId, counterpartVideoId: videoId, isAudioExclusive: true, startedAt: 1000 });
		const video = makeTrack({ videoId, counterpartVideoId: songId, isAudioExclusive: false, startedAt: 1100 });
		const decision = decideLastFmSession({
			track: video,
			lastRelatedIds: new Set([songId, videoId]),
			pending: { track: song, relatedIds: new Set([songId, videoId]) },
			findById: () => undefined,
			cloneTrack,
		});
		expect(decision.type).toBe("same-session-keep");
	});

	test("video → song: upgrade NP to ATV once", () => {
		const song = makeTrack({ videoId: songId, counterpartVideoId: videoId, isAudioExclusive: true, startedAt: 1100 });
		const video = makeTrack({ videoId, counterpartVideoId: songId, isAudioExclusive: false, startedAt: 1000 });
		const decision = decideLastFmSession({
			track: song,
			lastRelatedIds: new Set([videoId, songId]),
			pending: { track: video, relatedIds: new Set([videoId, songId]) },
			findById: () => undefined,
			cloneTrack,
		});
		expect(decision.type).toBe("upgrade-atv");
		if (decision.type === "upgrade-atv") {
			expect(decision.preferred.video.videoId).toBe(songId);
			expect(decision.preferred.meta.isAudioExclusive).toBe(true);
		}
	});

	test("after scrobble settled, toggle video: no new session", () => {
		const video = makeTrack({ videoId, counterpartVideoId: songId, isAudioExclusive: false });
		const decision = decideLastFmSession({
			track: video,
			lastRelatedIds: new Set([songId, videoId]),
			pending: null,
			findById: () => undefined,
			cloneTrack,
		});
		expect(decision.type).toBe("same-session-settled");
	});

	test("different track: new session (not stuck to counterpart set)", () => {
		const other = makeTrack({ videoId: "OTHER333333", isAudioExclusive: true });
		const decision = decideLastFmSession({
			track: other,
			lastRelatedIds: new Set([songId, videoId]),
			pending: {
				track: makeTrack({ videoId: songId, counterpartVideoId: videoId, isAudioExclusive: true }),
				relatedIds: new Set([songId, videoId]),
			},
			findById: () => undefined,
			cloneTrack,
		});
		expect(decision.type).toBe("new-session");
		if (decision.type === "new-session") {
			expect(decision.preferred.video.videoId).toBe("OTHER333333");
		}
	});

	test("prefer cached ATV when playing video", () => {
		const song = makeTrack({ videoId: songId, counterpartVideoId: videoId, isAudioExclusive: true, startedAt: 50 });
		const video = makeTrack({ videoId, counterpartVideoId: songId, isAudioExclusive: false, startedAt: 2000 });
		const preferred = preferLastFmTrack(video, (id) => (id === songId ? song : undefined), cloneTrack);
		expect(preferred.video.videoId).toBe(songId);
		expect(preferred.meta.startedAt).toBe(2000);
		expect(preferred.meta.counterpartVideoId).toBe(videoId);
	});

	test("needsLastFm: counterpart-only switch after ATV pending → false", () => {
		const song = makeTrack({ videoId: songId, counterpartVideoId: videoId, isAudioExclusive: true });
		const video = makeTrack({ videoId, counterpartVideoId: songId, isAudioExclusive: false });
		expect(
			trackNeedsLastFmPush({
				track: video,
				lastRelatedIds: new Set([songId, videoId]),
				pending: { track: song },
				findById: () => undefined,
				cloneTrack,
			}),
		).toBe(false);
	});

	test("needsLastFm: late counterpart id merge → true", () => {
		const song = makeTrack({ videoId: songId, counterpartVideoId: videoId, isAudioExclusive: true });
		expect(
			trackNeedsLastFmPush({
				track: song,
				lastRelatedIds: new Set([songId]),
				pending: { track: song },
				findById: () => undefined,
				cloneTrack,
			}),
		).toBe(true);
	});

	test("refresh NP after long pause threshold", () => {
		expect(shouldRefreshLastFmNowPlaying(89_999)).toBe(false);
		expect(shouldRefreshLastFmNowPlaying(90_000)).toBe(true);
		expect(shouldRefreshLastFmNowPlaying(Number.NaN)).toBe(false);
	});

	test("listen key includes epoch when provided", () => {
		expect(lastFmListenKey("abc", 12.9)).toBe("abc:12");
		expect(lastFmListenKey("abc", 12.9, 3)).toBe("abc:12:3");
	});

	test("scrobble remaining ms from elapsed", () => {
		expect(lastFmScrobbleRemainingMs(200, 0)).toBe(100_000);
		expect(lastFmScrobbleRemainingMs(200, 40)).toBe(60_000);
		expect(lastFmScrobbleRemainingMs(200, 100)).toBe(0);
		expect(lastFmScrobbleRemainingMs(29, 0)).toBeNull();
		expect(lastFmScrobbleRemainingMs(600, 0)).toBe(240_000);
	});

	test("progress wrap near end to start is a loop", () => {
		expect(isProgressWrap(199, 0.4, 200)).toBe(true);
		expect(isProgressWrap(193, 0, 200)).toBe(true);
	});

	test("seek from 10s to 0 is not a wrap", () => {
		expect(isProgressWrap(10, 0, 200)).toBe(false);
		expect(isProgressWrap(50, 0, 200)).toBe(false);
	});
});

describe("lastFmArtist", () => {
	const track = (author: string, artists?: string[]) => ({ video: { author } as TrackData["video"], artists });

	test("sends the first artist only when the setting is on and the song has several", () => {
		expect(lastFmArtist(track("A, B & C", ["A", "B", "C"]), true)).toBe("A");
		expect(lastFmArtist(track("A & B", ["A", "B"]), false)).toBe("A & B");
		expect(lastFmArtist(track("Earth, Wind & Fire", ["Earth, Wind & Fire"]), true)).toBe("Earth, Wind & Fire");
	});

	test("falls back to the author when the byline is missing", () => {
		expect(lastFmArtist(track("A & B"), true)).toBe("A & B");
		expect(lastFmArtist(track("A & B", []), true)).toBe("A & B");
	});
});

describe("mergeLateLastFmMeta", () => {
	const atv = (extra: Partial<TrackData> = {}) => ({ ...makeTrack({ videoId: "atv", isAudioExclusive: true }), ...extra });

	test("copies late or changed artists and a late album into the pending track", () => {
		const pending = atv({ artists: ["Old"] });
		expect(mergeLateLastFmMeta(pending, atv({ artists: ["A", "B"], music: { album: "Album" } }), true)).toBe(true);
		expect(pending.artists).toEqual(["A", "B"]);
		expect(pending.music?.album).toBe("Album");
	});

	test("no change for the same data, another video, or empty artists", () => {
		const pending = atv({ artists: ["A", "B"], music: { album: "Album" } });
		expect(mergeLateLastFmMeta(pending, atv({ artists: ["A", "B"] }), true)).toBe(false);
		expect(mergeLateLastFmMeta(pending, { ...makeTrack({ videoId: "other", isAudioExclusive: true }), artists: ["X"] }, true)).toBe(false);
		expect(mergeLateLastFmMeta(pending, atv({ artists: [] }), true)).toBe(false);
		expect(pending.artists).toEqual(["A", "B"]);
	});

	test("late artists do not send Now Playing again when the option is off", () => {
		const pending = atv();
		expect(mergeLateLastFmMeta(pending, atv({ artists: ["A", "B"] }), false)).toBe(false);
		expect(pending.artists).toEqual(["A", "B"]);
	});
});
