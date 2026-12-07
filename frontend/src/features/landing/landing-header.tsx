import { GitBranch } from "lucide-react";

import { ThemeToggle } from "#/components/theme-toggle.tsx";
import {
	LANDING_SECTION_LINKS,
	OpenCanvasLink,
} from "#/features/landing/landing-shared.tsx";

export function LandingHeader() {
	return (
		<header className="sticky top-0 z-30 border-b border-[#E2E5EA] bg-[#F4F5F7]/90 backdrop-blur-md dark:border-[#2A3140] dark:bg-[#12151A]/90">
			<div className="mx-auto flex max-w-[1120px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
				<a
					href="#top"
					className="flex items-center gap-2.5 text-[#0F1419] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] dark:text-[#E8EAEF] dark:focus-visible:ring-[#14B8A6]"
				>
					<span className="flex size-8 items-center justify-center rounded-[6px] border border-[#E2E5EA] bg-white text-[#0D9488] dark:border-[#2A3140] dark:bg-[#1A1F26] dark:text-[#14B8A6]">
						<GitBranch className="size-4" aria-hidden />
					</span>
					<span className="font-serif text-base font-semibold tracking-tight">
						Z Chat AI
					</span>
				</a>

				<nav
					aria-label="Landing sections"
					className="order-3 flex w-full items-center justify-between gap-4 border-t border-[#E2E5EA] pt-2 text-sm text-[#5C6B7A] md:order-2 md:w-auto md:justify-center md:gap-6 md:border-t-0 md:pt-0 dark:border-[#2A3140] dark:text-[#94A3B8]"
				>
					{LANDING_SECTION_LINKS.map((item) => (
						<a
							key={item.href}
							href={item.href}
							className="font-medium transition-colors duration-150 hover:text-[#0F1419] dark:hover:text-[#E8EAEF]"
						>
							{item.label}
						</a>
					))}
				</nav>

				<div className="order-2 flex items-center gap-2 md:order-3">
					<ThemeToggle />

					<OpenCanvasLink size="default" className="px-3.5" />
				</div>
			</div>
		</header>
	);
}
