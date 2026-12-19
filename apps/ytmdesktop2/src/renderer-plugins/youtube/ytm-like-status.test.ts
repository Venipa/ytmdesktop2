import { afterEach, describe, expect, it, vi } from "vitest";
import { readLikeStatus } from "./ytm-like-status";
import { readQueueItems, type YtmStoreLike } from "./ytm-store";

const VIDEO = "dQw4w9WgXcQ";
const SONG = "lYBUbBu4W08";
const row = (videoId: string) => ({ playlistPanelVideoRenderer: { videoId } });

function page(buttonTarget: string, likeStatus: string, videos: Record<string, string> = {}) {
	const currentItem = { playlistPanelVideoWrapperRenderer: { primaryRenderer: row(VIDEO), counterpart: [{ counterpartRenderer: row(SONG) }] } };
	const state = {
		likeStatus: { videos },
		playerPage: { playerPageWatchNextResponse: { actions: [{ likeButtonRenderer: { likeStatus, target: { videoId: buttonTarget } } }] } },
	};
	const ytmStore = { getState: () => state, dispatch: () => undefined };
	vi.stubGlobal("window", { __YTMD_HOOK__: { ytmStore } });
	vi.stubGlobal("document", { querySelector: () => ({ currentItem }), querySelectorAll: () => [] });
}

afterEach(() => vi.unstubAllGlobals());

describe("readLikeStatus", () => {
	it("reads the like kept under the counterpart of the playing video", () => {
		page(SONG, "LIKE");
		expect(readLikeStatus(VIDEO)).toEqual({ liked: true, disliked: false, settled: true });
	});

	it("prefers a click made after the page data was loaded", () => {
		page(SONG, "LIKE", { [SONG]: "INDIFFERENT", [VIDEO]: "DISLIKE" });
		expect(readLikeStatus(VIDEO)).toEqual({ liked: false, disliked: false, settled: true });
	});

	it("ignores the button of the previous song", () => {
		page("VAKddGJOfBo", "LIKE");
		expect(readLikeStatus(VIDEO).settled).toBe(false);
	});
});

describe("readQueueItems", () => {
	const store = (autoplay: boolean) => ({ getState: () => ({ queue: { items: [1], automixItems: [2, 3], autoplay } }) }) as unknown as YtmStoreLike;

	it("adds the autoplay songs only while autoplay is on", () => {
		expect(readQueueItems(store(true))).toEqual([1, 2, 3]);
		expect(readQueueItems(store(false))).toEqual([1]);
	});
});
