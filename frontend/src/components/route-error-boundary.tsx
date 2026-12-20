import type { ErrorComponentProps } from "@tanstack/react-router";

import { Button } from "#/components/ui/button.tsx";

export function RouteErrorBoundary({ error, reset }: ErrorComponentProps) {
	const message =
		error instanceof Error && error.message.length > 0
			? error.message
			: "An unexpected error occurred while rendering this view.";

	return (
		<div
			role="alert"
			data-testid="route-error-boundary"
			className="flex min-h-dvh flex-col items-center justify-center bg-[#F4F5F7] px-6 py-12 text-[#0F1419] dark:bg-[#12151A] dark:text-[#E8EAEF]"
		>
			<div className="w-full max-w-md rounded-[10px] border border-[#E2E5EA] bg-white p-6 shadow-sm dark:border-[#2A3140] dark:bg-[#1A1F26]">
				<p className="font-mono text-xs font-semibold uppercase tracking-[0.06em] text-[#B91C1C] dark:text-[#FCA5A5]">
					Something went wrong
				</p>
				<h1 className="mt-2 font-serif text-[22px] font-semibold leading-[1.25]">
					Unable to display this page
				</h1>
				<p className="mt-2 text-[15px] leading-[1.5] text-[#5C6B7A] dark:text-[#94A3B8]">
					{message}
				</p>
				<div className="mt-5 flex flex-wrap items-center gap-3">
					<Button
						type="button"
						className="min-h-11 bg-[#0D9488] text-white hover:bg-[#0F766E] dark:bg-[#14B8A6] dark:text-[#0F1419]"
						onClick={() => reset()}
					>
						Try again
					</Button>
					<a
						href="/"
						className="inline-flex min-h-11 items-center rounded-[6px] border border-[#E2E5EA] px-4 text-[14px] font-semibold text-[#0F1419] transition-colors hover:bg-[#F4F5F7] dark:border-[#2A3140] dark:text-[#E8EAEF] dark:hover:bg-[#12151A]"
					>
						Go home
					</a>
				</div>
			</div>
		</div>
	);
}
