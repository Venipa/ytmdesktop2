import type { TrackData } from "@shared/track/trackData";
import { expect, it } from "vitest";
import { listenPayload } from "./index";

const track = {
	video: { videoId: "abc", title: "Song", author: "A & B" },
	meta: { startedAt: 1700000000.9, duration: 200.4 },
	music: { album: "Album" },
} as unknown as TrackData;

it("sends a time only for finished listens", () => {
	const [listen] = listenPayload(track, "single", "1.0.0").payload;
	expect(listen).toMatchObject({
		listened_at: 1700000000,
		track_metadata: { artist_name: "A & B", track_name: "Song", release_name: "Album", additional_info: { duration_ms: 200400 } },
	});
	expect(listenPayload(track, "playing_now", "1.0.0").payload[0]).not.toHaveProperty("listened_at");
});
