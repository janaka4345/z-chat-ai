import {
	ChevronDown,
	ChevronRight,
	GitFork,
	GitMerge,
	RotateCcw,
} from "lucide-react";
import { useState } from "react";

import { cn } from "#/lib/utils.ts";

export function HeroMiniCanvas() {
	const [hasForked, setHasForked] = useState(false);
	const [isCollapsed, setIsCollapsed] = useState(false);
	const [isMerged, setIsMerged] = useState(false);

	const branchCount = 1 + (hasForked ? 1 : 0);
	const mergedCount = isMerged ? 1 : 0;

	const handleFork = () => {
		setHasForked(true);
		setIsCollapsed(false);
	};

	const handleToggleCollapse = () => {
		setIsCollapsed((prev) => !prev);
	};

	const handleMergeBack = () => {
		setIsMerged(true);
	};

	const handleReset = () => {
		setHasForked(false);
		setIsCollapsed(false);
		setIsMerged(false);
	};

	return (
		<section
			aria-label="Interactive branching canvas preview"
			className="relative overflow-hidden rounded-[14px] border border-[#E2E5EA] bg-[#F4F5F7] p-4 shadow-xs sm:p-6 dark:border-[#2A3140] dark:bg-[#12151A]"
		>
			{/* Spatial dot-grid texture matching the actual canvas */}
			<div
				aria-hidden
				className="pointer-events-none absolute inset-0 text-[#5C6B7A] opacity-30 dark:text-[#94A3B8] dark:opacity-20"
				style={{
					backgroundImage:
						"radial-gradient(circle, currentColor 1px, transparent 1px)",
					backgroundSize: "18px 18px",
				}}
			/>

			{/* Top Canvas Demo Bar */}
			<div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E5EA] pb-3 dark:border-[#2A3140]">
				<div className="flex items-center gap-2">
					<span className="size-2 rounded-full bg-[#0D9488] dark:bg-[#14B8A6]" />
					<span className="font-mono text-xs font-semibold text-[#0F1419] dark:text-[#E8EAEF]">
						New York Trip · Interactive Demo
					</span>
				</div>

				<div className="flex items-center gap-2">
					<span className="rounded-full border border-[#E2E5EA] bg-white px-2.5 py-0.5 font-mono text-[11px] tabular-nums text-[#5C6B7A] dark:border-[#2A3140] dark:bg-[#1A1F26] dark:text-[#94A3B8]">
						{branchCount} {branchCount === 1 ? "branch" : "branches"} ·{" "}
						{mergedCount} merged
					</span>
					<button
						type="button"
						onClick={handleReset}
						aria-label="Reset interactive preview"
						className="inline-flex items-center gap-1 rounded-[6px] border border-[#E2E5EA] bg-white px-2.5 py-1 font-mono text-[11px] text-[#5C6B7A] transition-colors hover:text-[#0F1419] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] dark:border-[#2A3140] dark:bg-[#1A1F26] dark:text-[#94A3B8] dark:hover:text-[#E8EAEF] dark:focus-visible:ring-[#14B8A6]"
					>
						<RotateCcw className="size-3" aria-hidden />
						Reset
					</button>
				</div>
			</div>

			{/* Side-by-side Chat Windows + Bezier Connector */}
			<div className="relative z-10 mt-5 grid grid-cols-1 items-start gap-4 md:grid-cols-[minmax(0,1fr)_56px_minmax(0,1fr)] md:gap-0">
				{/* Left Window: Main */}
				<div className="flex flex-col overflow-hidden rounded-[12px] border border-[#0D9488] bg-white shadow-sm dark:border-[#14B8A6] dark:bg-[#1A1F26]">
					{/* Window Header */}
					<div className="flex items-center justify-between gap-2 border-b border-[#E2E5EA] px-4 py-2.5 dark:border-[#2A3140]">
						<div className="flex items-center gap-2">
							<span className="font-serif text-sm font-semibold text-[#0F1419] dark:text-[#E8EAEF]">
								Main
							</span>
							<span className="font-mono text-[11px] text-[#5C6B7A] dark:text-[#94A3B8]">
								#main
							</span>
						</div>

						{hasForked ? (
							<button
								type="button"
								onClick={handleToggleCollapse}
								aria-expanded={!isCollapsed}
								className="inline-flex items-center gap-1 rounded-[6px] border border-[#E2E5EA] bg-[#F4F5F7] px-2 py-1 font-mono text-[11px] font-medium text-[#0F1419] transition-colors hover:border-[#0D9488] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] dark:border-[#2A3140] dark:bg-[#12151A] dark:text-[#E8EAEF] dark:hover:border-[#14B8A6]"
							>
								{isCollapsed ? (
									<>
										<ChevronRight className="size-3.5" aria-hidden />
										Expand (+1)
									</>
								) : (
									<>
										<ChevronDown className="size-3.5" aria-hidden />
										Collapse
									</>
								)}
							</button>
						) : null}
					</div>

					{/* Collapsed Child Badge */}
					{hasForked && isCollapsed ? (
						<div className="border-b border-[#E2E5EA] bg-[#F4F5F7]/70 px-4 py-1.5 font-mono text-[11px] text-[#5C6B7A] dark:border-[#2A3140] dark:bg-[#12151A]/70 dark:text-[#94A3B8]">
							1 branch collapsed (Transit?)
						</div>
					) : null}

					{/* Messages */}
					<div className="space-y-3 p-4 text-sm">
						<div className="flex justify-end">
							<div className="max-w-[85%] rounded-[10px] bg-[#0D9488] px-3 py-2 text-xs font-medium text-white dark:bg-[#14B8A6] dark:text-[#0F1419]">
								Plan a 3-day trip to New York.
							</div>
						</div>

						<div className="space-y-2">
							<div className="rounded-[10px] border border-[#E2E5EA] bg-[#F4F5F7]/60 p-3 text-xs leading-relaxed text-[#0F1419] dark:border-[#2A3140] dark:bg-[#12151A]/60 dark:text-[#E8EAEF]">
								Base in Midtown. Day 1: Central Park &amp; Fifth Ave. Day 2:
								SoHo &amp; Brooklyn Bridge. Day 3: Chelsea &amp; High Line.
							</div>

							<div className="flex items-center justify-between gap-2">
								<button
									type="button"
									onClick={handleFork}
									disabled={hasForked}
									className={cn(
										"inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] dark:focus-visible:ring-[#14B8A6]",
										hasForked
											? "border border-[#E2E5EA] bg-[#F4F5F7] text-[#5C6B7A] dark:border-[#2A3140] dark:bg-[#12151A] dark:text-[#94A3B8]"
											: "bg-[#0D9488] text-white hover:bg-[#0F766E] dark:bg-[#14B8A6] dark:text-[#0F1419] dark:hover:bg-[#0D9488] dark:hover:text-white",
									)}
								>
									<GitFork className="size-3" aria-hidden />
									{hasForked ? "Forked to Transit?" : "Fork"}
								</button>

								{!hasForked ? (
									<span className="font-mono text-[11px] text-[#5C6B7A] dark:text-[#94A3B8]">
										Click Fork to ask a side question
									</span>
								) : null}
							</div>
						</div>

						{/* Inline Amber Merge Block */}
						{isMerged ? (
							<div className="border-l-4 border-[#CA8A04] bg-[#FEFCE8]/80 py-2 pl-3 pr-2 dark:bg-[#231D10]/70">
								<p className="font-mono text-[11px] font-semibold uppercase tracking-wide text-[#CA8A04]">
									Merged from branch · Transit?
								</p>
								<p className="mt-1 text-xs leading-relaxed text-[#0F1419] dark:text-[#E8EAEF]">
									Take AirTrain + LIRR from JFK to Penn Station (~35 min).
								</p>
							</div>
						) : null}
					</div>

					{/* Read-only Demo Composer Bar */}
					<div className="border-t border-[#E2E5EA] bg-[#F4F5F7]/50 px-4 py-2 text-xs text-[#5C6B7A] dark:border-[#2A3140] dark:bg-[#12151A]/50 dark:text-[#94A3B8]">
						Ask a follow-up on Main...
					</div>
				</div>

				{/* Middle Bezier Edge Connector */}
				<div className="hidden self-stretch md:flex md:items-center">
					{hasForked && !isCollapsed ? (
						<svg
							viewBox="0 0 56 180"
							className="h-44 w-full overflow-visible"
							aria-hidden
						>
							<path
								d="M 0 112 C 28 112, 28 32, 56 32"
								fill="none"
								stroke="currentColor"
								className="text-[#0D9488] dark:text-[#14B8A6]"
								strokeWidth="2"
							/>
							<circle
								cx="0"
								cy="112"
								r="3.5"
								fill="currentColor"
								className="text-[#0D9488] dark:text-[#14B8A6]"
							/>
							<circle
								cx="56"
								cy="32"
								r="3.5"
								fill="currentColor"
								className="text-[#0D9488] dark:text-[#14B8A6]"
							/>
						</svg>
					) : (
						<div className="h-full w-full" />
					)}
				</div>

				{/* Right Window: Child Branch (Transit?) or Prompt Placeholder */}
				{hasForked && !isCollapsed ? (
					<div className="flex flex-col overflow-hidden rounded-[12px] border border-[#E2E5EA] bg-white shadow-sm dark:border-[#2A3140] dark:bg-[#1A1F26]">
						{/* Child Window Header */}
						<div className="space-y-2 border-b border-[#E2E5EA] px-4 py-2.5 dark:border-[#2A3140]">
							<div className="flex items-center justify-between gap-2">
								<div className="flex items-center gap-2">
									<span className="font-serif text-sm font-semibold text-[#0F1419] dark:text-[#E8EAEF]">
										Transit?
									</span>
									<span className="font-mono text-[11px] text-[#5C6B7A] dark:text-[#94A3B8]">
										#transit
									</span>
								</div>

								<button
									type="button"
									onClick={handleMergeBack}
									disabled={isMerged}
									className={cn(
										"inline-flex items-center gap-1.5 rounded-[6px] px-2.5 py-1 font-mono text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CA8A04]",
										isMerged
											? "border border-[#CA8A04]/40 bg-[#FEFCE8] text-[#CA8A04] dark:bg-[#231D10]"
											: "border border-[#CA8A04] bg-[#FEFCE8] text-[#9A6700] hover:bg-[#FEF08A]/60 dark:bg-[#231D10] dark:text-[#FACC15] dark:hover:bg-[#2D2514]",
									)}
								>
									<GitMerge className="size-3" aria-hidden />
									{isMerged ? "Merged to Main" : "Merge back"}
								</button>
							</div>

							{/* Fork-Origin Chip matching ChatBranchHeader */}
							<div className="inline-flex max-w-full items-center gap-1.5 rounded-[6px] border border-[#E2E5EA] bg-[#F4F5F7] px-2 py-0.5 text-[11px] text-[#5C6B7A] dark:border-[#2A3140] dark:bg-[#12151A] dark:text-[#94A3B8]">
								<GitFork
									className="size-3 shrink-0 text-[#0D9488] dark:text-[#14B8A6]"
									aria-hidden
								/>
								<span className="font-mono font-semibold text-[#0F1419] dark:text-[#E8EAEF]">
									Main
								</span>
								<span className="truncate">· Base in Midtown...</span>
							</div>
						</div>

						{/* Child Messages */}
						<div className="space-y-3 p-4 text-sm">
							<div className="flex justify-end">
								<div className="max-w-[85%] rounded-[10px] bg-[#0D9488] px-3 py-2 text-xs font-medium text-white dark:bg-[#14B8A6] dark:text-[#0F1419]">
									Subway or Uber from JFK?
								</div>
							</div>

							<div className="rounded-[10px] border border-[#E2E5EA] bg-[#F4F5F7]/60 p-3 text-xs leading-relaxed text-[#0F1419] dark:border-[#2A3140] dark:bg-[#12151A]/60 dark:text-[#E8EAEF]">
								Take the AirTrain + LIRR to Penn Station (~35 min, $15) to skip
								tunnel traffic.
							</div>
						</div>

						{/* Read-only Demo Composer Bar */}
						<div className="border-t border-[#E2E5EA] bg-[#F4F5F7]/50 px-4 py-2 text-xs text-[#5C6B7A] dark:border-[#2A3140] dark:bg-[#12151A]/50 dark:text-[#94A3B8]">
							Ask a follow-up on Transit?...
						</div>
					</div>
				) : (
					<div className="flex min-h-[210px] flex-col items-center justify-center rounded-[12px] border border-dashed border-[#CBD5E1] bg-white/60 p-6 text-center dark:border-[#2A3140] dark:bg-[#1A1F26]/50">
						<GitFork
							className="size-5 text-[#0D9488] dark:text-[#14B8A6]"
							aria-hidden
						/>
						<p className="mt-2 font-serif text-sm font-semibold text-[#0F1419] dark:text-[#E8EAEF]">
							{isCollapsed
								? "Side branch collapsed"
								: "Your forked window appears here"}
						</p>
						<p className="mt-1 max-w-xs text-xs text-[#5C6B7A] dark:text-[#94A3B8]">
							{isCollapsed
								? "Click Expand (+1) on Main to reopen the Transit? branch."
								: "Click Fork on the New York itinerary reply to open a side question."}
						</p>
					</div>
				)}
			</div>
		</section>
	);
}
