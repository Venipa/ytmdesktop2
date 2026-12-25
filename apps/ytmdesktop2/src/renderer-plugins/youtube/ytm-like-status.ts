import { getPagePlayerApi } from "./world0/context";
import { readCounterpartVideoId } from "./ytm-counterpart";
import { resolveYtmStore, type YtmLikeStatusCode } from "./ytm-store";

export type YtmLikeStatus = {
	liked: boolean;
	disliked: boolean;
	settled: boolean;
};

export type YtmLikeStatePayload = {
	videoId: string;
	liked: boolean;
	disliked: boolean;
};

export function readActiveVideoId(): string | null {
	try {
		const data = getPagePlayerApi()?.getVideoData?.() as { video_id?: string } | undefined;
		if (typeof data?.video_id === "string" && data.video_id) return data.video_id;
	} catch {
		/* ignore */
	}
	return null;
}

function statusFromCode(code: string | undefined): YtmLikeStatus | null {
	const status = (code || "").toUpperCase();
	if (status === "LIKE" || status === "DISLIKE" || status === "INDIFFERENT") {
		return { liked: status === "LIKE", disliked: status === "DISLIKE", settled: true };
	}
	return null;
}

type LikeEndpoint = { likeEndpoint?: { status?: string; target?: { videoId?: string } } };
type LikeButton = { target: string | undefined; status: YtmLikeStatus; endpoints: LikeEndpoint[] };

function findLikeButton(root: unknown, isThisSong: (target: string | undefined) => boolean, depth = 0, seen = new WeakSet<object>()): LikeButton | null {
	if (!root || typeof root !== "object" || depth > 12 || seen.has(root)) return null;
	seen.add(root);
	const rec = root as Record<string, unknown>;
	const renderer = rec.likeButtonRenderer as
		| { likeStatus?: string; target?: { videoId?: string }; serviceEndpoints?: LikeEndpoint[] }
		| undefined;
	if (renderer && typeof renderer === "object") {
		const target = renderer.target?.videoId;
		const status = statusFromCode(renderer.likeStatus);
		if (status && isThisSong(target)) return { target, status, endpoints: renderer.serviceEndpoints ?? [] };
	}
	for (const value of Object.values(rec)) {
		const hit = findLikeButton(value, isThisSong, depth + 1, seen);
		if (hit) return hit;
	}
	return null;
}

/** Like data of the loaded page for this song. YouTube Music can keep it under the song's counterpart (music video / audio pair). */
function pageLikeButton(videoId: string): LikeButton | null {
	let counterpart: string | null | undefined;
	const isCounterpart = (target: string) => {
		counterpart ??= readCounterpartVideoId(videoId) ?? "";
		return target === counterpart;
	};
	return findLikeButton(
		resolveYtmStore()?.getState?.()?.playerPage?.playerPageWatchNextResponse,
		(target) => !target || target === videoId || isCounterpart(target),
	);
}

/** The request YouTube's own button sends to change the like. */
export function readLikeEndpoint(videoId: string | null, status: YtmLikeStatusCode): LikeEndpoint | undefined {
	if (!videoId) return undefined;
	const button = pageLikeButton(videoId);
	// Some accounts get no like data on the page (#283); YouTube accepts the bare request too.
	return (
		button?.endpoints.find((endpoint) => endpoint.likeEndpoint?.status === status) ?? {
			likeEndpoint: { status, target: { videoId: button?.target ?? videoId } },
		}
	);
}

export function readLikeStatus(videoId: string | null = readActiveVideoId()): YtmLikeStatus {
	const unknown = { liked: false, disliked: false, settled: false };
	if (!videoId) return unknown;
	const videos = resolveYtmStore()?.getState?.()?.likeStatus?.videos;
	const button = pageLikeButton(videoId);
	// `videos` holds clicks made since the page data was loaded.
	return statusFromCode(videos?.[button?.target ?? videoId]) ?? button?.status ?? unknown;
}
