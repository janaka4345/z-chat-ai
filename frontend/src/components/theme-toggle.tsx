import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

import { cn } from "#/lib/utils.ts";

export interface ThemeToggleProps {
	className?: string;
}

/** Light/dark mode toggle backed by next-themes (persists across routes). */
export function ThemeToggle({ className }: ThemeToggleProps) {
	const { resolvedTheme, setTheme } = useTheme();
	const [mounted, setMounted] = useState(false);

	useEffect(() => {
		setMounted(true);
	}, []);

	const isDark = mounted && resolvedTheme === "dark";

	return (
		<button
			type="button"
			onClick={() => setTheme(isDark ? "light" : "dark")}
			aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
			className={cn(
				"inline-flex size-8 items-center justify-center rounded-[6px] border border-[#E2E5EA] bg-white text-[#5C6B7A] transition-colors duration-150 hover:text-[#0F1419] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] dark:border-[#2A3140] dark:bg-[#1A1F26] dark:text-[#94A3B8] dark:hover:text-[#E8EAEF] dark:focus-visible:ring-[#14B8A6]",
				className,
			)}
		>
			{isDark ? (
				<Sun className="size-4" aria-hidden />
			) : (
				<Moon className="size-4" aria-hidden />
			)}
		</button>
	);
}
