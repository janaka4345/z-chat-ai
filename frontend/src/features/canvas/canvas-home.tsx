import { useQuery } from "@tanstack/react-query";

import { Button } from "#/components/ui/button.tsx";
import { AppShell } from "#/features/canvas/app-shell.tsx";
import { PrivateAlphaGate } from "#/features/canvas/private-alpha-gate.tsx";
import { ApiClientError, listThreads } from "#/lib/api-client.ts";
import { queryKeys } from "#/lib/query-keys.ts";

function BootstrapLoading() {
	return (
		<div
			className="flex h-dvh items-center justify-center bg-canvas-field font-sans text-[15px] text-canvas-muted"
			role="status"
			aria-busy="true"
			aria-label="Loading"
		>
			<div
				className="h-10 w-48 animate-pulse rounded-lg bg-canvas-border"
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
				className="flex h-dvh flex-col items-center justify-center bg-canvas-field px-6 text-canvas-text"
			>
				<div className="w-full max-w-md rounded-[10px] border border-destructive/40 bg-canvas-surface p-6 shadow-sm">
					<p className="font-mono text-xs font-semibold uppercase tracking-[0.06em] text-destructive">
						Connection error
					</p>
					<h1 className="mt-2 font-serif text-[22px] font-semibold leading-[1.25]">
						Couldn&apos;t load your workspace
					</h1>
					<p className="mt-2 text-[15px] leading-[1.5] text-canvas-muted">
						{errorMessage}
					</p>
					<div className="mt-5">
						<Button
							type="button"
							className="min-h-11 bg-canvas-accent text-primary-foreground hover:bg-canvas-accent-hover"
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
