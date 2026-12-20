import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo } from "react";

import {
	buildBranchDisplaySegments,
	type DisplaySegment,
	type ForkOriginInfo,
	getChildrenByForkMessage,
	getForkOriginInfo,
} from "#/features/canvas/chat/lib/branch-display.ts";
import {
	type BranchSummary,
	listBranchMessagesPage,
	type MessagePage,
	type MessagePageCursor,
	type MessageSummary,
} from "#/lib/api-client.ts";
import { queryKeys } from "#/lib/query-keys.ts";

export { getChildrenByForkMessage };

export function flattenMessagePages(
	pages: readonly MessagePage[] | undefined,
): MessageSummary[] {
	if (pages === undefined || pages.length === 0) {
		return [];
	}
	const byId = new Map<string, MessageSummary>();
	for (const page of pages) {
		for (const msg of page.messages) {
			byId.set(msg.id, msg);
		}
	}
	return [...byId.values()].sort((a, b) => {
		const cmp = a.created_at.localeCompare(b.created_at);
		return cmp !== 0 ? cmp : a.id.localeCompare(b.id);
	});
}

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

/** Prefetch newest page of messages for the active branch ancestor chain (D-01). */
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
			void queryClient.prefetchInfiniteQuery<
				MessagePage,
				Error,
				MessagePage,
				ReturnType<typeof queryKeys.messages>,
				MessagePageCursor | undefined
			>({
				queryKey: queryKeys.messages(id),
				queryFn: ({ pageParam }) =>
					listBranchMessagesPage(id, { cursor: pageParam }),
				initialPageParam: undefined,
				getNextPageParam: (lastPage) => lastPage.nextCursor,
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
	pageSize?: number;
};

export type UseBranchMessageSegmentsResult = {
	segments: DisplaySegment[];
	forkOrigin: ForkOriginInfo | null;
	isLoading: boolean;
	isError: boolean;
	hasOlderMessages: boolean;
	isFetchingOlderMessages: boolean;
	loadOlderMessages: () => void;
	refetch: () => void;
	childrenByForkMessage: Map<string, number[]>;
};

export function useBranchMessageSegments({
	branchId,
	branches,
	activeBranchId,
	enabled,
	pageSize,
}: UseBranchMessageSegmentsOptions): UseBranchMessageSegmentsResult {
	const branch = useMemo(
		() => branches.find((item) => item.id === branchId),
		[branchId, branches],
	);
	const parentBranchId = branch?.parent_branch_id ?? null;

	const queryEnabled =
		enabled || isInActiveAncestorChain(branchId, activeBranchId, branches);

	const ownMessagesQuery = useInfiniteQuery({
		queryKey: queryKeys.messages(branchId),
		queryFn: ({ pageParam }) =>
			listBranchMessagesPage(branchId, {
				limit: pageSize,
				cursor: pageParam,
			}),
		initialPageParam: undefined as MessagePageCursor | undefined,
		getNextPageParam: (lastPage) => lastPage.nextCursor,
		enabled: queryEnabled,
	});

	const parentMessagesQuery = useInfiniteQuery({
		queryKey: queryKeys.messages(parentBranchId ?? 0),
		queryFn: ({ pageParam }) =>
			listBranchMessagesPage(parentBranchId!, {
				limit: pageSize,
				cursor: pageParam,
			}),
		initialPageParam: undefined as MessagePageCursor | undefined,
		getNextPageParam: (lastPage) => lastPage.nextCursor,
		enabled: queryEnabled && parentBranchId !== null,
	});

	const ownMessages = useMemo(
		() => flattenMessagePages(ownMessagesQuery.data?.pages),
		[ownMessagesQuery.data?.pages],
	);

	const parentMessages = useMemo(
		() => flattenMessagePages(parentMessagesQuery.data?.pages),
		[parentMessagesQuery.data?.pages],
	);

	const segments = useMemo(
		() => buildBranchDisplaySegments(branchId, branches, ownMessages),
		[branchId, branches, ownMessages],
	);

	const forkOrigin = useMemo(
		() => getForkOriginInfo(branchId, branches, parentMessages),
		[branchId, branches, parentMessages],
	);

	const childrenByForkMessage = useMemo(
		() => getChildrenByForkMessage(branches),
		[branches],
	);

	const loadOlderMessages = useCallback(() => {
		if (ownMessagesQuery.hasNextPage && !ownMessagesQuery.isFetchingNextPage) {
			void ownMessagesQuery.fetchNextPage();
		}
	}, [ownMessagesQuery]);

	const refetch = useCallback(() => {
		void ownMessagesQuery.refetch();
		if (parentBranchId !== null) {
			void parentMessagesQuery.refetch();
		}
	}, [ownMessagesQuery, parentBranchId, parentMessagesQuery]);

	return {
		segments,
		forkOrigin,
		isLoading: ownMessagesQuery.isLoading,
		isError: ownMessagesQuery.isError,
		hasOlderMessages: Boolean(ownMessagesQuery.hasNextPage),
		isFetchingOlderMessages: ownMessagesQuery.isFetchingNextPage,
		loadOlderMessages,
		refetch,
		childrenByForkMessage,
	};
}
