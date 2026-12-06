import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";

import {
	buildBranchDisplaySegments,
	type DisplaySegment,
	type ForkOriginInfo,
	getChildrenByForkMessage,
	getForkOriginInfo,
} from "#/features/canvas/chat/lib/branch-display.ts";
import { type BranchSummary, listBranchMessages } from "#/lib/api-client.ts";
import { queryKeys } from "#/lib/query-keys.ts";

export { getChildrenByForkMessage };

export function buildAncestorChain(
	branchId: number,
	branches: readonly BranchSummary[],
): number[] {
	const chain: number[] = [];
	let currentId: number | null = branchId;

	while (currentId !== null) {
		const branch = branches.find((item) => item.id === currentId);
		if (branch === undefined) {
			break;
		}
		chain.unshift(currentId);
		currentId = branch.parent_branch_id;
	}

	return chain;
}

function isInActiveAncestorChain(
	branchId: number,
	activeBranchId: number | undefined,
	branches: readonly BranchSummary[],
): boolean {
	if (activeBranchId === undefined) {
		return false;
	}
	return buildAncestorChain(activeBranchId, branches).includes(branchId);
}

/** Prefetch messages for the active branch ancestor chain (D-01). */
export function useActiveBranchAncestorPrefetch(
	activeBranchId: number | undefined,
	branches: readonly BranchSummary[],
): void {
	const queryClient = useQueryClient();

	useEffect(() => {
		if (activeBranchId === undefined) {
			return;
		}

		const chain = buildAncestorChain(activeBranchId, branches);
		for (const id of chain) {
			void queryClient.prefetchQuery({
				queryKey: queryKeys.messages(id),
				queryFn: () => listBranchMessages(id),
			});
		}
	}, [activeBranchId, branches, queryClient]);
}

export type UseBranchMessageSegmentsOptions = {
	threadId?: string;
	branchId: number;
	branches: readonly BranchSummary[];
	activeBranchId?: number;
	enabled: boolean;
};

export type UseBranchMessageSegmentsResult = {
	segments: DisplaySegment[];
	forkOrigin: ForkOriginInfo | null;
	isLoading: boolean;
	isError: boolean;
	refetch: () => void;
	childrenByForkMessage: Map<string, number[]>;
};

export function useBranchMessageSegments({
	branchId,
	branches,
	activeBranchId,
	enabled,
}: UseBranchMessageSegmentsOptions): UseBranchMessageSegmentsResult {
	const branch = useMemo(
		() => branches.find((item) => item.id === branchId),
		[branchId, branches],
	);
	const parentBranchId = branch?.parent_branch_id ?? null;

	const queryEnabled =
		enabled || isInActiveAncestorChain(branchId, activeBranchId, branches);

	const ownMessagesQuery = useQuery({
		queryKey: queryKeys.messages(branchId),
		queryFn: () => listBranchMessages(branchId),
		enabled: queryEnabled,
	});

	const parentMessagesQuery = useQuery({
		queryKey: queryKeys.messages(parentBranchId ?? 0),
		queryFn: () => listBranchMessages(parentBranchId!),
		enabled: queryEnabled && parentBranchId !== null,
	});

	const segments = useMemo(
		() =>
			buildBranchDisplaySegments(
				branchId,
				branches,
				ownMessagesQuery.data ?? [],
			),
		[branchId, branches, ownMessagesQuery.data],
	);

	const forkOrigin = useMemo(
		() => getForkOriginInfo(branchId, branches, parentMessagesQuery.data ?? []),
		[branchId, branches, parentMessagesQuery.data],
	);

	const childrenByForkMessage = useMemo(
		() => getChildrenByForkMessage(branches),
		[branches],
	);

	const refetch = () => {
		void ownMessagesQuery.refetch();
		if (parentBranchId !== null) {
			void parentMessagesQuery.refetch();
		}
	};

	return {
		segments,
		forkOrigin,
		isLoading: ownMessagesQuery.isLoading,
		isError: ownMessagesQuery.isError,
		refetch,
		childrenByForkMessage,
	};
}
