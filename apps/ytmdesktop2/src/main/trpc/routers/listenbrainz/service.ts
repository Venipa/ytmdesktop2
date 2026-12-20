import { type AfterInit, BaseProvider, type OnInit } from "@main/core/baseProvider";
import { LISTENBRAINZ_KEYTAR_TOKEN } from "@main/lib/keytar";
import { listenPayload, submitListen, validateToken } from "@main/lib/listenbrainz";
import type { Scrobbler } from "@main/lib/scrobbler";
import secureStore from "@main/lib/secureStore";
import IPC_EVENT_NAMES from "@shared/constants/eventNames";
import { lastFmListenKey } from "@shared/track/lastfmTrackSession";
import type { TrackData } from "@shared/track/trackData";
import type { App } from "electron";

export type ListenBrainzConnectResult = "connected" | "invalid" | "unreachable";

export default class ListenBrainzProvider extends BaseProvider implements OnInit, AfterInit, Scrobbler {
	private token: string | null = null;
	private lastListenKey: string | null = null;
	/** Why the last send did not work, in words for the settings. */
	private problem: string | null = null;
	/** Keeps "playing now" and listens in order. */
	private writeChain: Promise<unknown> = Promise.resolve();

	constructor(private app: App) {
		super("listenbrainz");
	}

	async OnInit() {
		this.token = await secureStore.get<string>(LISTENBRAINZ_KEYTAR_TOKEN);
	}

	/** The title bar can ask before the token is loaded. */
	AfterInit() {
		this.sendStatus();
	}

	getState() {
		return { connected: !!this.token && !!this.getProvider("settings").get("listenbrainz.enabled", false), processing: false };
	}

	getStatus() {
		return {
			hasToken: !!this.token,
			name: this.getProvider("settings").get<string | null>("listenbrainz.name", null),
			problem: this.problem,
		};
	}

	private sendStatus() {
		this.windowContext.sendToAllViews(IPC_EVENT_NAMES.LISTENBRAINZ_STATUS, this.getStatus());
	}

	private setProblem(problem: string | null) {
		if (this.problem === problem) return;
		this.problem = problem;
		this.sendStatus();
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
		this.problem = null;
		this.save(true, name);
		return "connected";
	}

	async disconnect() {
		this.token = null;
		this.problem = null;
		await secureStore.delete(LISTENBRAINZ_KEYTAR_TOKEN);
		this.save(false, null);
	}

	private save(enabled: boolean, name: string | null) {
		const settings = this.getProvider("settings");
		settings.set("listenbrainz.enabled", enabled);
		settings.set("listenbrainz.name", name);
		settings.saveToDrive();
		this.sendStatus();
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
			if (token === this.token) this.setProblem(null);
			return true;
		} catch (err) {
			// ListenBrainz says why, e.g. that the account has no verified email address.
			if (token === this.token) this.setProblem((err as { reason?: string }).reason || "The last listen was not sent.");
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
