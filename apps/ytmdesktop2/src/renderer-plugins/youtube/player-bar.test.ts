import { afterEach, describe, expect, it, vi } from "vitest";
import type { PlayerApi } from "ytm-client-api";
import { isRepeatOn, queryPlayerBar, trackControls } from "./api-controls.cmds";
import { readPlayingItem } from "./ytm-store";

const player = { getLoopVideo: () => false, getPlayerState: () => 1, getCurrentTime: () => 0, setLoop: vi.fn() } as unknown as PlayerApi;
const MODES = ["NONE", "ALL", "ONE"];

/** YouTube Music with the new bar: no `ytmusic-player-bar`, only the queue and the buttons. */
function newBar() {
	const queue = { repeatMode: "NONE", shuffleEnabled: false, selectedItemIndex: 1, items: [{ id: "a" }, { id: "b" }], automixItems: [] };
	const store = { getState: () => ({ queue }), dispatch: vi.fn() };
	const elements: Record<string, unknown> = {
		"#queue": { queue: { store: { store }, shuffle: () => (queue.shuffleEnabled = !queue.shuffleEnabled) } },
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

	it("takes the playing song from the queue", () => {
		newBar();
		expect(readPlayingItem()).toEqual({ id: "b" });
	});
});
