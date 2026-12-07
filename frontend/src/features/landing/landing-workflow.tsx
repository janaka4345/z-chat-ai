import { Play } from "lucide-react";
import { useState } from "react";

import { cn } from "#/lib/utils.ts";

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

export function LandingWorkflowSection() {
	const [videoReady, setVideoReady] = useState(false);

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
									onLoadedData={() => setVideoReady(true)}
									onError={() => setVideoReady(false)}
									className={cn(
										"h-full w-full object-cover",
										!videoReady && "pointer-events-none opacity-0",
									)}
								>
									<source
										src="/demo-workflow.mp4"
										type="video/mp4"
										onError={() => setVideoReady(false)}
									/>
									<track kind="captions" label="English captions" />
								</video>

								{!videoReady ? (
									<div className="absolute inset-0 flex h-full w-full flex-col items-center justify-center p-6 text-center">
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
