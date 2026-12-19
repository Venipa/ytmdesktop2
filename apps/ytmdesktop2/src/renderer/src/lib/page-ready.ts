import { queryClient } from "@/lib/trpc";

const nextTask = () => new Promise<void>((resolve) => setTimeout(resolve));

/** Resolves once the page has its font and its first data. The main process shows the window after this. */
export async function waitForFirstData() {
	await document.fonts.load("1em 'Inter Variable'");
	await new Promise<void>((resolve) => {
		const check = () => {
			if (queryClient.isFetching() > 0) return;
			unsubscribe();
			resolve();
		};
		const unsubscribe = queryClient.getQueryCache().subscribe(check);
		check();
	});
	await nextTask(); // let React draw the data
	// A hidden window barely draws, so the switches would only fade to their saved state once it is visible.
	// Don't wait for a frame here: hidden windows get about one per second.
	for (const animation of document.getAnimations()) {
		if (animation instanceof CSSTransition) animation.finish();
	}
}
