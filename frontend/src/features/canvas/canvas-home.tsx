import { useQuery } from "@tanstack/react-query";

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

/** Bootstrap gate: 404 on thread list → private-alpha page; otherwise AppShell. */
export function CanvasHome() {
	const bootstrapQuery = useQuery({
		queryKey: [...queryKeys.threads, "bootstrap"],
		queryFn: listThreads,
		retry: (_failureCount, error) => {
			if (error instanceof ApiClientError && error.status === 404) {
				return false;
			}
			return false;
		},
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

	return <AppShell />;
}
