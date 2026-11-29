import { createLogger } from "@shared/utils/console";

const log = createLogger("api-security");

export const DEFAULT_API_HOST = "127.0.0.1";

const WILDCARD_HOSTS = new Set(["", "0.0.0.0", "::", "*"]);

const LOOPBACK_HOSTS = new Set(["127.0.0.1", "::1", "localhost"]);

/**
 * Resolve the listen address for the local API server.
 *
 * Defaults to the loopback address: the documented consumers (Stream Deck, OBS embed, local scripts)
 * all run on the same machine, and a wildcard bind exposes the (often unauthenticated) API to the LAN.
 * See github.com/Venipa/ytmdesktop2/issues/265.
 */
export function resolveApiHost(raw: unknown): string {
	if (typeof raw !== "string") return DEFAULT_API_HOST;
	const host = raw.trim().toLowerCase();
	if (!host) return DEFAULT_API_HOST;
	if (WILDCARD_HOSTS.has(host)) {
		log.warn(`api.host="${raw}" binds every interface; the API is reachable from the network`);
		return host === "" ? DEFAULT_API_HOST : host;
	}
	return host;
}

export function isWildcardHost(host: string): boolean {
	return WILDCARD_HOSTS.has(host.trim().toLowerCase());
}

export function isLoopbackHost(host: string): boolean {
	return LOOPBACK_HOSTS.has(host.trim().toLowerCase());
}
