import type { AppRouter } from "@main/trpc/router";
import type { inferRouterOutputs } from "@trpc/server";
import { useCallback, useRef, useState } from "react";
import { useSettingsState } from "@/hooks/use-settings";
import { trpc } from "@/lib/trpc";

type LastFmStatus = NonNullable<inferRouterOutputs<AppRouter>["lastfm"]["status"]>;

const EMPTY_STATUS: LastFmStatus = { connected: false, name: null, error: false, processing: false };

/**
 * Last.fm connection state + enable toggle.
 * Switch is driven by `lastfm.enabled` (optimistic) — same pattern as Discord.
 */
export function useLastFm() {
	const utils = trpc.useUtils();
	const [lastFMLoading, setLastFMLoading] = useState(false);
	const [enabled, setEnabled] = useSettingsState<boolean>("lastfm.enabled", false);
	const enabledRef = useRef(enabled);
	enabledRef.current = enabled;

	const { data, isSuccess } = trpc.lastfm.status.useQuery();
	const status: LastFmStatus = isSuccess ? (data as LastFmStatus) : EMPTY_STATUS;
	const lastFM: LastFmStatus = {
		...status,
		// Gate connected by enabled so disable flips UI immediately even if IPC lags
		connected: enabled && !!status.connected,
		// Keep raw processing — browser auth can run while enabled setting catches up
		processing: !!status.processing,
	};

	trpc.lastfm.onStatus.useSubscription(undefined, {
		onData: (next) => {
			if (!next.processing) setLastFMLoading(false);
			if (!enabledRef.current) {
				utils.lastfm.status.setData(undefined, { ...next, connected: false });
				return;
			}
			utils.lastfm.status.setData(undefined, next);
		},
	});

	const { mutateAsync: reauth, isPending: reauthPending } = trpc.lastfm.reauth.useMutation();

	const reauthLastFM = useCallback(() => {
		setLastFMLoading(true);
		void reauth();
	}, [reauth]);

	const toggleLastFM = useCallback(
		(next: boolean) => {
			setEnabled(next);
			return Promise.resolve();
		},
		[setEnabled],
	);

	const isBusy = lastFMLoading || reauthPending || !!status.processing;

	return {
		lastFM,
		/** Switched on, but listens do not get through. */
		failing: enabled && isSuccess && !status.processing && (status.error || !status.connected),
		reauthLastFM,
		toggleLastFM,
		enabled,
		setEnabled,
		isBusy,
	};
}
