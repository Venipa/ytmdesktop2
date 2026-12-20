import type { TrackData } from "@shared/track/trackData";

export type Scrobbler = {
	getState: () => { connected: boolean; processing: boolean };
	handleTrackStart: (track: TrackData, opts?: { force?: boolean; epoch?: number }) => Promise<void>;
	/** @returns false when skipped (duplicate) or not connected */
	handleTrackChange: (track: TrackData, opts?: { epoch?: number }) => Promise<boolean>;
};

/** One scrobbler that forwards to every connected service. A service that is switched off gets nothing. */
export function combineScrobblers(services: () => Array<Scrobbler | undefined>): Scrobbler {
	const active = () =>
		services().filter((service): service is Scrobbler => {
			const state = service?.getState();
			return !!state?.connected && !state.processing;
		});
	return {
		getState: () => ({ connected: active().length > 0, processing: false }),
		handleTrackStart: async (track, opts) => {
			await Promise.all(active().map((service) => service.handleTrackStart(track, opts)));
		},
		handleTrackChange: async (track, opts) =>
			(await Promise.all(active().map((service) => service.handleTrackChange(track, opts)))).some(Boolean),
	};
}
