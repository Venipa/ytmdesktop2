import { afterEach, describe, expect, it, vi } from "vitest";
import type { PlayerApi } from "ytm-client-api";
import { isRepeatOn, queryPlayerBar, trackControls } from "./api-controls.cmds";
import { readPlayingItem } from "./ytm-store";

const player = { getLoopVideo: () => false, getPlayerState: () => 1, getCurrentTime: () => 0, setLoop: vi.fn() } as unknown as PlayerApi;
const MODES = ["NONE", "ALL", "ONE"];

/** YouTube Music with the new bar: no `ytmusic-player-bar`, only the queue and the buttons. */
function newBar() {
	const videos: Record<string, string> = {};
	const serviceEndpoints = ["LIKE", "DISLIKE", "INDIFFERENT"].map((status) => ({ likeEndpoint: { status } }));
	const likeButtonRenderer = { likeStatus: "INDIFFERENT", target: { videoId: "b" }, serviceEndpoints };
	const queue = { repeatMode: "NONE", shuffleEnabled: false, selectedItemIndex: 1, items: [{ id: "a" }, { id: "b" }], automixItems: [] };
	const store = { getState: () => ({ queue, likeStatus: { videos }, playerPage: { playerPageWatchNextResponse: { likeButtonRenderer } } }), dispatch: vi.fn() };
	const elements: Record<string, unknown> = {
		"#queue": { queue: { store: { store }, shuffle: () => (queue.shuffleEnabled = !queue.shuffleEnabled) } },
		'ytmusic-app-layout>[slot="player-bar"]': {
			dispatchEvent: (event: CustomEvent) => (videos.b = event.detail.args[1].likeEndpoint.status),
		},
		"ytmusic-miniplayer .ytmusicPlayerControlsRepeatButton button": {
			click: () => (queue.repeatMode = MODES[(MODES.indexOf(queue.repeatMode) + 1) % 3]),
		},
	};
	vi.stubGlobal("window", {});
	vi.stubGlobal("document", { querySelector: (selector: string) => elements[selector] ?? null });
	return queue;
}

afterEach(() => vi.unstubAllGlobals());

describe("new player bar", () => {
	it("presses the real repeat button and reports its state", () => {
		const queue = newBar();
		expect(trackControls.repeat(player)).toMatchObject({ loop: true });
		expect(queue.repeatMode).toBe("ALL");
		expect(trackControls.repeat(player, false)).toMatchObject({ loop: false });
		expect(queue.repeatMode).toBe("NONE");
		expect(isRepeatOn(queryPlayerBar(), player)).toBe(false);
		expect(player.setLoop).not.toHaveBeenCalled();
	});

	it("shuffles through the queue", () => {
		newBar();
		expect(trackControls.shuffle(player)).toMatchObject({ shuffle: true });
		expect(trackControls.shuffle(player)).toMatchObject({ shuffle: false });
	});

	it("likes through YouTube's own request, because the bar can lack the button", async () => {
		newBar();
		vi.stubGlobal("window", { __YTMD_HOOK__: { ytmPlayerBar: { playerApi: { ...player, isReady: () => true, getVideoData: () => ({ video_id: "b" }) } } } });
		expect(await trackControls.like(true)).toBe(true);
		expect(await trackControls.like(false)).toBe(false);
		expect(await trackControls.dislike(true)).toBe(true);
	});

	it("says why when YouTube gives no way to like the song", async () => {
		newBar();
		vi.stubGlobal("window", { __YTMD_HOOK__: { ytmPlayerBar: { playerApi: { ...player, isReady: () => true, getVideoData: () => ({ video_id: "x" }) } } } });
		await expect(trackControls.like(true)).rejects.toThrow("no like button or like data (song x, store found)");
	});

	it("takes the playing song from the queue", () => {
		newBar();
		expect(readPlayingItem()).toEqual({ id: "b" });
	});
});
