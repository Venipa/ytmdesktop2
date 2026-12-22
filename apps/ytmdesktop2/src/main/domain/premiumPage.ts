/** YouTube's Premium sales page. Without a free tier (Korea), signed-out users land here instead of YouTube Music. */
export function isPremiumPage(url: string): boolean {
	try {
		const { hostname, pathname } = new URL(url);
		return /^(?:www\.)?youtube\.com$/i.test(hostname) && /^\/(?:music)?premium\/?$/i.test(pathname);
	} catch {
		return false;
	}
}
