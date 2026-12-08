import { Link } from "@tanstack/react-router";
import {
	Compass,
	FoldVertical,
	GitBranch,
	GitMerge,
	Radio,
} from "lucide-react";

import {
	LANDING_SECTION_LINKS,
	OpenCanvasLink,
} from "#/features/landing/landing-shared.tsx";
import { cn } from "#/lib/utils.ts";

const PROBLEM_CARDS = [
	{
		code: "01",
		title: "Messy threads",
		linearSymptom: "One side question derails the rest of your conversation.",
		spatialFix:
			"Forking keeps detours in their own window so Main stays focused.",
	},
	{
		code: "02",
		title: "Lost context",
		linearSymptom: "Good answers get buried dozens of messages up.",
		spatialFix:
			"Every branch stays attached to the exact message it came from.",
	},
	{
		code: "03",
		title: "Endless scrolling",
		linearSymptom: "A single long scroll hides how ideas connect.",
		spatialFix:
			"Side-by-side windows and collapse badges keep everything easy to scan.",
	},
] as const;

const CAPABILITIES = [
	{
		icon: GitBranch,
		tag: "FORK",
		title: "Branch from any reply",
		description:
			"Start a new chat window from any assistant message, keeping the context up to that point.",
	},
	{
		icon: Radio,
		tag: "STREAM",
		title: "Run branches side by side",
		description:
			"Ask follow-ups in parallel windows without waiting or losing your place.",
	},
	{
		icon: FoldVertical,
		tag: "COLLAPSE",
		title: "Hide finished branches",
		description:
			"Collapse side branches into a compact count badge and reopen them anytime.",
	},
	{
		icon: Compass,
		tag: "NAVIGATE",
		title: "Minimap & breadcrumbs",
		description:
			"See where you are in the tree and jump to any branch in one click.",
	},
	{
		icon: GitMerge,
		tag: "MERGE",
		title: "Merge takeaways back",
		description:
			"Send a clean summary from a child branch back into its parent thread.",
	},
] as const;

export function LandingProblemSection() {
	return (
		<section
			id="why-branching"
			className="border-b border-[#E2E5EA] py-14 sm:py-16 dark:border-[#2A3140]"
		>
			<div className="mx-auto max-w-[1120px] px-4 sm:px-6 lg:px-8">
				<div className="max-w-2xl">
					<p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0D9488] dark:text-[#14B8A6]">
						Why Branching
					</p>
					<h2 className="mt-2 font-serif text-2xl font-semibold tracking-tight text-[#0F1419] sm:text-3xl dark:text-[#E8EAEF]">
						Normal chat breaks down when one question leads to another.
					</h2>
					<p className="mt-3 text-sm leading-relaxed text-[#5C6B7A] sm:text-base dark:text-[#94A3B8]">
						Real thinking rarely moves in a straight line. A single chat box
						forces you to choose between losing your place or skipping side
						questions.
					</p>
				</div>

				<div className="mt-8 grid grid-cols-1 gap-4 lg:grid-cols-12">
					{PROBLEM_CARDS.map((card) => (
						<article
							key={card.code}
							className="flex flex-col justify-between rounded-[10px] border border-[#E2E5EA] bg-white p-5 lg:col-span-4 dark:border-[#2A3140] dark:bg-[#1A1F26]"
						>
							<div>
								<span className="font-mono text-xs font-semibold tabular-nums text-[#5C6B7A] dark:text-[#94A3B8]">
									{card.code}
								</span>
								<h3 className="mt-2 font-serif text-lg font-semibold text-[#0F1419] dark:text-[#E8EAEF]">
									{card.title}
								</h3>
								<p className="mt-2 text-sm leading-relaxed text-[#5C6B7A] dark:text-[#94A3B8]">
									{card.linearSymptom}
								</p>
							</div>
							<p className="mt-4 border-t border-[#E2E5EA] pt-3 text-xs leading-relaxed text-[#0F1419] dark:border-[#2A3140] dark:text-[#E8EAEF]">
								{card.spatialFix}
							</p>
						</article>
					))}
				</div>
			</div>
		</section>
	);
}

export function LandingCapabilitiesSection() {
	return (
		<section
			id="capabilities"
			className="border-b border-[#E2E5EA] py-14 sm:py-16 dark:border-[#2A3140]"
		>
			<div className="mx-auto max-w-[1120px] px-4 sm:px-6 lg:px-8">
				<div className="max-w-2xl">
					<p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0D9488] dark:text-[#14B8A6]">
						Capabilities
					</p>
					<h2 className="mt-2 font-serif text-2xl font-semibold tracking-tight text-[#0F1419] sm:text-3xl dark:text-[#E8EAEF]">
						Everything you need to think in branches.
					</h2>
				</div>

				<div className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-12">
					{CAPABILITIES.map((capability, index) => {
						const Icon = capability.icon;
						const spanClass = index < 3 ? "lg:col-span-4" : "lg:col-span-6";
						return (
							<article
								key={capability.title}
								className={cn(
									"rounded-[10px] border border-[#E2E5EA] bg-white p-5 dark:border-[#2A3140] dark:bg-[#1A1F26]",
									spanClass,
								)}
							>
								<div className="flex items-center justify-between">
									<span className="inline-flex size-8 items-center justify-center rounded-[6px] border border-[#E2E5EA] bg-[#F4F5F7] text-[#0D9488] dark:border-[#2A3140] dark:bg-[#12151A] dark:text-[#14B8A6]">
										<Icon className="size-4" aria-hidden />
									</span>
									<span className="font-mono text-[11px] font-medium tracking-wider text-[#5C6B7A] dark:text-[#94A3B8]">
										{capability.tag}
									</span>
								</div>
								<h3 className="mt-3.5 font-serif text-lg font-semibold text-[#0F1419] dark:text-[#E8EAEF]">
									{capability.title}
								</h3>
								<p className="mt-1.5 text-sm leading-relaxed text-[#5C6B7A] dark:text-[#94A3B8]">
									{capability.description}
								</p>
							</article>
						);
					})}
				</div>
			</div>
		</section>
	);
}

export function LandingFooterSection() {
	return (
		<>
			<section className="py-14 sm:py-16">
				<div className="mx-auto max-w-[1120px] px-4 sm:px-6 lg:px-8">
					<div className="flex flex-col items-start justify-between gap-6 rounded-[14px] border border-[#E2E5EA] bg-white p-6 sm:flex-row sm:items-center sm:p-8 dark:border-[#2A3140] dark:bg-[#1A1F26]">
						<div className="max-w-xl">
							<p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0D9488] dark:text-[#14B8A6]">
								Ready to explore
							</p>
							<h2 className="mt-2 font-serif text-2xl font-semibold tracking-tight text-[#0F1419] dark:text-[#E8EAEF]">
								Try your first branching chat.
							</h2>
							<p className="mt-2 text-sm text-[#5C6B7A] dark:text-[#94A3B8]">
								Open the canvas and start exploring side by side.
							</p>
						</div>

						<OpenCanvasLink size="lg" className="h-10 shrink-0 px-5 text-sm" />
					</div>
				</div>
			</section>

			<footer className="border-t border-[#E2E5EA] py-8 dark:border-[#2A3140]">
				<div className="mx-auto flex max-w-[1120px] flex-col items-start justify-between gap-4 px-4 text-xs text-[#5C6B7A] sm:flex-row sm:items-center sm:px-6 lg:px-8 dark:text-[#94A3B8]">
					<div className="flex items-center gap-2">
						<span className="font-serif text-sm font-semibold text-[#0F1419] dark:text-[#E8EAEF]">
							Z Chat AI
						</span>
					</div>

					<div className="flex flex-wrap items-center gap-5">
						{LANDING_SECTION_LINKS.map((item) => (
							<a
								key={item.href}
								href={item.href}
								className="transition-colors hover:text-[#0F1419] dark:hover:text-[#E8EAEF]"
							>
								{item.label}
							</a>
						))}
						<Link
							to="/canvas"
							className="font-medium text-[#0D9488] hover:underline dark:text-[#14B8A6]"
						>
							Open Canvas
						</Link>
					</div>
				</div>
			</footer>
		</>
	);
}
