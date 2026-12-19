import { provider } from "@main/trpc/provider";
import { publicProcedure, router } from "@shared/trpc/trpc";
import { observable } from "@trpc/server/observable";
import { listThemes } from "./registry";

export const themesRouter = router({
	list: publicProcedure.query(() => listThemes()),
	reload: publicProcedure.mutation(({ ctx }) => provider(ctx, "themes").apply()),
	/** Sends the current color first, then every change. */
	onTitleBarColor: publicProcedure.subscription(({ ctx }) =>
		observable<string>((emit) => {
			const subscription = provider(ctx, "themes").titleBarColor.subscribe((color) => emit.next(color));
			return () => subscription.unsubscribe();
		}),
	),
});
