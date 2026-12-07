import { Link } from "@tanstack/react-router";
import { ArrowDown, ArrowRight } from "lucide-react";

import { buttonVariants } from "#/components/ui/button.tsx";
import { cn } from "#/lib/utils.ts";

function BranchingTopologyDiagram() {
	return (
		<div
			role="img"
			aria-label="Branching topology diagram showing a main thread forking into two detours and merging insights back"
			className="relative overflow-hidden rounded-[14px] border border-[#E2E5EA] bg-white p-5 shadow-xs dark:border-[#2A3140] dark:bg-[#1A1F26]"
		>
			<div
				aria-hidden
				className="pointer-events-none absolute inset-0 opacity-45 dark:opacity-25"
				style={{
					backgroundImage:
						"radial-gradient(circle, currentColor 1px, transparent 1px)",
					backgroundSize: "18px 18px",
				}}
			/>

			<div className="relative z-10 flex items-center justify-between border-b border-[#E2E5EA] pb-3 dark:border-[#2A3140]">
				<div className="flex items-center gap-2">
					<span className="size-2 rounded-full bg-[#0D9488] dark:bg-[#14B8A6]" />
					<span className="font-mono text-xs font-semibold tabular-nums text-[#0F1419] dark:text-[#E8EAEF]">
						canvas://postgres-mvcc
					</span>
				</div>
				<span className="rounded-full border border-[#E2E5EA] bg-[#F4F5F7] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#5C6B7A] dark:border-[#2A3140] dark:bg-[#12151A] dark:text-[#94A3B8]">
					3 branches · 1 merged
				</span>
			</div>

			<svg
				viewBox="0 0 460 270"
				className="relative z-10 mt-4 w-full"
				aria-hidden
			>
				{/* Trunk -> Detour 01 */}
				<path
					d="M 150 66 C 205 66, 205 66, 250 66"
					fill="none"
					stroke="#0D9488"
					strokeWidth="2"
				/>
				{/* Trunk -> Detour 02 */}
				<path
					d="M 150 96 C 205 96, 205 162, 250 162"
					fill="none"
					stroke="#5C6B7A"
					strokeWidth="1.75"
					strokeDasharray="4 4"
				/>
				{/* Merge cue back to main */}
				<path
					d="M 250 202 C 195 202, 195 224, 150 224"
					fill="none"
					stroke="#CA8A04"
					strokeWidth="2"
					strokeDasharray="3 3"
				/>

				{/* Main thread node */}
				<rect
					x="12"
					y="24"
					width="138"
					height="88"
					rx="10"
					className="fill-[#F4F5F7] stroke-[#0D9488] dark:fill-[#12151A] dark:stroke-[#14B8A6]"
					strokeWidth="1.75"
				/>
				<text
					x="24"
					y="44"
					className="fill-[#0D9488] font-mono text-[10px] font-semibold dark:fill-[#14B8A6]"
				>
					#main · depth 0
				</text>
				<text
					x="24"
					y="64"
					className="fill-[#0F1419] font-sans text-[12px] font-semibold dark:fill-[#E8EAEF]"
				>
					Postgres MVCC
				</text>
				<text
					x="24"
					y="82"
					className="fill-[#5C6B7A] font-sans text-[11px] dark:fill-[#94A3B8]"
				>
					&amp; Vacuum lifecycle
				</text>
				<text
					x="24"
					y="100"
					className="fill-[#5C6B7A] font-mono text-[10px] dark:fill-[#94A3B8]"
				>
					fork @ msg-02
				</text>

				{/* Detour 01 */}
				<rect
					x="250"
					y="24"
					width="196"
					height="84"
					rx="10"
					className="fill-white stroke-[#E2E5EA] dark:fill-[#1A1F26] dark:stroke-[#2A3140]"
					strokeWidth="1.5"
				/>
				<text
					x="264"
					y="44"
					className="fill-[#0D9488] font-mono text-[10px] font-semibold dark:fill-[#14B8A6]"
				>
					#detour-01 · active
				</text>
				<text
					x="264"
					y="64"
					className="fill-[#0F1419] font-sans text-[12px] font-semibold dark:fill-[#E8EAEF]"
				>
					xmin / xmax visibility
				</text>
				<text
					x="264"
					y="83"
					className="fill-[#5C6B7A] font-sans text-[11px] dark:fill-[#94A3B8]"
				>
					Snapshot isolation rules
				</text>

				{/* Detour 02 (collapsed) */}
				<rect
					x="250"
					y="128"
					width="196"
					height="84"
					rx="10"
					className="fill-white stroke-[#E2E5EA] dark:fill-[#1A1F26] dark:stroke-[#2A3140]"
					strokeWidth="1.5"
				/>
				<text
					x="264"
					y="148"
					className="fill-[#5C6B7A] font-mono text-[10px] font-semibold dark:fill-[#94A3B8]"
				>
					#detour-02 · +2 collapsed
				</text>
				<text
					x="264"
					y="168"
					className="fill-[#0F1419] font-sans text-[12px] font-semibold dark:fill-[#E8EAEF]"
				>
					Autovacuum freeze age
				</text>
				<text
					x="264"
					y="187"
					className="fill-[#CA8A04] font-mono text-[10px] font-semibold"
				>
					merge_block → #main
				</text>

				{/* Append-only merge block */}
				<rect
					x="12"
					y="186"
					width="138"
					height="62"
					rx="10"
					className="fill-[#FEFCE8] stroke-[#CA8A04] dark:fill-[#1F1B12] dark:stroke-[#CA8A04]"
					strokeWidth="1.5"
				/>
				<text
					x="24"
					y="206"
					className="fill-[#CA8A04] font-mono text-[10px] font-semibold"
				>
					APPEND MERGE
				</text>
				<text
					x="24"
					y="225"
					className="fill-[#0F1419] font-sans text-[11px] font-medium dark:fill-[#E8EAEF]"
				>
					Freeze threshold
				</text>
				<text
					x="24"
					y="239"
					className="fill-[#5C6B7A] font-sans text-[10px] dark:fill-[#94A3B8]"
				>
					distilled to #main
				</text>
			</svg>
		</div>
	);
}

export function LandingHero() {
	return (
		<section className="border-b border-[#E2E5EA] py-14 sm:py-20 dark:border-[#2A3140]">
			<div className="mx-auto grid max-w-[1120px] grid-cols-1 items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-8">
				<div className="lg:col-span-6">
					<p className="inline-flex items-center gap-2 rounded-full border border-[#E2E5EA] bg-white px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-[#5C6B7A] dark:border-[#2A3140] dark:bg-[#1A1F26] dark:text-[#94A3B8]">
						<span className="size-1.5 rounded-full bg-[#0D9488] dark:bg-[#14B8A6]" />
						Live Web App · Solo Deep-Dive Learning
					</p>

					<h1 className="mt-5 font-serif text-3xl font-semibold leading-[1.12] tracking-tight text-[#0F1419] sm:text-4xl lg:text-[42px] dark:text-[#E8EAEF]">
						Branching Chat Canvas for deep technical exploration.
					</h1>

					<p className="mt-4 max-w-xl text-base leading-relaxed text-[#5C6B7A] sm:text-[17px] dark:text-[#94A3B8]">
						Turn linear AI conversations into a navigable spatial topology. Fork
						tangents without polluting your main thread, stream sibling branches
						side by side, and merge verified insights back when you are ready.
					</p>

					<div className="mt-7 flex flex-wrap items-center gap-3">
						<Link
							to="/canvas"
							className={cn(
								buttonVariants({ size: "lg" }),
								"h-10 rounded-[6px] bg-[#0D9488] px-5 text-sm font-semibold text-white hover:bg-[#0F766E] dark:bg-[#14B8A6] dark:text-[#0F1419] dark:hover:bg-[#0D9488] dark:hover:text-white",
							)}
						>
							Open Canvas
							<ArrowRight className="size-4" aria-hidden />
						</Link>

						<a
							href="#workflow"
							className={cn(
								buttonVariants({ variant: "outline", size: "lg" }),
								"h-10 rounded-[6px] border-[#E2E5EA] bg-white px-4 text-sm font-medium text-[#0F1419] hover:bg-[#F4F5F7] dark:border-[#2A3140] dark:bg-[#1A1F26] dark:text-[#E8EAEF] dark:hover:bg-[#232933]",
							)}
						>
							See the workflow
							<ArrowDown className="size-4" aria-hidden />
						</a>
					</div>
				</div>

				<div className="lg:col-span-6">
					<BranchingTopologyDiagram />
				</div>
			</div>
		</section>
	);
}
