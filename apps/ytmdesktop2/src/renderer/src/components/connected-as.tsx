/** "Connected as …" with a link to the profile. `profile` is the address in front of the name. */
export function ConnectedAs({ name, profile }: { name: string | null | undefined; profile: string }) {
	if (!name) return <span className="text-green-500">Connected</span>;
	return (
		<>
			<span className="text-green-500">Connected as {name}</span>{" "}
			<a href={`${profile}${encodeURIComponent(name)}`} target="_blank" rel="noreferrer" className="text-primary underline-offset-2 hover:underline">
				Open profile
			</a>
		</>
	);
}
