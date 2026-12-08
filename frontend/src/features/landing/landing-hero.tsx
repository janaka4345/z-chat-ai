import { ArrowDown } from "lucide-react";

import { buttonVariants } from "#/components/ui/button.tsx";
import { HeroMiniCanvas } from "#/features/landing/hero-mini-canvas.tsx";
import { OpenCanvasLink } from "#/features/landing/landing-shared.tsx";
import { cn } from "#/lib/utils.ts";

export function LandingHero() {
	return (
		<section className="border-b border-[#E2E5EA] py-12 sm:py-16 dark:border-[#2A3140]">
			<div className="mx-auto max-w-[1120px] px-4 sm:px-6 lg:px-8">
				<div className="mx-auto max-w-2xl text-center">
					<p className="inline-flex items-center gap-2 rounded-full border border-[#E2E5EA] bg-white px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-wider text-[#5C6B7A] dark:border-[#2A3140] dark:bg-[#1A1F26] dark:text-[#94A3B8]">
						<span className="size-1.5 rounded-full bg-[#0D9488] dark:bg-[#14B8A6]" />
						Branching Chat Canvas
					</p>

					<h1 className="mt-5 font-serif text-3xl font-semibold leading-[1.12] tracking-tight text-[#0F1419] sm:text-4xl lg:text-[42px] dark:text-[#E8EAEF]">
						Z Chat AI — explore side questions without losing your main thread.
					</h1>

					<p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-[#5C6B7A] sm:text-[17px] dark:text-[#94A3B8]">
						Fork any reply into its own chat window, compare paths side by side,
						and merge the answer back when you&apos;re done.
					</p>

					<div className="mt-7 flex flex-wrap items-center justify-center gap-3">
						<OpenCanvasLink size="lg" className="h-10 px-5 text-sm" />

						<a
							href="#workflow"
							className={cn(
								buttonVariants({ variant: "outline", size: "lg" }),
								"h-10 rounded-[6px] border-[#E2E5EA] bg-white px-4 text-sm font-medium text-[#0F1419] hover:bg-[#F4F5F7] dark:border-[#2A3140] dark:bg-[#1A1F26] dark:text-[#E8EAEF] dark:hover:bg-[#232933]",
							)}
						>
							See how it works
							<ArrowDown className="size-4" aria-hidden />
						</a>
					</div>
				</div>

				<div className="mt-10">
					<HeroMiniCanvas />
				</div>
			</div>
		</section>
	);
}
