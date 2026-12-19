import { EXPERIMENT_FLAGS_KEY, type ExperimentFlags, PLAYER_BAR_EXPERIMENT, type YoutubeExperiment } from "@shared/ytm/experiments";
import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useMemo, useState } from "react";
import { toast } from "sonner";
import { ExperimentsTable, FlagSelect } from "@/components/experiments-table";
import { SettingsGroup, SettingsGroupBody, SettingsRow } from "@/components/settings-group";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useSettingsState } from "@/hooks/use-settings";
import { trpc } from "@/lib/trpc";

export const Route = createFileRoute("/_settings/experiments")({
	component: ExperimentsSettingsPage,
});

const NO_FLAGS: ExperimentFlags = {};
const NO_EXPERIMENTS: YoutubeExperiment[] = [];

function ExperimentsSettingsPage() {
	const [accepted, setAccepted, { isPending: acceptedPending }] = useSettingsState("experiments.accepted", false);
	const [forced, setForced, { isPending }] = useSettingsState(EXPERIMENT_FLAGS_KEY, NO_FLAGS);
	const locked = !accepted || isPending;
	const { data: experiments = NO_EXPERIMENTS, isLoading, refetch } = trpc.experiments.list.useQuery(undefined, { refetchOnMount: "always" });
	const reload = trpc.experiments.reload.useMutation({
		onSuccess: () => refetch(),
		onError: (error) => toast.error("YouTube Music not reloaded", { description: error.message }),
	});
	const [search, setSearch] = useState("");

	const setFlag = useCallback(
		(name: string, value: boolean | null) =>
			setForced((prev) => {
				const { [name]: _, ...rest } = prev;
				return value === null ? rest : { ...rest, [name]: value };
			}),
		[setForced],
	);

	const needsReload = experiments.some(({ name, youtube, active }) => (forced[name] ?? youtube ?? false) !== (active ?? false));
	const playerBar = experiments.find(({ name }) => name === PLAYER_BAR_EXPERIMENT) ?? { name: PLAYER_BAR_EXPERIMENT, youtube: null, active: null };
	// Flags the page already runs changed come first. Not the ones just picked: their row would jump away.
	const rows = useMemo(
		() =>
			experiments
				.filter(({ name }) => name !== PLAYER_BAR_EXPERIMENT)
				.sort((a, b) => Number(b.youtube !== b.active) - Number(a.youtube !== a.active))
				.map((experiment) => ({ ...experiment, forced: forced[experiment.name] })),
		[experiments, forced],
	);

	return (
		<>
			{!accepted && !acceptedPending ? (
				<Card>
					<CardHeader>
						<CardTitle>Experiments can break things</CardTitle>
						<CardDescription>
							You switch on unfinished parts of YouTube Music. Playback, sign-in or parts of this app can stop working, and YouTube can remove an experiment at any time. "Reset all" brings
							everything back.
						</CardDescription>
					</CardHeader>
					<CardFooter className="justify-end">
						<Button type="button" size="sm" onClick={() => setAccepted(true)}>
							I understand, continue
						</Button>
					</CardFooter>
				</Card>
			) : null}
			<SettingsGroup title="YouTube's experiments" description="YouTube tests new features on some accounts. Here you decide for yourself.">
				<SettingsRow label="Player bar" description="Puts the controls in the middle. Some accounts get no like button." disabled={locked || isLoading}>
					<FlagSelect
						experiment={{ ...playerBar, forced: forced[PLAYER_BAR_EXPERIMENT] }}
						on="New"
						off="Classic"
						disabled={locked || isLoading}
						onChange={setFlag}
					/>
				</SettingsRow>
				<SettingsRow label="Apply changes" description="Reloads YouTube Music and stops the current song.">
					<Button type="button" size="sm" variant={needsReload ? "default" : "outline"} disabled={!needsReload || reload.isLoading} onClick={() => reload.mutate()}>
						{reload.isLoading ? <Spinner size="sm" /> : null}
						Reload
					</Button>
				</SettingsRow>
			</SettingsGroup>
			<SettingsGroup
				title="All experiments"
				description="The names come from YouTube. A wrong one can break playback or sign-in."
				action={
					<Button type="button" size="sm" variant="outline" disabled={isPending || !Object.keys(forced).length} onClick={() => setForced(NO_FLAGS)}>
						Reset all
					</Button>
				}
			>
				<SettingsGroupBody>
					<Input
						type="search"
						aria-label="Search experiments"
						placeholder={`Search ${rows.length} experiments`}
						value={search}
						onChange={(event) => setSearch(event.target.value)}
					/>
				</SettingsGroupBody>
				{isLoading ? (
					<SettingsGroupBody className="items-center">
						<Spinner />
					</SettingsGroupBody>
				) : (
					<ExperimentsTable rows={rows} search={search.trim().replace(/\s+/g, "_")} disabled={locked} onChange={setFlag} />
				)}
			</SettingsGroup>
		</>
	);
}
