import { provider } from "@main/trpc/provider";
import { publicProcedure, router } from "@shared/trpc/trpc";
import { EXPERIMENT_FLAGS_KEY, EXPERIMENT_LIST_SCRIPT, listExperiments, readExperimentFlags } from "@shared/ytm/experiments";

const RELOAD_TIMEOUT_MS = 15_000;

export const experimentsRouter = router({
	list: publicProcedure.query(async ({ ctx }) => {
		const contents = provider(ctx, "window").views.youtubeView?.webContents;
		const page = await contents?.executeJavaScript(EXPERIMENT_LIST_SCRIPT).catch(() => null);
		return listExperiments(page, readExperimentFlags(provider(ctx, "settings").get(EXPERIMENT_FLAGS_KEY)));
	}),
	/** Reloads YouTube Music and answers when the new page has its flags. */
	reload: publicProcedure.mutation(async ({ ctx }): Promise<void> => {
		const contents = provider(ctx, "window").views.youtubeView?.webContents;
		if (!contents || contents.isDestroyed()) return;
		await new Promise<void>((resolve) => {
			const done = () => {
				clearTimeout(timer);
				contents.off("dom-ready", done);
				resolve();
			};
			const timer = setTimeout(done, RELOAD_TIMEOUT_MS);
			contents.once("dom-ready", done);
			contents.reload();
		});
	}),
});
