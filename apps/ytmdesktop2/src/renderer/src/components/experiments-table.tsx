import type { YoutubeExperiment } from "@shared/ytm/experiments";
import {
	columnFilteringFeature,
	createColumnHelper,
	createFilteredRowModel,
	filterFn_includesString,
	globalFilteringFeature,
	tableFeatures,
	useTable,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { useEffect, useMemo, useRef } from "react";
import { settingsRowVariants } from "@/components/settings-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

export type ExperimentRow = YoutubeExperiment & { forced: boolean | undefined };
type SetFlag = (name: string, value: boolean | null) => void;

const features = tableFeatures({
	columnFilteringFeature,
	globalFilteringFeature,
	filteredRowModel: createFilteredRowModel(),
	filterFns: { includesString: filterFn_includesString },
});
const column = createColumnHelper<typeof features, ExperimentRow>();
/** Same as the rows' `h-13`. Names are cut, so every row has this height. */
const ROW_HEIGHT = 52;

interface ExperimentsTableProps {
	/** Keep the reference stable while nothing changed. */
	rows: ExperimentRow[];
	search: string;
	disabled?: boolean;
	onChange: SetFlag;
}

/** Fixed height; only the visible rows are mounted. */
export function ExperimentsTable({ rows: data, search, disabled, onChange }: ExperimentsTableProps) {
	const viewport = useRef<HTMLDivElement>(null);
	const columns = useMemo(
		() =>
			column.columns([
				column.accessor("name", {
					header: "Experiment",
					cell: ({ getValue }) => (
						<span className="block truncate font-mono text-xs/4" title={getValue()}>
							{getValue()}
						</span>
					),
				}),
				column.display({
					id: "setting",
					header: "Setting",
					cell: ({ row }) => <FlagSelect experiment={row.original} disabled={disabled} onChange={onChange} />,
				}),
			]),
		[disabled, onChange],
	);
	const table = useTable({
		features,
		columns,
		data,
		getRowId: (row) => row.name,
		globalFilterFn: "includesString",
		state: { globalFilter: search },
	});
	const { rows } = table.getRowModel();
	const virtualizer = useVirtualizer({
		count: rows.length,
		getScrollElement: () => viewport.current,
		estimateSize: () => ROW_HEIGHT,
		getItemKey: (index) => rows[index].id,
		overscan: 4,
	});

	useEffect(() => {
		viewport.current?.scrollTo({ top: 0 });
	}, [search]);

	return (
		<div role="table" aria-label="Experiments" aria-rowcount={rows.length + 1}>
			{table.getHeaderGroups().map((group) => (
				<div key={group.id} role="row" aria-rowindex={1} className="flex gap-4 border-b border-border px-3.5 py-2 text-xs/4 text-muted-foreground">
					{group.headers.map((header) => (
						<div key={header.id} role="columnheader" className={cellClass(header.column.id)}>
							<table.FlexRender header={header} />
						</div>
					))}
				</div>
			))}
			<ScrollArea className="h-96" viewportRef={viewport}>
				{rows.length ? (
					<div role="rowgroup" className="relative" style={{ height: virtualizer.getTotalSize() }}>
						{virtualizer.getVirtualItems().map((item) => (
							<div
								key={item.key}
								role="row"
								aria-rowindex={item.index + 2}
								className={cn(settingsRowVariants({ layout: "inline", disabled }), "absolute inset-x-0 top-0 h-13 border-b border-border py-0")}
								style={{ transform: `translateY(${item.start}px)` }}
							>
								{rows[item.index].getAllCells().map((cell) => (
									<div key={cell.id} role="cell" className={cellClass(cell.column.id)}>
										<table.FlexRender cell={cell} />
									</div>
								))}
							</div>
						))}
					</div>
				) : (
					<p className="p-3.5 text-xs/4 text-muted-foreground">No experiment found.</p>
				)}
			</ScrollArea>
		</div>
	);
}

const cellClass = (id: string) => (id === "name" ? "min-w-0 flex-1" : "w-44 shrink-0");

interface FlagSelectProps {
	experiment: ExperimentRow;
	on?: string;
	off?: string;
	disabled?: boolean;
	onChange: SetFlag;
}

/** Automatic keeps YouTube's own choice, shown in brackets. */
export function FlagSelect({ experiment, on = "On", off = "Off", disabled, onChange }: FlagSelectProps) {
	const { name, youtube, forced } = experiment;
	const items = { auto: `Automatic (${(youtube ? on : off).toLowerCase()})`, on, off };

	return (
		<Select
			value={forced === undefined ? "auto" : forced ? "on" : "off"}
			items={items}
			disabled={disabled}
			onValueChange={(next) => onChange(name, next === "auto" ? null : next === "on")}
		>
			<SelectTrigger aria-label={name} disabled={disabled} className="w-44 shrink-0">
				<SelectValue />
			</SelectTrigger>
			<SelectContent alignItemWithTrigger sideOffset={0}>
				<SelectGroup>
					{Object.entries(items).map(([key, text]) => (
						<SelectItem key={key} value={key} label={text}>
							{text}
						</SelectItem>
					))}
				</SelectGroup>
			</SelectContent>
		</Select>
	);
}
