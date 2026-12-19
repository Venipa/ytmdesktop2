import { rendererVideoId } from "@shared/ytm/byline";

function counterpartFromWrapper(wrapper: unknown, activeVideoId: string): string | null {
	if (!wrapper || typeof wrapper !== "object") return null;
	const wrapped = (wrapper as { playlistPanelVideoWrapperRenderer?: unknown }).playlistPanelVideoWrapperRenderer ?? wrapper;
	if (!wrapped || typeof wrapped !== "object") return null;
	const w = wrapped as {
		primaryRenderer?: { playlistPanelVideoRenderer?: unknown };
		counterpart?: Array<{ counterpartRenderer?: { playlistPanelVideoRenderer?: unknown } }>;
	};
	const primary = w.primaryRenderer?.playlistPanelVideoRenderer;
	const counterpart = w.counterpart?.[0]?.counterpartRenderer?.playlistPanelVideoRenderer;
	const primaryId = rendererVideoId(primary);
	const counterpartId = rendererVideoId(counterpart);
	if (!primaryId || !counterpartId) return null;
	if (primaryId === activeVideoId) return counterpartId;
	if (counterpartId === activeVideoId) return primaryId;
	return null;
}

/** The other half of a song / music video pair, when YouTube Music has one. */
export function readCounterpartVideoId(activeVideoId: string): string | null {
	try {
		const bar = document.querySelector("ytmusic-app-layout>ytmusic-player-bar") as {
			currentItem?: Record<string, unknown>;
		} | null;
		const currentItem = bar?.currentItem;
		if (currentItem) {
			const fromWrapper = counterpartFromWrapper(currentItem, activeVideoId);
			if (fromWrapper) return fromWrapper;
			const nested = currentItem.playlistPanelVideoWrapperRenderer;
			if (nested) {
				const fromNested = counterpartFromWrapper(nested, activeVideoId);
				if (fromNested) return fromNested;
			}
			const flatCounterpart =
				(currentItem.counterpart as Array<{ counterpartRenderer?: { playlistPanelVideoRenderer?: unknown } }> | undefined)?.[0]
					?.counterpartRenderer?.playlistPanelVideoRenderer ??
				(currentItem.counterpart as unknown[] | undefined)?.[0];
			const flatId = rendererVideoId(flatCounterpart);
			if (flatId && flatId !== activeVideoId) return flatId;
		}
		const nodes = document.querySelectorAll(
			"ytmusic-player-queue-item, ytmusic-playlist-panel-video-wrapper-renderer, ytmusic-player-queue ytmusic-player-queue-item",
		);
		for (const node of Array.from(nodes)) {
			const el = node as { data?: unknown; __data?: { data?: unknown } };
			const data = el.data ?? el.__data?.data;
			if (!data) continue;
			const found = counterpartFromWrapper(data, activeVideoId);
			if (found) return found;
		}
	} catch {
		/* ignore */
	}
	return null;
}
