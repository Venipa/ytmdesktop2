import { useState } from "react";
import { trpc } from "@/lib/trpc";

/**
 * YouTube view navigation: home / back / forward / devtools + same-origin home flag.
 */
export function useNavigation() {
	const [isHome, setIsHome] = useState(true);
	const { mutateAsync: home, isLoading: homePending } = trpc.navigation.home.useMutation();
	const { mutateAsync: goback, isLoading: gobackPending } = trpc.navigation.goback.useMutation();
	const { mutateAsync: goforward, isLoading: goforwardPending } = trpc.navigation.goforward.useMutation();
	const { mutateAsync: devTools, isLoading: devToolsPending } = trpc.navigation.devTools.useMutation();

	trpc.navigation.onSameOrigin.useSubscription(undefined, {
		onData: (sameOrigin) => setIsHome(!!sameOrigin),
	});

	return {
		isHome,
		home,
		goback,
		goforward,
		devTools,
		isPending: homePending || gobackPending || goforwardPending || devToolsPending,
	};
}
