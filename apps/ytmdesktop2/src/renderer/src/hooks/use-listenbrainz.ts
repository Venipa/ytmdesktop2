import { useSettingsState } from "@/hooks/use-settings";
import { trpc } from "@/lib/trpc";

/** ListenBrainz account and whether the last listen got through. */
export function useListenBrainz() {
	const utils = trpc.useUtils();
	const [enabled] = useSettingsState<boolean>("listenbrainz.enabled", false);
	const { data: status } = trpc.listenbrainz.status.useQuery();
	trpc.listenbrainz.onStatus.useSubscription(undefined, { onData: (next) => utils.listenbrainz.status.setData(undefined, next) });
	return { enabled, status };
}
