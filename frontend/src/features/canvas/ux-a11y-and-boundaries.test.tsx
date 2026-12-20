import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { ReactFlowProvider } from "@xyflow/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RouteErrorBoundary } from "#/components/route-error-boundary.tsx";
import { CanvasHome } from "#/features/canvas/canvas-home.tsx";
import { ChatBranchCanvas } from "#/features/canvas/chat/chat-branch-canvas.tsx";
import { ChatBranchNode } from "#/features/canvas/chat/chat-branch-node.tsx";
import * as apiClient from "#/lib/api-client.ts";
import {
	ApiClientError,
	type BranchSummary,
	type MessageSummary,
} from "#/lib/api-client.ts";

vi.mock("#/features/canvas/app-shell.tsx", () => ({
	AppShell: () => <div data-testid="mock-app-shell">AppShell</div>,
}));

class ResizeObserverMock {
	observe = vi.fn();
	unobserve = vi.fn();
	disconnect = vi.fn();
}

class DOMMatrixReadOnlyMock {
	m41 = 0;
	m42 = 0;
}

describe("Issue 10: error boundaries, bootstrap 500 banner, ForkChildPicker a11y, and Controls", () => {
	afterEach(() => {
		cleanup();
		vi.restoreAllMocks();
	});

	it("RouteErrorBoundary renders error message and calls reset on Try again", () => {
		const reset = vi.fn();
		render(
			<RouteErrorBoundary
				error={new Error("Canvas exploded")}
				reset={reset}
				info={{ componentStack: "" }}
			/>,
		);

		expect(screen.getByTestId("route-error-boundary")).not.toBeNull();
		expect(screen.getByText("Canvas exploded")).not.toBeNull();
		fireEvent.click(screen.getByRole("button", { name: "Try again" }));
		expect(reset).toHaveBeenCalledTimes(1);
	});

	it("CanvasHome shows actionable error banner on 500 bootstrap failure instead of empty shell", async () => {
		const spy = vi
			.spyOn(apiClient, "listThreads")
			.mockRejectedValueOnce(new ApiClientError("Internal server error", 500))
			.mockResolvedValueOnce([]);

		const queryClient = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});

		render(
			<QueryClientProvider client={queryClient}>
				<CanvasHome />
			</QueryClientProvider>,
		);

		const banner = await screen.findByTestId("bootstrap-error-banner");
		expect(banner.getAttribute("role")).toBe("alert");
		expect(screen.getByText("Internal server error")).not.toBeNull();

		fireEvent.click(screen.getByRole("button", { name: "Try again" }));
		await waitFor(() => {
			expect(spy).toHaveBeenCalledTimes(2);
		});
	});

	it("ForkChildPicker exposes role=menu, aria-expanded, and closes on Escape and outside click", () => {
		const branches: BranchSummary[] = [
			{
				id: 1,
				thread_id: "t-1",
				parent_branch_id: null,
				path: "root",
				created_at: "2026-01-01T00:00:00Z",
				is_streaming: false,
				stream_started_at: null,
				fork_source_message_id: null,
			},
			{
				id: 2,
				thread_id: "t-1",
				parent_branch_id: 1,
				path: "root.child1",
				created_at: "2026-01-01T00:01:00Z",
				is_streaming: false,
				stream_started_at: null,
				fork_source_message_id: "m-1",
			},
			{
				id: 3,
				thread_id: "t-1",
				parent_branch_id: 1,
				path: "root.child2",
				created_at: "2026-01-01T00:02:00Z",
				is_streaming: false,
				stream_started_at: null,
				fork_source_message_id: "m-1",
			},
		];
		const msg: MessageSummary = {
			id: "m-1",
			branch_id: 1,
			role: "assistant",
			content: "Reply with two forks",
			kind: "chat",
			metadata_json: null,
			created_at: "2026-01-01T00:00:30Z",
		};

		const queryClient = new QueryClient();
		render(
			<QueryClientProvider client={queryClient}>
				<ReactFlowProvider>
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
							title: "Branch root",
							path: "root",
							hasChildren: true,
							hasCollapsedChildren: false,
							collapsedDescendantCount: 0,
						}}
						isActive
						threadId="t-1"
						segments={[{ kind: "message", message: msg, inherited: false }]}
						childrenByForkMessage={new Map([["m-1", [2, 3]]])}
						branches={branches}
					/>
				</ReactFlowProvider>
			</QueryClientProvider>,
		);

		const trigger = screen.getByRole("button", {
			name: "Open branch from this reply (2)",
		});
		expect(trigger.getAttribute("aria-haspopup")).toBe("menu");
		expect(trigger.getAttribute("aria-expanded")).toBe("false");

		// Open menu
		fireEvent.click(trigger);
		expect(trigger.getAttribute("aria-expanded")).toBe("true");
		expect(screen.getByRole("menu")).not.toBeNull();
		expect(screen.getAllByRole("menuitem")).toHaveLength(2);

		// Dismiss via Escape
		fireEvent.keyDown(document, { key: "Escape" });
		expect(screen.queryByRole("menu")).toBeNull();
		expect(trigger.getAttribute("aria-expanded")).toBe("false");

		// Re-open and dismiss via outside click
		fireEvent.click(trigger);
		expect(screen.getByRole("menu")).not.toBeNull();
		fireEvent.mouseDown(document.body);
		expect(screen.queryByRole("menu")).toBeNull();
	});

	it("renders React Flow Controls on ChatBranchCanvas and 44px touch targets on BranchBreadcrumbs", () => {
		vi.stubGlobal("ResizeObserver", ResizeObserverMock);
		vi.stubGlobal("DOMMatrixReadOnly", DOMMatrixReadOnlyMock);
		vi.stubGlobal("DOMMatrix", DOMMatrixReadOnlyMock);
		window.matchMedia = vi.fn().mockImplementation((query: string) => ({
			matches: false,
			media: query,
			onchange: null,
			addEventListener: vi.fn(),
			removeEventListener: vi.fn(),
			addListener: vi.fn(),
			removeListener: vi.fn(),
			dispatchEvent: vi.fn(),
		})) as typeof window.matchMedia;

		const branches: BranchSummary[] = [
			{
				id: 1,
				thread_id: "t-1",
				parent_branch_id: null,
				path: "root",
				created_at: "2026-01-01T00:00:00Z",
				is_streaming: false,
				stream_started_at: null,
				fork_source_message_id: null,
			},
		];

		vi.spyOn(apiClient, "listBranchMessagesPage").mockResolvedValue({
			messages: [],
			nextCursor: undefined,
		});

		const queryClient = new QueryClient({
			defaultOptions: { queries: { retry: false } },
		});

		const { container } = render(
			<QueryClientProvider client={queryClient}>
				<ChatBranchCanvas
					threadId="t-1"
					activeBranchId={1}
					onActiveBranchChange={vi.fn()}
					branchesOverride={branches}
				/>
			</QueryClientProvider>,
		);

		expect(container.querySelector(".react-flow__controls")).not.toBeNull();
		const crumb = screen.getByRole("button", { name: "Branch root" });
		expect(crumb.className).toContain("min-h-11");
	});
});
