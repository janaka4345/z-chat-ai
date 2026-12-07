import {
	ChevronDown,
	ChevronRight,
	GitBranch,
	GitMerge,
	RotateCcw,
} from "lucide-react";
import { useState } from "react";

import { cn } from "#/lib/utils.ts";

type PreviewNodeId = "main" | "detour-01" | "detour-02" | "detour-03" | "merge";

interface NodeDetail {
	label: string;
	depth: string;
	summary: string;
}

const BASE_NODE_DETAILS: Record<PreviewNodeId, NodeDetail> = {
	main: {
		label: "#main",
		depth: "depth 0 · root",
		summary:
			"Exploring how Postgres MVCC keeps concurrent transactions isolated without read locks.",
	},
	"detour-01": {
		label: "#detour-01",
		depth: "depth 1 · active",
		summary:
			"Inherited #main up to msg-02. Inspecting xmin/xmax tuple visibility rules per snapshot.",
	},
	"detour-02": {
		label: "#detour-02",
		depth: "depth 1 · merged",
		summary:
			"Verified autovacuum freeze age thresholds and wraparound protection; distilled back to #main.",
	},
	"detour-03": {
		label: "#detour-03",
		depth: "depth 1 · forked",
		summary:
			"Fresh detour forked from #main @ msg-02 to check HOT (Heap-Only Tuple) index updates.",
	},
	merge: {
		label: "merge_block",
		depth: "append-only · #main",
		summary:
			"Distilled from #detour-02: Freeze age > 200M txns triggers anti-wraparound autovacuum.",
	},
};

export function HeroMiniCanvas() {
	const [selectedId, setSelectedId] = useState<PreviewNodeId>("detour-01");
	const [isCollapsed, setIsCollapsed] = useState(false);
	const [hasForkedDetour, setHasForkedDetour] = useState(false);
	const [isDetour03Merged, setIsDetour03Merged] = useState(false);

	const branchCount = 2 + (hasForkedDetour ? 1 : 0);
	const mergedCount = 1 + (isDetour03Merged ? 1 : 0);
	const activeDetail = BASE_NODE_DETAILS[selectedId];

	const handleFork = () => {
		setIsCollapsed(false);
		setHasForkedDetour(true);
		setSelectedId("detour-03");
	};

	const handleToggleCollapse = () => {
		setIsCollapsed((prev) => {
			const next = !prev;
			if (next && selectedId.startsWith("detour-")) {
				setSelectedId("main");
			}
			return next;
		});
	};

	const handleMergeDetour03 = () => {
		setIsDetour03Merged(true);
		setSelectedId("merge");
	};

	const handleReset = () => {
		setSelectedId("detour-01");
		setIsCollapsed(false);
		setHasForkedDetour(false);
		setIsDetour03Merged(false);
	};

	return (
		<section
			aria-label="Interactive branching canvas preview"
			className="relative overflow-hidden rounded-[14px] border border-[#E2E5EA] bg-[#F4F5F7] p-4 shadow-xs sm:p-5 dark:border-[#2A3140] dark:bg-[#12151A]"
		>
			{/* Spatial dot-grid texture */}
			<div
				aria-hidden
				className="pointer-events-none absolute inset-0 text-[#5C6B7A] opacity-30 dark:text-[#94A3B8] dark:opacity-20"
				style={{
					backgroundImage:
						"radial-gradient(circle, currentColor 1px, transparent 1px)",
					backgroundSize: "18px 18px",
				}}
			/>

			{/* Canvas Header Bar */}
			<div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E5EA] pb-3 dark:border-[#2A3140]">
				<div className="flex items-center gap-2">
					<span className="size-2 rounded-full bg-[#0D9488] dark:bg-[#14B8A6]" />
					<span className="font-mono text-xs font-semibold tabular-nums text-[#0F1419] dark:text-[#E8EAEF]">
						canvas://postgres-mvcc
					</span>
				</div>

				<div className="flex items-center gap-2">
					<span className="rounded-full border border-[#E2E5EA] bg-white px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#5C6B7A] dark:border-[#2A3140] dark:bg-[#1A1F26] dark:text-[#94A3B8]">
						{branchCount} branches · {mergedCount} merged
					</span>
					<button
						type="button"
						onClick={handleReset}
						aria-label="Reset interactive preview"
						className="inline-flex items-center gap-1 rounded-[6px] border border-[#E2E5EA] bg-white px-2 py-0.5 font-mono text-[11px] text-[#5C6B7A] transition-colors hover:text-[#0F1419] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] dark:border-[#2A3140] dark:bg-[#1A1F26] dark:text-[#94A3B8] dark:hover:text-[#E8EAEF] dark:focus-visible:ring-[#14B8A6]"
					>
						<RotateCcw className="size-3" aria-hidden />
						Reset
					</button>
				</div>
			</div>

			{/* Spatial Topology Grid + Bezier Overlay */}
			<div className="relative z-10 mt-4 grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-start">
				{/* Left column: Trunk (#main) + Append-Only Merge Block */}
				<div className="flex flex-col gap-3 sm:col-span-5">
					<div
						className={cn(
							"rounded-[10px] border bg-white p-3.5 transition-colors dark:bg-[#1A1F26]",
							selectedId === "main"
								? "border-[#0D9488] ring-1 ring-[#0D9488]/30 dark:border-[#14B8A6] dark:ring-[#14B8A6]/30"
								: "border-[#E2E5EA] dark:border-[#2A3140]",
						)}
					>
						<button
							type="button"
							onClick={() => setSelectedId("main")}
							aria-pressed={selectedId === "main"}
							className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] dark:focus-visible:ring-[#14B8A6]"
						>
							<div className="flex items-center justify-between gap-2">
								<span className="font-mono text-[11px] font-semibold text-[#0D9488] dark:text-[#14B8A6]">
									#main · depth 0
								</span>
								<span className="font-mono text-[10px] tabular-nums text-[#5C6B7A] dark:text-[#94A3B8]">
									msg-02
								</span>
							</div>
							<p className="mt-1.5 font-sans text-xs font-semibold text-[#0F1419] dark:text-[#E8EAEF]">
								Postgres MVCC &amp; Vacuum
							</p>
							<p className="mt-1 text-[11px] leading-snug text-[#5C6B7A] dark:text-[#94A3B8]">
								How do concurrent snapshots isolate tuple reads?
							</p>
						</button>

						<div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-[#E2E5EA] pt-2.5 dark:border-[#2A3140]">
							<button
								type="button"
								onClick={handleFork}
								disabled={hasForkedDetour}
								className={cn(
									"inline-flex items-center gap-1 rounded-[6px] px-2 py-1 font-mono text-[10px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] dark:focus-visible:ring-[#14B8A6]",
									hasForkedDetour
										? "border border-[#E2E5EA] bg-[#F4F5F7] text-[#5C6B7A] dark:border-[#2A3140] dark:bg-[#12151A] dark:text-[#94A3B8]"
										: "bg-[#0D9488] text-white hover:bg-[#0F766E] dark:bg-[#14B8A6] dark:text-[#0F1419] dark:hover:bg-[#0D9488] dark:hover:text-white",
								)}
							>
								<GitBranch className="size-3" aria-hidden />
								{hasForkedDetour ? "Forked #detour-03" : "Fork"}
							</button>

							<button
								type="button"
								onClick={handleToggleCollapse}
								aria-expanded={!isCollapsed}
								className="inline-flex items-center gap-1 rounded-[6px] border border-[#E2E5EA] bg-[#F4F5F7] px-2 py-1 font-mono text-[10px] font-medium text-[#0F1419] transition-colors hover:border-[#0D9488] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] dark:border-[#2A3140] dark:bg-[#12151A] dark:text-[#E8EAEF] dark:hover:border-[#14B8A6] dark:focus-visible:ring-[#14B8A6]"
							>
								{isCollapsed ? (
									<ChevronRight className="size-3" aria-hidden />
								) : (
									<ChevronDown className="size-3" aria-hidden />
								)}
								{isCollapsed ? `Expand (+${branchCount})` : "Collapse"}
							</button>
						</div>
					</div>

					{/* Append-only Merge Block */}
					<button
						type="button"
						onClick={() => setSelectedId("merge")}
						aria-pressed={selectedId === "merge"}
						className={cn(
							"w-full rounded-[10px] border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CA8A04]",
							selectedId === "merge"
								? "border-[#CA8A04] bg-[#FEFCE8] ring-1 ring-[#CA8A04]/30 dark:bg-[#231D10]"
								: "border-[#CA8A04]/60 bg-[#FEFCE8]/80 hover:border-[#CA8A04] dark:bg-[#1F1B12]",
						)}
					>
						<div className="flex items-center justify-between gap-2">
							<span className="inline-flex items-center gap-1 font-mono text-[10px] font-semibold text-[#CA8A04]">
								<GitMerge className="size-3" aria-hidden />
								APPEND MERGE
							</span>
							<span className="font-mono text-[10px] tabular-nums text-[#5C6B7A] dark:text-[#94A3B8]">
								{mergedCount} block{mergedCount > 1 ? "s" : ""}
							</span>
						</div>
						<p className="mt-1 text-[11px] font-medium text-[#0F1419] dark:text-[#E8EAEF]">
							{isDetour03Merged
								? "Freeze age + HOT updates distilled to #main"
								: "Freeze threshold distilled to #main"}
						</p>
					</button>
				</div>

				{/* Middle Bezier Connector Column (visible on sm+) */}
				<div className="hidden self-stretch sm:col-span-1 sm:flex sm:items-center">
					<svg
						viewBox="0 0 40 180"
						className="h-44 w-full overflow-visible"
						aria-hidden
					>
						{!isCollapsed && (
							<>
								<path
									d="M 0 36 C 20 36, 20 26, 40 26"
									fill="none"
									stroke="currentColor"
									className="text-[#0D9488] dark:text-[#14B8A6]"
									strokeWidth="2"
								/>
								<path
									d="M 0 52 C 20 52, 20 100, 40 100"
									fill="none"
									stroke="currentColor"
									className="text-[#5C6B7A] dark:text-[#94A3B8]"
									strokeWidth="1.5"
									strokeDasharray="4 4"
								/>
								{hasForkedDetour && (
									<path
										d="M 0 64 C 22 64, 22 162, 40 162"
										fill="none"
										stroke="currentColor"
										className="text-[#0D9488] dark:text-[#14B8A6]"
										strokeWidth="2"
									/>
								)}
							</>
						)}
						<path
							d="M 40 120 C 20 120, 20 154, 0 154"
							fill="none"
							stroke="#CA8A04"
							strokeWidth="1.75"
							strokeDasharray="3 3"
						/>
					</svg>
				</div>

				{/* Right column: Detour Branches or Collapsed Badge */}
				<div className="flex flex-col gap-2.5 sm:col-span-6">
					{isCollapsed ? (
						<button
							type="button"
							onClick={handleToggleCollapse}
							className="flex items-center justify-between rounded-[10px] border border-dashed border-[#0D9488]/60 bg-white px-4 py-5 text-left transition-colors hover:border-[#0D9488] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] dark:border-[#14B8A6]/60 dark:bg-[#1A1F26] dark:hover:border-[#14B8A6]"
						>
							<div>
								<span className="font-mono text-[11px] font-semibold text-[#0D9488] dark:text-[#14B8A6]">
									Subtree collapsed
								</span>
								<p className="mt-1 text-xs text-[#5C6B7A] dark:text-[#94A3B8]">
									{branchCount} child branches hidden · Click to expand
								</p>
							</div>
							<span className="rounded-full border border-[#E2E5EA] bg-[#F4F5F7] px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-[#0F1419] dark:border-[#2A3140] dark:bg-[#12151A] dark:text-[#E8EAEF]">
								+{branchCount}
							</span>
						</button>
					) : (
						<>
							<button
								type="button"
								onClick={() => setSelectedId("detour-01")}
								aria-pressed={selectedId === "detour-01"}
								className={cn(
									"w-full rounded-[10px] border bg-white p-3 text-left transition-colors dark:bg-[#1A1F26]",
									selectedId === "detour-01"
										? "border-[#0D9488] ring-1 ring-[#0D9488]/30 dark:border-[#14B8A6] dark:ring-[#14B8A6]/30"
										: "border-[#E2E5EA] hover:border-[#0D9488]/60 dark:border-[#2A3140] dark:hover:border-[#14B8A6]/60",
								)}
							>
								<div className="flex items-center justify-between">
									<span className="font-mono text-[10px] font-semibold text-[#0D9488] dark:text-[#14B8A6]">
										#detour-01 · active
									</span>
									<span className="font-mono text-[10px] tabular-nums text-[#5C6B7A] dark:text-[#94A3B8]">
										depth 1
									</span>
								</div>
								<p className="mt-1 text-xs font-semibold text-[#0F1419] dark:text-[#E8EAEF]">
									xmin / xmax visibility
								</p>
								<p className="mt-0.5 text-[11px] text-[#5C6B7A] dark:text-[#94A3B8]">
									Snapshot isolation rules
								</p>
							</button>

							<button
								type="button"
								onClick={() => setSelectedId("detour-02")}
								aria-pressed={selectedId === "detour-02"}
								className={cn(
									"w-full rounded-[10px] border bg-white p-3 text-left transition-colors dark:bg-[#1A1F26]",
									selectedId === "detour-02"
										? "border-[#0D9488] ring-1 ring-[#0D9488]/30 dark:border-[#14B8A6] dark:ring-[#14B8A6]/30"
										: "border-[#E2E5EA] hover:border-[#0D9488]/60 dark:border-[#2A3140] dark:hover:border-[#14B8A6]/60",
								)}
							>
								<div className="flex items-center justify-between">
									<span className="font-mono text-[10px] font-semibold text-[#5C6B7A] dark:text-[#94A3B8]">
										#detour-02 · completed
									</span>
									<span className="font-mono text-[10px] font-semibold text-[#CA8A04]">
										merged → #main
									</span>
								</div>
								<p className="mt-1 text-xs font-semibold text-[#0F1419] dark:text-[#E8EAEF]">
									Autovacuum freeze age
								</p>
							</button>

							{hasForkedDetour && (
								<div
									className={cn(
										"rounded-[10px] border bg-white p-3 transition-colors dark:bg-[#1A1F26]",
										selectedId === "detour-03"
											? "border-[#0D9488] ring-1 ring-[#0D9488]/30 dark:border-[#14B8A6] dark:ring-[#14B8A6]/30"
											: "border-[#E2E5EA] dark:border-[#2A3140]",
									)}
								>
									<button
										type="button"
										onClick={() => setSelectedId("detour-03")}
										aria-pressed={selectedId === "detour-03"}
										className="w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]"
									>
										<div className="flex items-center justify-between">
											<span className="font-mono text-[10px] font-semibold text-[#0D9488] dark:text-[#14B8A6]">
												#detour-03 · new fork
											</span>
											<span className="font-mono text-[10px] text-[#5C6B7A] dark:text-[#94A3B8]">
												{isDetour03Merged ? "merged" : "streaming"}
											</span>
										</div>
										<p className="mt-1 text-xs font-semibold text-[#0F1419] dark:text-[#E8EAEF]">
											HOT index updates
										</p>
									</button>

									{!isDetour03Merged && (
										<button
											type="button"
											onClick={handleMergeDetour03}
											className="mt-2 inline-flex items-center gap-1 rounded-[6px] border border-[#CA8A04]/70 bg-[#FEFCE8] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#CA8A04] transition-colors hover:border-[#CA8A04] dark:bg-[#1F1B12]"
										>
											<GitMerge className="size-3" aria-hidden />
											Merge back to #main
										</button>
									)}
								</div>
							)}
						</>
					)}
				</div>
			</div>

			{/* Active Node Inspector Strip */}
			<div
				aria-live="polite"
				className="relative z-10 mt-4 rounded-[10px] border border-[#E2E5EA] bg-white px-3.5 py-2.5 dark:border-[#2A3140] dark:bg-[#1A1F26]"
			>
				<div className="flex flex-wrap items-center justify-between gap-2">
					<span className="font-mono text-[11px] font-semibold text-[#0D9488] dark:text-[#14B8A6]">
						{activeDetail.label}
					</span>
					<span className="font-mono text-[10px] tabular-nums text-[#5C6B7A] dark:text-[#94A3B8]">
						{activeDetail.depth}
					</span>
				</div>
				<p className="mt-1 text-xs leading-relaxed text-[#0F1419] dark:text-[#E8EAEF]">
					{activeDetail.summary}
				</p>
			</div>
		</section>
	);
}
