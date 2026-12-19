export interface CoverLayers {
	/** CSS image of the two stacked layers; "none" for an unused one. */
	images: [string, string];
	/** Index of the visible layer; the other one fades out. */
	visible: 0 | 1;
}

export const COVER_FADE_MS = 600;

/**
 * Crossfades covers between two layers. A cover is loaded before its fade starts, fades never overlap,
 * and when songs are skipped quickly only the latest cover is shown.
 */
export function createCoverFade(load: (image: string) => Promise<unknown>, render: (layers: CoverLayers) => void) {
	const layers: CoverLayers = { images: ["none", "none"], visible: 0 };
	let latest = 0;
	let fade: Promise<void> = Promise.resolve();

	return async function show(image: string): Promise<void> {
		const id = ++latest;
		await load(image);
		await fade;
		if (id !== latest || image === layers.images[layers.visible]) return;

		const previous = layers.visible;
		layers.visible = previous === 0 ? 1 : 0;
		layers.images[layers.visible] = image;
		render(layers);
		fade = new Promise((resolve) => {
			setTimeout(() => {
				// Frees the decoded old cover.
				layers.images[previous] = "none";
				render(layers);
				resolve();
			}, COVER_FADE_MS);
		});
	};
}
