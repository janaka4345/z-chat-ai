import { useQuery } from "@tanstack/react-query";

import { Button } from "#/components/ui/button.tsx";
import { AppShell } from "#/features/canvas/app-shell.tsx";
import { PrivateAlphaGate } from "#/features/canvas/private-alpha-gate.tsx";
import { ApiClientError, listThreads } from "#/lib/api-client.ts";
import { queryKeys } from "#/lib/query-keys.ts";

function BootstrapLoading() {
	return (
		<div
			className="flex h-dvh items-center justify-center bg-[#F4F5F7] font-sans text-[15px] text-[#5C6B7A] dark:bg-[#12151A] dark:text-[#94A3B8]"
			role="status"
			aria-busy="true"
			aria-label="Loading"
		>
			<div
				className="h-10 w-48 animate-pulse rounded-lg bg-[#E2E5EA] dark:bg-[#2A3140]"
				aria-hidden
			/>
		</div>
	);
}

/** Bootstrap gate: 404 → private-alpha page; 500/other errors → visible error banner; otherwise AppShell. */
export function CanvasHome() {
	const bootstrapQuery = useQuery({
		queryKey: [...queryKeys.threads, "bootstrap"],
		queryFn: listThreads,
		retry: false,
	});

	if (bootstrapQuery.isPending) {
		return <BootstrapLoading />;
	}

	if (
		bootstrapQuery.error instanceof ApiClientError &&
		bootstrapQuery.error.status === 404
	) {
		return <PrivateAlphaGate />;
	}

	if (bootstrapQuery.isError) {
		const errorMessage =
			bootstrapQuery.error instanceof Error &&
			bootstrapQuery.error.message.length > 0
				? bootstrapQuery.error.message
				: "Could not reach the server. Please try again.";

		return (
			<div
				role="alert"
				data-testid="bootstrap-error-banner"
				className="flex h-dvh flex-col items-center justify-center bg-[#F4F5F7] px-6 text-[#0F1419] dark:bg-[#12151A] dark:text-[#E8EAEF]"
			>
				<div className="w-full max-w-md rounded-[10px] border border-[#FECACA] bg-white p-6 shadow-sm dark:border-[#7F1D1D] dark:bg-[#1A1F26]">
					<p className="font-mono text-xs font-semibold uppercase tracking-[0.06em] text-[#B91C1C] dark:text-[#FCA5A5]">
						Connection error
					</p>
					<h1 className="mt-2 font-serif text-[22px] font-semibold leading-[1.25]">
						Couldn&apos;t load your workspace
					</h1>
					<p className="mt-2 text-[15px] leading-[1.5] text-[#5C6B7A] dark:text-[#94A3B8]">
						{errorMessage}
					</p>
					<div className="mt-5">
						<Button
							type="button"
							className="min-h-11 bg-[#0D9488] text-white hover:bg-[#0F766E] dark:bg-[#14B8A6] dark:text-[#0F1419]"
							onClick={() => void bootstrapQuery.refetch()}
						>
							Try again
						</Button>
					</div>
				</div>
			</div>
		);
	}

	return <AppShell />;
}
