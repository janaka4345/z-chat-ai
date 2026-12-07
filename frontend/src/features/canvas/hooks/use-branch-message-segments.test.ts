import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	CHAT_TEST_BRANCHES,
	CHAT_TEST_MESSAGES,
} from "#/features/canvas/chat/lib/test-fixtures.ts";
import {
	buildAncestorChain,
	useActiveBranchAncestorPrefetch,
	useBranchMessageSegments,
} from "#/features/canvas/hooks/use-branch-message-segments.ts";
import * as apiClient from "#/lib/api-client.ts";
import { queryKeys } from "#/lib/query-keys.ts";

function createWrapper(queryClient: QueryClient) {
	// biome-ignore lint/correctness/noComponentHookFactories: test helper binding per-test QueryClient
	return function Wrapper({ children }: { children: ReactNode }) {
		return createElement(
			QueryClientProvider,
			{ client: queryClient },
			children,
		);
	};
}

describe("buildAncestorChain", () => {
	it("returns root→leaf ids for nested branch tree", () => {
		expect(buildAncestorChain(1, CHAT_TEST_BRANCHES)).toEqual([1]);
		expect(buildAncestorChain(2, CHAT_TEST_BRANCHES)).toEqual([1, 2]);
		expect(buildAncestorChain(4, CHAT_TEST_BRANCHES)).toEqual([1, 2, 4]);
	});
});

describe("useActiveBranchAncestorPrefetch", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("prefetchQuery fires for ancestor ids on active branch change only", async () => {
		const listBranchMessages = vi.spyOn(apiClient, "listBranchMessages");
		listBranchMessages.mockImplementation(async (branchId: number) =>
			CHAT_TEST_MESSAGES.filter((message) => message.branch_id === branchId),
		);

		const queryClient = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});
		const prefetchSpy = vi.spyOn(queryClient, "prefetchQuery");

		const { rerender } = renderHook(
			({ activeBranchId }: { activeBranchId: number | undefined }) =>
				useActiveBranchAncestorPrefetch(activeBranchId, CHAT_TEST_BRANCHES),
			{
				wrapper: createWrapper(queryClient),
				initialProps: { activeBranchId: 2 as number | undefined },
			},
		);

		await waitFor(() => {
			expect(prefetchSpy).toHaveBeenCalledWith(
				expect.objectContaining({
					queryKey: queryKeys.messages(1),
				}),
			);
			expect(prefetchSpy).toHaveBeenCalledWith(
				expect.objectContaining({
					queryKey: queryKeys.messages(2),
				}),
			);
		});

		prefetchSpy.mockClear();

		rerender({ activeBranchId: 4 });

		await waitFor(() => {
			expect(prefetchSpy).toHaveBeenCalledWith(
				expect.objectContaining({
					queryKey: queryKeys.messages(1),
				}),
			);
			expect(prefetchSpy).toHaveBeenCalledWith(
				expect.objectContaining({
					queryKey: queryKeys.messages(2),
				}),
			);
			expect(prefetchSpy).toHaveBeenCalledWith(
				expect.objectContaining({
					queryKey: queryKeys.messages(4),
				}),
			);
		});

		expect(
			prefetchSpy.mock.calls.some(
				([options]) =>
					JSON.stringify(options.queryKey) ===
					JSON.stringify(queryKeys.messages(3)),
			),
		).toBe(false);
	});
});

describe("useBranchMessageSegments", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("useQuery enabled when branchId is in active ancestor chain", async () => {
		const listBranchMessages = vi.spyOn(apiClient, "listBranchMessages");
		listBranchMessages.mockImplementation(async (branchId: number) =>
			CHAT_TEST_MESSAGES.filter((message) => message.branch_id === branchId),
		);

		const queryClient = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});

		const { result } = renderHook(
			() =>
				useBranchMessageSegments({
					branchId: 2,
					branches: CHAT_TEST_BRANCHES,
					activeBranchId: 4,
					enabled: false,
				}),
			{ wrapper: createWrapper(queryClient) },
		);

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(listBranchMessages).toHaveBeenCalledWith(2);
		expect(result.current.segments.length).toBeGreaterThan(0);
	});

	it("returns only own messages and forkOrigin metadata for child branches", async () => {
		const listBranchMessages = vi.spyOn(apiClient, "listBranchMessages");
		listBranchMessages.mockImplementation(async (branchId: number) =>
			CHAT_TEST_MESSAGES.filter((message) => message.branch_id === branchId),
		);

		const queryClient = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});

		const { result } = renderHook(
			() =>
				useBranchMessageSegments({
					branchId: 5,
					branches: CHAT_TEST_BRANCHES,
					activeBranchId: 1,
					enabled: true,
				}),
			{ wrapper: createWrapper(queryClient) },
		);

		await waitFor(() => expect(result.current.isLoading).toBe(false));
		expect(listBranchMessages).toHaveBeenCalledWith(5);
		expect(
			result.current.segments.every(
				(segment) =>
					segment.kind === "message" &&
					segment.inherited === false &&
					segment.message.branch_id === 5,
			),
		).toBe(true);
		await waitFor(() => {
			expect(result.current.forkOrigin).toEqual({
				parentBranchId: 1,
				parentTitle: "Branch root",
				sourceMessageId: "1-4",
				sourceSnippet:
					"Happy to help! Fork any assistant reply to explore a tangent…",
			});
		});
	});

	it("shared queryKeys.messages prevents duplicate fetches for same branchId", async () => {
		let branchOneFetchCount = 0;
		const listBranchMessages = vi.spyOn(apiClient, "listBranchMessages");
		listBranchMessages.mockImplementation(async (branchId: number) => {
			if (branchId === 1) {
				branchOneFetchCount += 1;
			}
			return CHAT_TEST_MESSAGES.filter(
				(message) => message.branch_id === branchId,
			);
		});

		const queryClient = new QueryClient({
			defaultOptions: {
				queries: { retry: false, staleTime: Number.POSITIVE_INFINITY },
			},
		});

		await queryClient.prefetchQuery({
			queryKey: queryKeys.messages(1),
			queryFn: () => listBranchMessages(1),
		});

		const { result } = renderHook(
			() =>
				useBranchMessageSegments({
					branchId: 2,
					branches: CHAT_TEST_BRANCHES,
					activeBranchId: 2,
					enabled: true,
				}),
			{ wrapper: createWrapper(queryClient) },
		);

		await waitFor(() => expect(result.current.isLoading).toBe(false));

		expect(branchOneFetchCount).toBe(1);
		expect(listBranchMessages).toHaveBeenCalledWith(2);
		expect(queryClient.getQueryData(queryKeys.messages(1))).toBeDefined();
	});
});
