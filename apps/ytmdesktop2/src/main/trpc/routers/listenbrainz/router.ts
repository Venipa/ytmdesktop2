import { provider } from "@main/trpc/provider";
import { publicProcedure, router } from "@shared/trpc/trpc";
import { z } from "zod";

export const listenbrainzRouter = router({
	status: publicProcedure.query(({ ctx }) => provider(ctx, "listenbrainz").getStatus()),
	connect: publicProcedure
		.input(
			z
				.string()
				.trim()
				.regex(/^[\w-]{1,200}$/),
		)
		.mutation(({ ctx, input }) => provider(ctx, "listenbrainz").connect(input)),
	disconnect: publicProcedure.mutation(({ ctx }) => provider(ctx, "listenbrainz").disconnect()),
});
