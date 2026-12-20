import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

/** Corner of a title bar icon: green check, or a spinner while it connects. The button needs `relative`. */
export function ToolbarStatusBadge({ loading = false }: { loading?: boolean }) {
	return (
		<div className={cn("absolute top-0 right-0 flex size-3 items-center justify-center rounded-full p-0.5", loading ? "bg-gray-600" : "bg-green-500")}>
			{loading ? (
				<Spinner className="size-2" />
			) : (
				<svg xmlns="http://www.w3.org/2000/svg" className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
					<polyline points="20 6 9 17 4 12" />
				</svg>
			)}
		</div>
	);
}
