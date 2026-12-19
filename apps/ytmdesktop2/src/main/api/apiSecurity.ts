import type { Socket } from "node:net";

/** Host names a website cannot point at this PC: an IP address, a plain computer name, or `*.local`. */
const LOCAL_HOSTNAME = /^(\[.+\]|\d+(\.\d+){3}|[^.]+(\.local)?)$/;

/**
 * False when a website in a browser could have sent the request, so the API asks for a token.
 * Browsers add `Origin` to cross-origin requests and WebSockets; Stream Deck, curl and scripts don't.
 * The host check stops a website that points its own domain at this PC (DNS rebinding): its Origin and Host match.
 */
export function isLocalRequest(host: string | undefined, origin: string | undefined): boolean {
	let url: URL;
	try {
		url = new URL(`http://${host}`);
	} catch {
		return false;
	}
	return LOCAL_HOSTNAME.test(url.hostname) && (!origin || origin === url.origin);
}

/** True when the connection comes from this PC: over loopback, or from its own network address to itself. */
export function isThisPc({ remoteAddress, localAddress }: Pick<Socket, "remoteAddress" | "localAddress">): boolean {
	return !!remoteAddress && (/^(::1$|(::ffff:)?127\.)/.test(remoteAddress) || remoteAddress === localAddress);
}
