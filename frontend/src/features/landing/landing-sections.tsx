import { Link } from "@tanstack/react-router";
import {
	ArrowRight,
	Compass,
	FoldVertical,
	GitBranch,
	GitMerge,
	Play,
	Radio,
} from "lucide-react";
import { useState } from "react";

import { buttonVariants } from "#/components/ui/button.tsx";
import { cn } from "#/lib/utils.ts";

const PROBLEM_CARDS = [
	{
		code: "01",
		title: "Context Pollution",
		linearSymptom: "One off-topic question shifts every subsequent reply.",
		spatialFix:
			"Forking isolates experimental detours so the parent thread keeps a clean, focused context window.",
	},
	{
		code: "02",
		title: "Buried Tangents",
		linearSymptom:
			"Follow-up insights get trapped dozens of turns above your current prompt.",
		spatialFix:
			"Every tangent lives as an explicit node anchored to the exact message where the question arose.",
	},
	{
		code: "03",
		title: "Scroll Fatigue",
		linearSymptom:
			"A single vertical transcript hides how sub-questions relate to your main goal.",
		spatialFix:
			"Spatial edges, breadcrumbs, and collapsible subtrees keep the full shape of your research visible.",
	},
] as const;

const WORKFLOW_STEPS = [
	{
		step: "01",
		title: "Start a thread",
		detail:
			"Open a root conversation on Postgres MVCC & Vacuum to establish your baseline mental model.",
	},
	{
		step: "02",
		title: "Fork a detour",
		detail:
			"Branch from a specific assistant response into #detour-01 to unpack xmin/xmax tuple visibility without derailing #main.",
	},
	{
		step: "03",
		title: "Navigate & collapse subtrees",
		detail:
			"Collapse settled branches behind compact count badges and re-orient quickly with the minimap and breadcrumbs.",
	},
	{
		step: "04",
		title: "Merge insights back",
		detail:
			"Append a distilled merge block back to #main so your primary thread retains the takeaway without the detour noise.",
	},
] as const;

const CAPABILITIES = [
	{
		icon: GitBranch,
		tag: "INHERITANCE",
		title: "Fork & Inheritance",
		description:
			"Create a child branch from any completed assistant message while inheriting context cleanly up to that fork point.",
	},
	{
		icon: Radio,
		tag: "CONCURRENCY",
		title: "Concurrent Per-Branch Streaming",
		description:
			"Stream responses independently on separate branches without aborting active work when you switch focus or pan.",
	},
	{
		icon: FoldVertical,
		tag: "HIERARCHY",
		title: "Two-Way Subtree Collapse",
		description:
			"Collapse deep or finished subtrees into compact count badges and re-expand them with preserved relative layout.",
	},
	{
		icon: Compass,
		tag: "ORIENTATION",
		title: "Minimap & Breadcrumbs",
		description:
			"Track your depth from root to active leaf and jump across branches cleanly on an unconstrained infinite canvas.",
	},
	{
		icon: GitMerge,
		tag: "SYNTHESIS",
		title: "Append-Only Merge",
		description:
			"Bring verified conclusions back into the parent thread as an immutable, amber-cued merge block.",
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
						Linear chat breaks down when learning gets non-linear.
					</h2>
					<p className="mt-3 text-sm leading-relaxed text-[#5C6B7A] sm:text-base dark:text-[#94A3B8]">
						Deep technical study rarely moves in a straight line. A single
						vertical chat log forces you to choose between losing your place or
						skipping important side questions.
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

export function LandingWorkflowSection() {
	const [videoUnavailable, setVideoUnavailable] = useState(false);

	return (
		<section
			id="workflow"
			className="border-b border-[#E2E5EA] py-14 sm:py-16 dark:border-[#2A3140]"
		>
			<div className="mx-auto max-w-[1120px] px-4 sm:px-6 lg:px-8">
				<div className="max-w-2xl">
					<p className="font-mono text-xs font-semibold uppercase tracking-wider text-[#0D9488] dark:text-[#14B8A6]">
						Workflow
					</p>
					<h2 className="mt-2 font-serif text-2xl font-semibold tracking-tight text-[#0F1419] sm:text-3xl dark:text-[#E8EAEF]">
						How a Postgres MVCC &amp; Vacuum deep-dive unfolds.
					</h2>
					<p className="mt-3 text-sm leading-relaxed text-[#5C6B7A] sm:text-base dark:text-[#94A3B8]">
						Follow one end-to-end session from initial question to parallel
						detours, subtree collapse, and final merge back.
					</p>
				</div>

				<div className="mt-8 grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
					<div className="lg:col-span-7">
						<div className="overflow-hidden rounded-[14px] border border-[#E2E5EA] bg-white dark:border-[#2A3140] dark:bg-[#1A1F26]">
							<div className="flex items-center justify-between border-b border-[#E2E5EA] px-4 py-2.5 dark:border-[#2A3140]">
								<span className="font-mono text-xs font-medium text-[#5C6B7A] dark:text-[#94A3B8]">
									demo-workflow.mp4
								</span>
								<span className="rounded-full border border-[#E2E5EA] bg-[#F4F5F7] px-2 py-0.5 font-mono text-[11px] tabular-nums text-[#5C6B7A] dark:border-[#2A3140] dark:bg-[#12151A] dark:text-[#94A3B8]">
									4-step walkthrough
								</span>
							</div>

							<div className="relative aspect-video w-full bg-[#F4F5F7] dark:bg-[#12151A]">
								<video
									controls
									playsInline
									preload="metadata"
									onError={() => setVideoUnavailable(true)}
									onLoadedData={() => setVideoUnavailable(false)}
									className={cn(
										"h-full w-full object-cover",
										videoUnavailable && "hidden",
									)}
								>
									<source src="/demo-workflow.mp4" type="video/mp4" />
									<track kind="captions" label="English captions" />
								</video>

								{videoUnavailable ? (
									<div className="flex h-full w-full flex-col items-center justify-center p-6 text-center">
										<div className="flex size-11 items-center justify-center rounded-full border border-[#E2E5EA] bg-white text-[#0D9488] dark:border-[#2A3140] dark:bg-[#1A1F26] dark:text-[#14B8A6]">
											<Play className="size-5" aria-hidden />
										</div>
										<p className="mt-3 font-serif text-base font-semibold text-[#0F1419] dark:text-[#E8EAEF]">
											Walkthrough recording
										</p>
										<p className="mt-1 max-w-sm text-xs leading-relaxed text-[#5C6B7A] dark:text-[#94A3B8]">
											Poster preview active. Drop{" "}
											<code className="font-mono text-[#0F1419] dark:text-[#E8EAEF]">
												/demo-workflow.mp4
											</code>{" "}
											into public assets to play the recorded Postgres MVCC
											&amp; Vacuum session here.
										</p>
									</div>
								) : null}
							</div>
						</div>
					</div>

					<ol className="space-y-3 lg:col-span-5">
						{WORKFLOW_STEPS.map((item) => (
							<li
								key={item.step}
								className="rounded-[10px] border border-[#E2E5EA] bg-white p-4 dark:border-[#2A3140] dark:bg-[#1A1F26]"
							>
								<div className="flex items-baseline gap-2.5">
									<span className="font-mono text-xs font-semibold tabular-nums text-[#0D9488] dark:text-[#14B8A6]">
										{item.step}
									</span>
									<h3 className="font-serif text-base font-semibold text-[#0F1419] dark:text-[#E8EAEF]">
										{item.title}
									</h3>
								</div>
								<p className="mt-1.5 text-sm leading-relaxed text-[#5C6B7A] dark:text-[#94A3B8]">
									{item.detail}
								</p>
							</li>
						))}
					</ol>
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
						Built for spatial orientation at branch scale.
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
								Start your first branching research thread.
							</h2>
							<p className="mt-2 text-sm text-[#5C6B7A] dark:text-[#94A3B8]">
								No waitlist or account setup required. Open the workspace and
								map your next deep-dive.
							</p>
						</div>

						<Link
							to="/canvas"
							className={cn(
								buttonVariants({ size: "lg" }),
								"h-10 shrink-0 rounded-[6px] bg-[#0D9488] px-5 text-sm font-semibold text-white hover:bg-[#0F766E] dark:bg-[#14B8A6] dark:text-[#0F1419] dark:hover:bg-[#0D9488] dark:hover:text-white",
							)}
						>
							Open Canvas
							<ArrowRight className="size-4" aria-hidden />
						</Link>
					</div>
				</div>
			</section>

			<footer className="border-t border-[#E2E5EA] py-8 dark:border-[#2A3140]">
				<div className="mx-auto flex max-w-[1120px] flex-col items-start justify-between gap-4 px-4 text-xs text-[#5C6B7A] sm:flex-row sm:items-center sm:px-6 lg:px-8 dark:text-[#94A3B8]">
					<div className="flex items-center gap-2">
						<span className="font-serif text-sm font-semibold text-[#0F1419] dark:text-[#E8EAEF]">
							Branching Chat Canvas
						</span>
						<span className="font-mono text-[11px]">z-chat-ai</span>
					</div>

					<div className="flex flex-wrap items-center gap-5">
						<a
							href="#why-branching"
							className="transition-colors hover:text-[#0F1419] dark:hover:text-[#E8EAEF]"
						>
							Why Branching
						</a>
						<a
							href="#workflow"
							className="transition-colors hover:text-[#0F1419] dark:hover:text-[#E8EAEF]"
						>
							Workflow
						</a>
						<a
							href="#capabilities"
							className="transition-colors hover:text-[#0F1419] dark:hover:text-[#E8EAEF]"
						>
							Capabilities
						</a>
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
