import { BaseProvider, type OnInit } from "@main/core/baseProvider";
import { LISTENBRAINZ_KEYTAR_TOKEN } from "@main/lib/keytar";
import { listenPayload, submitListen, validateToken } from "@main/lib/listenbrainz";
import type { Scrobbler } from "@main/lib/scrobbler";
import secureStore from "@main/lib/secureStore";
import { lastFmListenKey } from "@shared/track/lastfmTrackSession";
import type { TrackData } from "@shared/track/trackData";
import type { App } from "electron";

export type ListenBrainzConnectResult = "connected" | "invalid" | "unreachable";

export default class ListenBrainzProvider extends BaseProvider implements OnInit, Scrobbler {
	private token: string | null = null;
	private lastListenKey: string | null = null;
	/** ListenBrainz refused the stored token. */
	private rejected = false;
	/** Keeps "playing now" and listens in order. */
	private writeChain: Promise<unknown> = Promise.resolve();

	constructor(private app: App) {
		super("listenbrainz");
	}

	async OnInit() {
		this.token = await secureStore.get<string>(LISTENBRAINZ_KEYTAR_TOKEN);
	}

	getState() {
		return { connected: !!this.token && !!this.getProvider("settings").get("listenbrainz.enabled", false), processing: false };
	}

	getStatus() {
		return {
			hasToken: !!this.token,
			name: this.getProvider("settings").get<string | null>("listenbrainz.name", null),
			rejected: this.rejected,
		};
	}

	async connect(token: string): Promise<ListenBrainzConnectResult> {
		let name: string | null;
		try {
			name = await validateToken(token);
		} catch (err) {
			this.logger.error(err);
			return (err as { status?: number }).status === 401 ? "invalid" : "unreachable";
		}
		if (!name) return "invalid";
		await secureStore.set(LISTENBRAINZ_KEYTAR_TOKEN, token);
		this.token = token;
		this.rejected = false;
		this.save(true, name);
		return "connected";
	}

	async disconnect() {
		this.token = null;
		this.rejected = false;
		await secureStore.delete(LISTENBRAINZ_KEYTAR_TOKEN);
		this.save(false, null);
	}

	private save(enabled: boolean, name: string | null) {
		const settings = this.getProvider("settings");
		settings.set("listenbrainz.enabled", enabled);
		settings.set("listenbrainz.name", name);
		settings.saveToDrive();
	}

	private async send(track: TrackData, type: "playing_now" | "single"): Promise<boolean> {
		const token = this.token;
		if (!token || !this.getState().connected) return false;
		const listen = listenPayload(track, type, this.app.getVersion());
		// shortcut: a listen that fails to send (offline) is lost, add a queue on disk if users miss listens
		const run = this.writeChain.then(() => submitListen(token, listen));
		this.writeChain = run.catch(() => undefined);
		try {
			await run;
			this.rejected = false;
			return true;
		} catch (err) {
			if ((err as { status?: number }).status === 401 && token === this.token) this.rejected = true;
			this.logger.error(err);
			return false;
		}
	}

	async handleTrackStart(track: TrackData) {
		await this.send(track, "playing_now");
	}

	async handleTrackChange(track: TrackData, opts?: { epoch?: number }): Promise<boolean> {
		const key = lastFmListenKey(track.video.videoId, Number(track.meta.startedAt) || 0, opts?.epoch);
		if (this.lastListenKey === key) return false;
		this.lastListenKey = key;
		return await this.send(track, "single");
	}
}
