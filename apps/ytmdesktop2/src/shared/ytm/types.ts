/** Stable cmd targets for youtube renderer plugins. */
export type YtmCmdTarget = "api" | "lyrics" | "volume-ratio";

/** Plugin -> main emit events (api.emit / ytmd.emit). */
export type YtmEmitEvent =
	| "track:info-req"
	| "track:like-state"
	| "track:play-state"
	| "track:play-state-progress"
	| "track:title-change"
	| "app.loadEnd"
	| "nav:queue-change"
	| "scripts:ready"
	| (string & {});

/** Main -> plugin push channels. */
export type YtmPushEvent =
	| "settingsProvider.change"
	| "trackId:change"
	| "css.thumbnail"
	| "css.thumbnail-accent"
	| (string & {});

export const YTM_READY_CHANNEL = "ytmd:cmd:is_ready";

export interface YtmPageBridge {
	emit(event: YtmEmitEvent, ...args: unknown[]): void;
	on(event: YtmPushEvent, handler: (...args: unknown[]) => void): () => void;
	settings: {
		/** Only `player.*`, `volumeRatio.*` and `app.cpuTamer`. */
		get(key: string): Promise<unknown>;
	};
}
