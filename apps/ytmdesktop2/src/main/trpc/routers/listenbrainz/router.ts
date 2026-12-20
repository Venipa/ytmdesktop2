import { fromIpcEvent } from "@main/trpc/fromIpcEvent";
import { provider } from "@main/trpc/provider";
import IPC_EVENT_NAMES from "@shared/constants/eventNames";
import { publicProcedure, router } from "@shared/trpc/trpc";
import { z } from "zod";
import type ListenBrainzProvider from "./service";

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
	onStatus: publicProcedure.subscription(() => fromIpcEvent<ReturnType<ListenBrainzProvider["getStatus"]>>(IPC_EVENT_NAMES.LISTENBRAINZ_STATUS)),
});
