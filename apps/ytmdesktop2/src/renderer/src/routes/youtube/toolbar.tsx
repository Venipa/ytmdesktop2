import { cn } from "@renderer/lib/utils";
import { toAppThumbUrl } from "@shared/media/appThumbUrl";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeftIcon, ArrowRightIcon, MaximizeIcon, Minimize2, XIcon } from "lucide-react";
import { useMemo, useState } from "react";
import { ToolbarOptions } from "@/components/toolbar-options";
import { Spinner } from "@/components/ui/spinner";
import { useNavigation } from "@/hooks/use-navigation";
import { useMainWindowState, useSettingsState } from "@/hooks/use-settings";
import { useTrack } from "@/hooks/use-track";
import { useUpdater } from "@/hooks/use-updater";
import { useWindowControls } from "@/hooks/use-window-controls";
import { trpc } from "@/lib/trpc";

export const Route = createFileRoute("/youtube/toolbar")({
	component: YoutubeToolbarPage,
});

function YoutubeToolbarPage() {
	const appVersion = useMemo(() => window.api.version, []);
	const isDarwin = useMemo(() => window.app.platform === "darwin", []);
	const [state] = useMainWindowState();
	const track = useTrack();
	const { updateInfo, downloaded, progress, isPending: updatePending, status, runUpdate } = useUpdater();
	const { minimize, maximize, quit } = useWindowControls();
	const { goback, goforward } = useNavigation();

	const [barColor, setBarColor] = useState("");
	trpc.themes.onTitleBarColor.useSubscription(undefined, { onData: setBarColor });
	const [coverEnabled] = useSettingsState("themes.titleBarCover", false);
	const cover = coverEnabled ? toAppThumbUrl(track?.meta?.thumbnail) : null;

	const title = useMemo(() => track?.video?.title ?? null, [track]);
	const navigation = state?.navigation || null;

	return (
		<div className="h-full overflow-hidden">
			<div
				className={cn(
					"relative isolate flex h-10 items-stretch justify-between gap-2 overflow-hidden border-b border-white/10 bg-black px-2 transition-colors duration-300 select-none",
					isDarwin && "pl-20",
				)}
				style={{ backgroundColor: barColor || undefined }}
			>
				{cover ? (
					<div aria-hidden className="absolute -inset-6 -z-10 bg-cover bg-center opacity-55 blur-lg" style={{ backgroundImage: `url("${cover}")` }} />
				) : null}
				<div className="flex items-center gap-1">
					<button type="button" aria-label="Back" title="Back" className="control-button" disabled={!navigation?.canGoBack} onClick={() => void goback()}>
						<ArrowLeftIcon />
					</button>
					<button type="button" aria-label="Forward" title="Forward" className="control-button" disabled={!navigation?.canGoForward} onClick={() => void goforward()}>
						<ArrowRightIcon />
					</button>
				</div>
				<div className="drag flex flex-1 items-center gap-2">
					{!isDarwin && (
						<div className="flex items-center gap-1">
							<div className="-mt-px flex-none text-xs">YouTube Music for Desktop</div>
							{appVersion !== undefined && <div className="text-xs text-white opacity-30">v{appVersion}</div>}
						</div>
					)}
					{title && (
						<div
							className={cn("flex h-7 items-center truncate rounded px-3 text-xs", cover ? "bg-black/40" : "bg-white/12")}						>
							<span className="truncate text-ellipsis">{title}</span>
						</div>
					)}
				</div>
				<div className="flex items-center gap-2">
					{isDarwin && appVersion && (
						<>
							<div className="text-xs text-white opacity-30">v{appVersion}</div>
							<div className="h-6 w-px bg-gray-600" />
						</>
					)}
					{updateInfo && (
						<button
							type="button"
							className={`flex h-7 cursor-pointer items-center gap-2 truncate rounded px-3 text-xs transition duration-100 ease-out ${
								status === "available" ? "bg-green-500 text-white" : status === "ready" || downloaded ? "text-green-500" : ""
							}`}
							disabled={updatePending}
							onClick={() => void runUpdate()}
						>
							{status === "downloading" && progress?.percent ? (
								<>
									<Spinner size="sm" />
									<span>
										Downloading Update v{updateInfo.version}... {progress.percent.toFixed(0).padStart(5)}%
									</span>
								</>
							) : status === "installing" ? (
								<>
									<Spinner size="sm" />
									<span>Installing Update v{updateInfo.version}…</span>
								</>
							) : (
								<span className="truncate text-ellipsis">New Update v{updateInfo.version}</span>
							)}
						</button>
					)}
					<ToolbarOptions />
					{!isDarwin && (
						<>
							<div className="h-6 w-px bg-gray-600" />
							<div className="flex items-center gap-1">
								<button type="button" className="control-button" onClick={() => void minimize()}>
									<Minimize2 />
								</button>
								<button type="button" className="control-button" onClick={() => void maximize()}>
									<MaximizeIcon />
								</button>
								<button type="button" className="control-button control-button-danger" onClick={() => void quit()}>
									<XIcon />
								</button>
							</div>
						</>
					)}
				</div>
			</div>
		</div>
	);
}
