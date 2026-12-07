import { Link } from "@tanstack/react-router";
import type { VariantProps } from "class-variance-authority";
import { ArrowRight } from "lucide-react";

import { buttonVariants } from "#/components/ui/button.tsx";
import { cn } from "#/lib/utils.ts";

export const LANDING_SECTION_LINKS = [
	{ href: "#why-branching", label: "Why Branching" },
	{ href: "#workflow", label: "Workflow" },
	{ href: "#capabilities", label: "Capabilities" },
] as const;

export interface OpenCanvasLinkProps {
	size?: VariantProps<typeof buttonVariants>["size"];
	className?: string;
}

export function OpenCanvasLink({
	size = "lg",
	className,
}: OpenCanvasLinkProps) {
	return (
		<Link
			to="/canvas"
			className={cn(
				buttonVariants({ size }),
				"rounded-[6px] bg-[#0D9488] font-semibold text-white hover:bg-[#0F766E] dark:bg-[#14B8A6] dark:text-[#0F1419] dark:hover:bg-[#0D9488] dark:hover:text-white",
				className,
			)}
		>
			Open Canvas
			<ArrowRight className="size-4" aria-hidden />
		</Link>
	);
}
