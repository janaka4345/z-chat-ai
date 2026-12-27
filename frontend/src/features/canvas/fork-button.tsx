import { useMutation, useQueryClient } from "@tanstack/react-query";
import { GitForkIcon, Loader2Icon, LockIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "#/components/ui/button.tsx";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "#/components/ui/tooltip.tsx";
import type { useActiveBranch } from "#/features/canvas/hooks/use-active-branch.ts";
import {
	ApiClientError,
	type BranchSummary,
	type ForkRequestBody,
	forkBranch,
} from "#/lib/api-client.ts";
import { queryKeys } from "#/lib/query-keys.ts";
import { cn } from "#/lib/utils.ts";

export type ForkSuccessPayload = {
	branch: BranchSummary;
	parentBranchId: number;
	sourceMessageId: string;
};

type ForkButtonProps = {
	branchId: number;
	threadId: string;
	sourceMessageId: string;
	isStreaming: boolean;
	setActiveBranchId: ReturnType<typeof useActiveBranch>["setActiveBranchId"];
	onSuccess?: (payload: ForkSuccessPayload) => void;
};

export function ForkButton({
	branchId,
	threadId,
	sourceMessageId,
	isStreaming,
	setActiveBranchId,
	onSuccess,
}: ForkButtonProps) {
	const queryClient = useQueryClient();

	const mutation = useMutation({
		mutationFn: (body: ForkRequestBody) => forkBranch(branchId, body),
		onSuccess: (result) => {
			onSuccess?.({
				branch: result.branch,
				parentBranchId: branchId,
				sourceMessageId,
			});
			setActiveBranchId(result.branch.id);
			void queryClient.invalidateQueries({
				queryKey: queryKeys.branches(threadId),
			});
			void queryClient.invalidateQueries({
				queryKey: queryKeys.messages(branchId),
			});
		},
		onError: (error: Error) => {
			if (!(error instanceof ApiClientError) || error.status !== 409) {
				toast.error(error.message || "Could not fork branch");
				return;
			}
			const body = error.body;
			if (
				typeof body === "object" &&
				body !== null &&
				"code" in body &&
				(body as { code: unknown }).code === "STREAM_LOCK_ACTIVE"
			) {
				const envelope = body as {
					message?: unknown;
					details?: { hint?: unknown };
				};
				const message =
					typeof envelope.message === "string"
						? envelope.message
						: "Cannot modify branch while stream is active";
				const hint =
					typeof envelope.details?.hint === "string"
						? envelope.details.hint
						: "Wait for the assistant to finish, then try again.";
				toast.error(`${message} ${hint}`);
				return;
			}
			toast.error(error.message);
		},
	});

	const disabled = isStreaming || mutation.isPending;
	const tooltipText =
		disabled && isStreaming
			? "Finish the current response before forking"
			: "Fork this reply into a new branch";

	const forkButton = (
		<Button
			type="button"
			size="icon-sm"
			variant="ghost"
			aria-label="Fork this reply into a new branch"
			title={tooltipText}
			disabled={disabled}
			data-stream-locked={isStreaming ? "true" : "false"}
			className={cn(
				"opacity-0 transition-opacity [@media(pointer:coarse)]:opacity-70 group-hover/bubble:opacity-100 group-focus-within/bubble:opacity-100",
				(mutation.isPending || isStreaming) && "opacity-100",
			)}
			onClick={() => {
				mutation.mutate({
					source_message_id: sourceMessageId,
					client_request_id: crypto.randomUUID(),
				});
			}}
		>
			{mutation.isPending ? (
				<Loader2Icon className="size-4 animate-spin" aria-hidden />
			) : isStreaming ? (
				<LockIcon className="size-3.5 text-muted-foreground" aria-hidden />
			) : (
				<GitForkIcon className="size-4" aria-hidden />
			)}
			<span className="sr-only">Fork this reply into a new branch</span>
		</Button>
	);

	return (
		<TooltipProvider>
			<Tooltip>
				<TooltipTrigger render={forkButton} />
				<TooltipContent>
					<p>{tooltipText}</p>
				</TooltipContent>
			</Tooltip>
		</TooltipProvider>
	);
}
