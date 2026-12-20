import { ListCheckIcon } from "lucide-react";
import LastFMIcon from "@/assets/icons/lastfm.svg?react";
import ListenBrainzIcon from "@/assets/icons/listenbrainz.svg?react";
import { ToolbarStatusBadge } from "@/components/toolbar-status-badge";
import { useLastFm } from "@/hooks/use-lastfm";
import { useListenBrainz } from "@/hooks/use-listenbrainz";
import { trpc } from "@/lib/trpc";

/** Title bar: one button per scrobbling service that is on, or a grey one when none is. A click opens the settings. */
export function ScrobbleButtons() {
	const { lastFM, enabled: lastFmEnabled, failing: lastFmFailing } = useLastFm();
	const { enabled: listenBrainzEnabled, status: listenBrainz } = useListenBrainz();
	const { mutate } = trpc.app.openSettings.useMutation();
	const openSettings = () => mutate("/lastfm");

	const services = [
		{ label: "Last.fm", Icon: LastFMIcon, active: lastFmEnabled, name: lastFM.name, failing: lastFmFailing, loading: lastFM.processing },
		{
			label: "ListenBrainz",
			Icon: ListenBrainzIcon,
			active: listenBrainzEnabled && !!listenBrainz?.hasToken,
			name: listenBrainz?.name,
			failing: !!listenBrainz?.problem,
			loading: false,
		},
	].filter((service) => service.active);

	if (!services.length) {
		return (
			<button type="button" aria-label="Scrobbling is off" title="Scrobbling is off" className="control-button" onClick={openSettings}>
				<ListCheckIcon className="opacity-50" />
			</button>
		);
	}
	return services.map(({ label, Icon, name, failing, loading }) => {
		const title = `${label}: ${loading ? "connecting" : failing ? "not sending" : (name ?? "connected")}`;
		return (
			<button key={label} type="button" aria-label={title} title={title} className="control-button relative" onClick={openSettings}>
				<Icon className={failing ? "text-red-500" : undefined} />
				{failing ? null : <ToolbarStatusBadge loading={loading} />}
			</button>
		);
	});
}
