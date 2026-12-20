import { fromIpcEvent } from "@main/trpc/fromIpcEvent";
import { provider } from "@main/trpc/provider";
import IPC_EVENT_NAMES from "@shared/constants/eventNames";
import { publicProcedure, router } from "@shared/trpc/trpc";

export type LastFmStatus = {
	connected: boolean;
	name: string | null | undefined;
	error: boolean;
	processing: boolean;
};

export const lastfmRouter = router({
	status: publicProcedure.query(({ ctx }) => provider(ctx, "lastfm").handleLastFMState()),
	reauth: publicProcedure.mutation(({ ctx }) => provider(ctx, "lastfm").handleLastFMReauth()),
	onStatus: publicProcedure.subscription(() => fromIpcEvent<LastFmStatus>(IPC_EVENT_NAMES.LAST_FM_STATUS)),
});
