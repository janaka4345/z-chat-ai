import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import {
	ApiClientError,
	type BranchSummary,
	streamBranchMessage,
	type ThreadSummary,
} from "#/lib/api-client.ts";
import { queryKeys } from "#/lib/query-keys.ts";

export type BranchStreamState = {
	isStreaming: boolean;
	streamingText: string;
	streamWarning: string | null;
	streamError: string | null;
};

export const IDLE_BRANCH_STREAM_STATE: BranchStreamState = Object.freeze({
	isStreaming: false,
	streamingText: "",
	streamWarning: null,
	streamError: null,
});

function formatStreamPayload(
	payload: Record<string, unknown> | null | undefined,
	fallback: string,
): string | null {
	if (payload === null || payload === undefined) {
		return null;
	}
	if (typeof payload.message === "string") {
		return payload.message;
	}
	if (typeof payload.summary === "string") {
		return payload.summary;
	}
	return fallback;
}

function formatStreamWarning(
	warning: Record<string, unknown> | null | undefined,
): string | null {
	return formatStreamPayload(warning, "Context was summarized for this reply.");
}

function formatStreamError(
	error: Record<string, unknown> | null | undefined,
): string | null {
	return formatStreamPayload(
		error,
		"The assistant reply could not be completed.",
	);
}

/**
 * Per-branch concurrent stream manager scoped to a canvas thread.
 * Switching active branch, dragging windows, or panning nodes out of the viewport
 * never aborts in-progress streams; each branch tracks its own streaming text,
 * warning, error, and duplicate-send guard independently.
 */
export function useBranchStreamManager(threadId: string | undefined) {
	const queryClient = useQueryClient();
	const [streamsByBranch, setStreamsByBranch] = useState<
		ReadonlyMap<number, BranchStreamState>
	>(() => new Map());
	const controllersRef = useRef<Map<number, AbortController>>(new Map());
	const prevThreadIdRef = useRef<string | undefined>(threadId);

	const abortAllStreams = useCallback(() => {
		for (const controller of controllersRef.current.values()) {
			controller.abort();
		}
		controllersRef.current.clear();
	}, []);

	useEffect(() => {
		if (prevThreadIdRef.current !== threadId) {
			prevThreadIdRef.current = threadId;
			abortAllStreams();
			setStreamsByBranch(new Map());
		}
	}, [threadId, abortAllStreams]);

	useEffect(() => {
		return () => {
			abortAllStreams();
		};
	}, [abortAllStreams]);

	const updateBranchState = useCallback(
		(
			branchId: number,
			updater: (prev: BranchStreamState) => BranchStreamState,
		) => {
			setStreamsByBranch((prev) => {
				const current = prev.get(branchId) ?? IDLE_BRANCH_STREAM_STATE;
				const nextState = updater(current);
				const next = new Map(prev);
				next.set(branchId, nextState);
				return next;
			});
		},
		[],
	);

	const invalidateBranches = useCallback(() => {
		if (threadId !== undefined) {
			return queryClient.invalidateQueries({
				queryKey: queryKeys.branches(threadId),
			});
		}
		return Promise.resolve();
	}, [queryClient, threadId]);

	const sendBranchMessage = useCallback(
		async (branchId: number, content: string) => {
			const trimmed = content.trim();
			if (trimmed.length === 0) {
				return;
			}
			// Guard against duplicate sends while a stream is already active on this branch
			if (controllersRef.current.has(branchId)) {
				return;
			}

			const abortController = new AbortController();
			controllersRef.current.set(branchId, abortController);

			updateBranchState(branchId, () => ({
				isStreaming: true,
				streamingText: "",
				streamWarning: null,
				streamError: null,
			}));

			void invalidateBranches();

			try {
				for await (const event of streamBranchMessage(branchId, trimmed, {
					signal: abortController.signal,
				})) {
					if (abortController.signal.aborted) {
						return;
					}
					if (event.type === "token") {
						updateBranchState(branchId, (prev) => ({
							...prev,
							streamingText: prev.streamingText + event.delta,
						}));
					} else if (event.type === "done") {
						const errorText = formatStreamError(event.error);
						const warningText = formatStreamWarning(event.warning);
						if (errorText !== null || warningText !== null) {
							updateBranchState(branchId, (prev) => ({
								...prev,
								...(errorText !== null ? { streamError: errorText } : {}),
								...(warningText !== null ? { streamWarning: warningText } : {}),
							}));
						}
						if (
							event.branch_title !== null &&
							event.branch_title !== undefined &&
							threadId !== undefined
						) {
							const nextBranchTitle = event.branch_title;
							queryClient.setQueryData<BranchSummary[]>(
								queryKeys.branches(threadId),
								(prev) =>
									prev?.map((branch) =>
										branch.id === branchId
											? { ...branch, title: nextBranchTitle }
											: branch,
									),
							);
						}
						if (
							event.thread_title !== null &&
							event.thread_title !== undefined &&
							threadId !== undefined
						) {
							const nextThreadTitle = event.thread_title;
							queryClient.setQueryData<ThreadSummary[]>(
								queryKeys.threads,
								(prev) =>
									prev?.map((thread) =>
										thread.id === threadId
											? { ...thread, title: nextThreadTitle }
											: thread,
									),
							);
						}
						await queryClient.invalidateQueries({
							queryKey: queryKeys.messages(branchId),
						});
						await invalidateBranches();
						if (
							event.thread_title !== null &&
							event.thread_title !== undefined
						) {
							await queryClient.invalidateQueries({
								queryKey: queryKeys.threads,
							});
						}
					}
				}
			} catch (error) {
				if (abortController.signal.aborted) {
					return;
				}
				const message =
					error instanceof ApiClientError
						? error.message
						: "Could not send message";
				updateBranchState(branchId, (prev) => ({
					...prev,
					streamError: message,
				}));
				toast.error(message);
				void invalidateBranches();
			} finally {
				if (controllersRef.current.get(branchId) === abortController) {
					controllersRef.current.delete(branchId);
				}
				if (!abortController.signal.aborted) {
					updateBranchState(branchId, (prev) => ({
						...prev,
						isStreaming: false,
						streamingText: "",
					}));
					void invalidateBranches();
				}
			}
		},
		[invalidateBranches, queryClient, updateBranchState],
	);

	return {
		streamsByBranch,
		sendBranchMessage,
	};
}
