import { Link } from "@tanstack/react-router";
import { ArrowRight, GitBranch, Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

import { buttonVariants } from "#/components/ui/button.tsx";
import { cn } from "#/lib/utils.ts";

const NAV_LINKS = [
	{ href: "#why-branching", label: "Why Branching" },
	{ href: "#workflow", label: "Workflow" },
	{ href: "#capabilities", label: "Capabilities" },
] as const;

export function LandingHeader() {
	const { resolvedTheme, setTheme } = useTheme();
	const [mounted, setMounted] = useState(false);

	useEffect(() => {
		setMounted(true);
	}, []);

	const isDark = mounted && resolvedTheme === "dark";

	const handleToggleTheme = () => {
		setTheme(isDark ? "light" : "dark");
	};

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
						Branching Chat Canvas
					</span>
					<span className="hidden rounded-[6px] border border-[#E2E5EA] bg-white px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#5C6B7A] sm:inline-block dark:border-[#2A3140] dark:bg-[#1A1F26] dark:text-[#94A3B8]">
						z-chat-ai
					</span>
				</a>

				<nav
					aria-label="Landing sections"
					className="order-3 flex w-full items-center justify-between gap-4 border-t border-[#E2E5EA] pt-2 text-sm text-[#5C6B7A] md:order-2 md:w-auto md:justify-center md:gap-6 md:border-t-0 md:pt-0 dark:border-[#2A3140] dark:text-[#94A3B8]"
				>
					{NAV_LINKS.map((item) => (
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
					<button
						type="button"
						onClick={handleToggleTheme}
						aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
						className="inline-flex size-8 items-center justify-center rounded-[6px] border border-[#E2E5EA] bg-white text-[#5C6B7A] transition-colors duration-150 hover:text-[#0F1419] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] dark:border-[#2A3140] dark:bg-[#1A1F26] dark:text-[#94A3B8] dark:hover:text-[#E8EAEF] dark:focus-visible:ring-[#14B8A6]"
					>
						{isDark ? (
							<Sun className="size-4" aria-hidden />
						) : (
							<Moon className="size-4" aria-hidden />
						)}
					</button>

					<Link
						to="/canvas"
						className={cn(
							buttonVariants({ size: "default" }),
							"rounded-[6px] bg-[#0D9488] px-3.5 text-white hover:bg-[#0F766E] dark:bg-[#14B8A6] dark:text-[#0F1419] dark:hover:bg-[#0D9488] dark:hover:text-white",
						)}
					>
						Open Canvas
						<ArrowRight className="size-3.5" aria-hidden />
					</Link>
				</div>
			</div>
		</header>
	);
}
