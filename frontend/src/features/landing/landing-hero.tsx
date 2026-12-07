import { ArrowDown } from "lucide-react";

import { buttonVariants } from "#/components/ui/button.tsx";
import { HeroMiniCanvas } from "#/features/landing/hero-mini-canvas.tsx";
import { OpenCanvasLink } from "#/features/landing/landing-shared.tsx";
import { cn } from "#/lib/utils.ts";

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
						Z Chat AI — a branching chat canvas for deep technical exploration.
					</h1>

					<p className="mt-4 max-w-xl text-base leading-relaxed text-[#5C6B7A] sm:text-[17px] dark:text-[#94A3B8]">
						Turn linear AI conversations into a navigable spatial topology. Fork
						tangents without polluting your main thread, stream sibling branches
						side by side, and merge verified insights back when you are ready.
					</p>

					<div className="mt-7 flex flex-wrap items-center gap-3">
						<OpenCanvasLink size="lg" className="h-10 px-5 text-sm" />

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
					<HeroMiniCanvas />
				</div>
			</div>
		</section>
	);
}
