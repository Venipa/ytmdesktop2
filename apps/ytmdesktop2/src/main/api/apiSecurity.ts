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

/** Hosts that are always considered same-machine, regardless of the configured bind address. */
function selfHostCandidates(bindHost: string, port: number): Set<string> {
	const candidates = new Set<string>([`${bindHost}:${port}`]);
	for (const loopback of LOOPBACK_HOSTS) {
		candidates.add(`${loopback}:${port}`);
	}
	// Bracket IPv6 literal hosts the way URLs do.
	if (bindHost.includes(":") && !bindHost.startsWith("[")) {
		candidates.add(`[${bindHost}]:${port}`);
	}
	return candidates;
}

/**
 * Whether an HTTP `Origin` (or WS handshake origin) belongs to the machine running the API.
 *
 * Browsers always attach `Origin` on cross-origin requests (including "simple requests" without preflight),
 * while local non-browser clients (Stream Deck, curl, scripts) never send one. Absent origin => allowed.
 */
export function isAllowedOrigin(origin: string | undefined | null, bindHost: string, port: number): boolean {
	if (!origin) return true;
	let parsed: URL;
	try {
		parsed = new URL(origin);
	} catch {
		return false;
	}
	const candidates = selfHostCandidates(bindHost, port);
	const originHostPort = parsed.port ? `${parsed.hostname.toLowerCase()}:${parsed.port}` : `${parsed.hostname.toLowerCase()}:80`;
	if (candidates.has(originHostPort)) return true;
	// Default-scheme ports: http implicit 80 / https implicit 443 are not reflected in URL.port.
	if ((parsed.protocol === "http:" && parsed.port === "") && candidates.has(`${parsed.hostname.toLowerCase()}:80`)) return true;
	if ((parsed.protocol === "https:" && parsed.port === "") && candidates.has(`${parsed.hostname.toLowerCase()}:443`)) return true;
	return false;
}

/**
 * Whether a request `Host` header targets this server. Only enforced when the bind address is specific
 * (not a wildcard), since a wildcard bind cannot know which address the client used.
 */
export function isAllowedHost(host: string | undefined | null, bindHost: string, port: number): boolean {
	if (!host) return true;
	if (isWildcardHost(bindHost)) return true;
	return selfHostCandidates(bindHost, port).has(host.trim().toLowerCase());
}

/**
 * Mutation endpoints must declare `application/json` (when they declare anything): JSON posted as
 * `text/plain` is a CORS "simple request" that skips preflight, enabling blind cross-origin control.
 * See github.com/Venipa/ytmdesktop2/issues/264.
 */
export function isAllowedMutationContentType(contentType: string | undefined | null): boolean {
	if (!contentType) return true; // no body expected
	return contentType.trim().toLowerCase().startsWith("application/json");
}
