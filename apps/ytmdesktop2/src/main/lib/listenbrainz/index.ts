import type { TrackData } from "@shared/track/trackData";
import { net } from "electron";

const API_ROOT = "https://api.listenbrainz.org/1";
const TIMEOUT_MS = 15_000;

/** https://listenbrainz.readthedocs.io/en/latest/users/json.html */
export function listenPayload(track: TrackData, type: "playing_now" | "single", version: string) {
	const durationMs = Math.round(Number(track.meta.duration) * 1000);
	return {
		listen_type: type,
		payload: [
			{
				// ListenBrainz rejects a "playing_now" that has a time
				...(type === "single" && { listened_at: Math.floor(Number(track.meta.startedAt)) }),
				track_metadata: {
					artist_name: track.video.author,
					track_name: track.video.title,
					...(track.music?.album && { release_name: track.music.album }),
					additional_info: {
						media_player: "YouTube Music for Desktop",
						submission_client: "YouTube Music for Desktop",
						submission_client_version: version,
						music_service: "music.youtube.com",
						origin_url: `https://music.youtube.com/watch?v=${track.video.videoId}`,
						...(durationMs > 0 && { duration_ms: durationMs }),
					},
				},
			},
		],
	};
}

/** `net.fetch` follows the system proxy, Node's `fetch` does not. */
async function request<T>(path: string, token: string, body?: unknown): Promise<T> {
	const response = await net.fetch(API_ROOT + path, {
		method: body ? "POST" : "GET",
		headers: { Authorization: `Token ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
		body: body ? JSON.stringify(body) : undefined,
		signal: AbortSignal.timeout(TIMEOUT_MS),
	});
	if (!response.ok) {
		const { error = "" } = (await response.json().catch(() => ({}))) as { error?: string };
		throw Object.assign(new Error(`ListenBrainz HTTP ${response.status} ${error}`), { status: response.status, reason: error });
	}
	return (await response.json()) as T;
}

/** @returns the user name, or null when ListenBrainz does not know the token. */
export async function validateToken(token: string): Promise<string | null> {
	const result = await request<{ valid: boolean; user_name?: string }>("/validate-token", token);
	return result.valid ? (result.user_name ?? null) : null;
}

export function submitListen(token: string, listen: ReturnType<typeof listenPayload>) {
	return request<{ status: string }>("/submit-listens", token, listen);
}
