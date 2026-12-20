import { provider } from "@main/trpc/provider";
import { publicProcedure, router } from "@shared/trpc/trpc";
import { z } from "zod";

export const scriptsRouter = router({
	list: publicProcedure.query(({ ctx }) => provider(ctx, "scripts").sync()),
	/** `hash` is the version the user saw: a file that changed since then does not start. */
	setEnabled: publicProcedure
		.input(z.object({ file: z.string(), hash: z.string(), enabled: z.boolean() }))
		.mutation(({ ctx, input }) => provider(ctx, "scripts").setEnabled(input.file, input.hash, input.enabled)),
	openFolder: publicProcedure.mutation(({ ctx }) => provider(ctx, "scripts").openFolder()),
});
