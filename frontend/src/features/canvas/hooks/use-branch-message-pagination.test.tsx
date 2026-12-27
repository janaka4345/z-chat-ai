import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ReactFlowProvider } from "@xyflow/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ChatBranchNode } from "#/features/canvas/chat/chat-branch-node.tsx";
import { useBranchMessageSegments } from "#/features/canvas/hooks/use-branch-message-segments.ts";
import {
	type BranchSummary,
	MESSAGE_PAGE_LIMIT,
	type MessageSummary,
} from "#/lib/api-client.ts";

function makeMessage(index: number, branchId = 1): MessageSummary {
	const padded = String(index).padStart(4, "0");
	return {
		id: `00000000-0000-4000-8000-00000000${padded}`,
		branch_id: branchId,
		role: index % 2 === 0 ? "user" : "assistant",
		content: `Message #${index}`,
		kind: "chat",
		metadata_json: null,
		created_at: new Date(Date.UTC(2026, 0, 1, 0, 0, index)).toISOString(),
	};
}

const ROOT_BRANCH: BranchSummary = {
	id: 1,
	thread_id: "thread-1",
	parent_branch_id: null,
	path: "root",
	created_at: "2026-01-01T00:00:00Z",
	is_streaming: false,
	stream_started_at: null,
	fork_source_message_id: null,
};

function PaginatedBranchHarness() {
	const {
		segments,
		forkOrigin,
		isLoading,
		isError,
		hasOlderMessages,
		isFetchingOlderMessages,
		loadOlderMessages,
		refetch,
		childrenByForkMessage,
	} = useBranchMessageSegments({
		threadId: "thread-1",
		branchId: 1,
		branches: [ROOT_BRANCH],
		activeBranchId: 1,
		enabled: true,
	});

	return (
		<ChatBranchNode
			id="1"
			type="chatBranch"
			selected
			dragging={false}
			draggable
			selectable
			deletable={false}
			zIndex={0}
			isConnectable={false}
			positionAbsoluteX={0}
			positionAbsoluteY={0}
			data={{
				branchId: 1,
				title: "Main",
				path: "root",
				hasChildren: false,
				hasCollapsedChildren: false,
				collapsedDescendantCount: 0,
			}}
			isActive
			threadId="thread-1"
			segments={segments}
			forkOrigin={forkOrigin}
			isLoadingMessages={isLoading}
			isMessagesError={isError}
			hasOlderMessages={hasOlderMessages}
			isFetchingOlderMessages={isFetchingOlderMessages}
			onLoadOlderMessages={loadOlderMessages}
			onRetryMessages={refetch}
			childrenByForkMessage={childrenByForkMessage}
			branches={[ROOT_BRANCH]}
		/>
	);
}

describe("incremental branch message pagination", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("loads only the newest page initially and prepends older messages on click without duplicates", async () => {
		const newestPage = Array.from({ length: MESSAGE_PAGE_LIMIT }, (_, i) =>
			makeMessage(MESSAGE_PAGE_LIMIT + i + 1),
		).reverse();
		const olderPage = [makeMessage(2), makeMessage(1)];

		const requestedUrls: string[] = [];
		vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
			const url = String(input);
			requestedUrls.push(url);
			if (url.includes("before_id=")) {
				return new Response(JSON.stringify(olderPage), {
					status: 200,
					headers: { "Content-Type": "application/json" },
				});
			}
			return new Response(JSON.stringify(newestPage), {
				status: 200,
				headers: { "Content-Type": "application/json" },
			});
		});

		const queryClient = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});

		render(
			<QueryClientProvider client={queryClient}>
				<ReactFlowProvider>
					<PaginatedBranchHarness />
				</ReactFlowProvider>
			</QueryClientProvider>,
		);

		// Wait for initial page to render
		await screen.findByText(`Message #${MESSAGE_PAGE_LIMIT * 2}`);
		expect(requestedUrls).toHaveLength(1);
		expect(requestedUrls[0]).toContain("order=desc");
		expect(requestedUrls[0]).toContain(`limit=${MESSAGE_PAGE_LIMIT}`);
		expect(screen.queryByText("Message #1")).toBeNull();

		// Load older messages trigger is shown
		const loadOlderBtn = screen.getByTestId("load-older-messages-button");
		fireEvent.click(loadOlderBtn);

		await screen.findByText("Message #1");
		expect(requestedUrls).toHaveLength(2);
		expect(requestedUrls[1]).toContain("before_created_at=");
		expect(requestedUrls[1]).toContain("before_id=");

		// After partial older page, button disappears
		await waitFor(() => {
			expect(screen.queryByTestId("load-older-messages-button")).toBeNull();
		});

		// Verify chronological order (Message #1 appears before newest message)
		const allText = screen.getByTestId("chat-message-scroll-area").textContent;
		expect(allText?.indexOf("Message #1")).toBeLessThan(
			allText?.indexOf(`Message #${MESSAGE_PAGE_LIMIT * 2}`) ?? -1,
		);
	});
});
