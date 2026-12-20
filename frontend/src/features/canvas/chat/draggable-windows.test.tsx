import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import type { Node, ReactFlowProps } from "@xyflow/react";
import { useReducer } from "react";
import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	type Mock,
	vi,
} from "vitest";

import type { ChatBranchNodeData } from "#/features/canvas/chat/lib/chat-graph-layout.ts";

let latestFlowProps: ReactFlowProps<Node<ChatBranchNodeData>> | null = null;

vi.mock("@xyflow/react", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@xyflow/react")>();
	return {
		...actual,
		ReactFlow: (props: ReactFlowProps<Node<ChatBranchNodeData>>) => {
			latestFlowProps = props;
			const ActualReactFlow = actual.ReactFlow;
			return <ActualReactFlow {...props} />;
		},
		useReactFlow: () => {
			const flow = actual.useReactFlow();
			return {
				...flow,
				fitView: vi.fn().mockResolvedValue(true),
			};
		},
	};
});

import { AppShell } from "#/features/canvas/app-shell.tsx";
import {
	CHAT_TEST_MESSAGES,
	makeChatTestBranch,
	makeChatTestMessage,
} from "#/features/canvas/chat/lib/test-fixtures.ts";
import type {
	BranchLayoutUpdateItem,
	BranchSummary,
	MessageSummary,
} from "#/lib/api-client.ts";

const FIXTURE_THREAD_ID = "00000000-0000-4000-8000-000000000099";

let mockSearch: { thread?: string; branch?: number } = {
	thread: FIXTURE_THREAD_ID,
	branch: 1,
};
let forceRouterRerender: (() => void) | null = null;

vi.mock("#/routes/canvas.tsx", () => ({
	Route: {
		useSearch: () => mockSearch,
		useNavigate:
			() =>
			(opts: {
				search:
					| { thread?: string; branch?: number }
					| ((prev: typeof mockSearch) => typeof mockSearch);
			}) => {
				if (typeof opts.search === "function") {
					mockSearch = opts.search(mockSearch);
				} else {
					mockSearch = { ...mockSearch, ...opts.search };
				}
				forceRouterRerender?.();
			},
	},
}));

vi.mock("sonner", () => ({
	toast: {
		error: vi.fn(),
		success: vi.fn(),
	},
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

function stubDomPolyfills() {
	vi.stubGlobal("ResizeObserver", ResizeObserverMock);
	vi.stubGlobal("DOMMatrixReadOnly", DOMMatrixReadOnlyMock);
	vi.stubGlobal("DOMMatrix", DOMMatrixReadOnlyMock);
	vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
		cb(0);
		return 0;
	});
}

function mockDesktopViewport() {
	const matchers: Record<string, boolean> = {
		"(min-width: 1024px)": true,
		"(min-width: 768px) and (max-width: 1023px)": false,
		"(min-height: 600px)": true,
		"(prefers-reduced-motion: reduce)": true,
	};

	window.matchMedia = vi.fn().mockImplementation((query: string) => ({
		matches: matchers[query] ?? false,
		media: query,
		onchange: null,
		addEventListener: vi.fn(),
		removeEventListener: vi.fn(),
		addListener: vi.fn(),
		removeListener: vi.fn(),
		dispatchEvent: vi.fn(),
	})) as typeof window.matchMedia;
}

function RouterHarness() {
	const [, rerender] = useReducer((count: number) => count + 1, 0);
	forceRouterRerender = () => {
		rerender();
	};
	return <AppShell />;
}

function renderShell() {
	const queryClient = new QueryClient({
		defaultOptions: {
			queries: { retry: false },
			mutations: { retry: false },
		},
	});

	return render(
		<QueryClientProvider client={queryClient}>
			<RouterHarness />
		</QueryClientProvider>,
	);
}

async function waitForCanvasReady() {
	await screen.findByTestId("chat-branch-canvas");
	await waitFor(
		() => {
			expect(screen.queryAllByText("Loading branch map…")).toHaveLength(0);
			expect(screen.queryAllByText("Loading messages…")).toHaveLength(0);
		},
		{ timeout: 4000 },
	);
}

function getFlowNode(branchId: number): Node<ChatBranchNodeData> {
	const node = latestFlowProps?.nodes?.find((n) => n.id === String(branchId));
	if (node === undefined) {
		throw new Error(`ReactFlow node ${branchId} not found`);
	}
	return node;
}

function simulateNodeDrag(
	branchId: number,
	delta: { x: number; y: number },
	options: { altKey?: boolean } = {},
) {
	const startNode = getFlowNode(branchId);
	const movedNode: Node<ChatBranchNodeData> = {
		...startNode,
		position: {
			x: startNode.position.x + delta.x,
			y: startNode.position.y + delta.y,
		},
	};
	const mouseEvent = new MouseEvent("mousedown", {
		altKey: options.altKey ?? false,
	});

	act(() => {
		latestFlowProps?.onNodeDragStart?.(mouseEvent, startNode, [startNode]);
	});
	act(() => {
		latestFlowProps?.onNodeDrag?.(mouseEvent, movedNode, [movedNode]);
	});
	act(() => {
		latestFlowProps?.onNodeDragStop?.(mouseEvent, movedNode, [movedNode]);
	});
}

describe("draggable chat windows with subtree drag, Alt-drag & persistence", () => {
	let branchesState: BranchSummary[];
	let messagesByBranch: Map<number, MessageSummary[]>;
	let updateLayoutSpy: Mock;

	beforeEach(async () => {
		stubDomPolyfills();
		mockDesktopViewport();
		latestFlowProps = null;
		mockSearch = { thread: FIXTURE_THREAD_ID, branch: 1 };

		// 4-level chain: root(1) -> child(2) -> grandchild(3) -> collapsed depth-3(4)
		branchesState = [
			makeChatTestBranch(1, null, "root", null, { pos_x: 100, pos_y: 100 }),
			makeChatTestBranch(2, 1, "root.a", "1-2", { pos_x: 560, pos_y: 100 }),
			makeChatTestBranch(3, 2, "root.a.1", "2-2", { pos_x: 1020, pos_y: 100 }),
			makeChatTestBranch(4, 3, "root.a.1.1", "3-2", {
				pos_x: 1480,
				pos_y: 140,
			}),
		];

		messagesByBranch = new Map([
			[
				1,
				CHAT_TEST_MESSAGES.filter((m) => m.branch_id === 1).map((m) => ({
					...m,
				})),
			],
			[
				2,
				CHAT_TEST_MESSAGES.filter((m) => m.branch_id === 2).map((m) => ({
					...m,
				})),
			],
			[3, [makeChatTestMessage("3-2", 3, "assistant", "Grandchild reply")]],
			[4, [makeChatTestMessage("4-2", 4, "assistant", "Depth 3 reply")]],
		]);

		const apiClient = await import("#/lib/api-client.ts");

		vi.spyOn(apiClient, "listThreads").mockResolvedValue([
			{
				id: FIXTURE_THREAD_ID,
				owner_id: null,
				created_at: "2026-06-03T00:00:00.000Z",
			},
		]);

		vi.spyOn(apiClient, "listThreadBranches").mockImplementation(async () =>
			branchesState.map((b) => ({ ...b })),
		);

		vi.spyOn(apiClient, "listBranchMessagesPage").mockImplementation(
			async (branchId: number) => ({
				messages: [...(messagesByBranch.get(branchId) ?? [])],
				nextCursor: undefined,
			}),
		);

		updateLayoutSpy = vi
			.spyOn(apiClient, "updateThreadBranchesLayout")
			.mockImplementation(
				async (
					_threadId: string,
					updates: readonly BranchLayoutUpdateItem[],
				) => {
					const byId = new Map(updates.map((u) => [u.branch_id, u]));
					branchesState = branchesState.map((branch) => {
						const upd = byId.get(branch.id);
						if (upd === undefined) {
							return branch;
						}
						return {
							...branch,
							pos_x: upd.pos_x,
							pos_y: upd.pos_y,
							width: upd.width ?? branch.width ?? null,
							height: upd.height ?? branch.height ?? null,
						};
					});
					return branchesState.filter((b) => byId.has(b.id));
				},
			);
	});

	afterEach(() => {
		cleanup();
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		forceRouterRerender = null;
	});

	it("makes all windows including root draggable by header handle only, with an Alt-drag tooltip", async () => {
		renderShell();
		await waitForCanvasReady();

		expect(latestFlowProps?.nodesDraggable).toBe(true);
		const rootNode = getFlowNode(1);
		const childNode = getFlowNode(2);
		expect(rootNode.draggable).toBe(true);
		expect(childNode.draggable).toBe(true);
		expect(rootNode.dragHandle).toBe(".chat-window-drag-handle");
		expect(childNode.dragHandle).toBe(".chat-window-drag-handle");

		const rootEl = document.querySelector(
			'[data-testid="chat-branch-node"][data-branch-id="1"]',
		) as HTMLElement;
		const dragHandle = within(rootEl).getByTestId("chat-window-drag-handle");
		expect(dragHandle.className).toContain("chat-window-drag-handle");

		// Message list and composer are outside the drag handle and marked nodrag
		const scrollArea = within(rootEl).getByTestId("chat-message-scroll-area");
		expect(scrollArea.closest(".chat-window-drag-handle")).toBeNull();
		expect(scrollArea.className).toContain("nodrag");

		const composer = within(rootEl).getByLabelText("Message this branch");
		expect(composer.closest(".chat-window-drag-handle")).toBeNull();
		expect(composer.closest(".nodrag")).not.toBeNull();

		// Hovering the drag handle reveals an informative tooltip explaining Alt-drag
		fireEvent.pointerMove(dragHandle);
		fireEvent.mouseEnter(dragHandle);
		fireEvent.focus(dragHandle);

		await waitFor(() => {
			const tooltip = screen.getByRole("tooltip");
			expect(tooltip.textContent).toMatch(/Alt/i);
		});
	});

	it("translates dragged window and all visible + collapsed descendants together and persists on debounce", async () => {
		renderShell();
		await waitForCanvasReady();

		// Branch 4 is depth-3 collapsed initially
		expect(latestFlowProps?.nodes?.some((n) => n.id === "4")).toBe(false);

		simulateNodeDrag(2, { x: 120, y: -50 }, { altKey: false });

		expect(getFlowNode(1).position).toEqual({ x: 100, y: 100 });
		expect(getFlowNode(2).position).toEqual({ x: 680, y: 50 });
		expect(getFlowNode(3).position).toEqual({ x: 1140, y: 50 });

		// Debounced batch PATCH persists 2, 3, AND collapsed descendant 4
		await waitFor(
			() => {
				expect(updateLayoutSpy).toHaveBeenCalledTimes(1);
			},
			{ timeout: 2000 },
		);
		const [calledThreadId, calledUpdates] = updateLayoutSpy.mock.calls[0] as [
			string,
			BranchLayoutUpdateItem[],
		];
		expect(calledThreadId).toBe(FIXTURE_THREAD_ID);
		expect(calledUpdates).toEqual(
			expect.arrayContaining([
				{ branch_id: 2, pos_x: 680, pos_y: 50 },
				{ branch_id: 3, pos_x: 1140, pos_y: 50 },
				{ branch_id: 4, pos_x: 1600, pos_y: 90 },
			]),
		);

		// Expanding branch 3 reveals branch 4 at its translated coordinates
		const branch3El = document.querySelector(
			'[data-testid="chat-branch-node"][data-branch-id="3"]',
		) as HTMLElement;
		fireEvent.click(
			within(branch3El).getByRole("button", { name: "Expand nested branches" }),
		);

		await waitFor(() => {
			expect(getFlowNode(4).position).toEqual({ x: 1600, y: 90 });
		});
	});

	it("moves only the dragged window when Alt is held and restores saved positions on reload", async () => {
		const { unmount } = renderShell();
		await waitForCanvasReady();

		simulateNodeDrag(1, { x: 80, y: 60 }, { altKey: true });

		expect(getFlowNode(1).position).toEqual({ x: 180, y: 160 });
		expect(getFlowNode(2).position).toEqual({ x: 560, y: 100 });
		expect(getFlowNode(3).position).toEqual({ x: 1020, y: 100 });

		await waitFor(
			() => {
				expect(updateLayoutSpy).toHaveBeenCalledTimes(1);
			},
			{ timeout: 2000 },
		);
		const [, calledUpdates] = updateLayoutSpy.mock.calls[0] as [
			string,
			BranchLayoutUpdateItem[],
		];
		expect(calledUpdates).toEqual([{ branch_id: 1, pos_x: 180, pos_y: 160 }]);

		// Simulate full reload: unmount and remount fresh shell reading saved Postgres positions
		unmount();
		latestFlowProps = null;
		renderShell();
		await waitForCanvasReady();

		expect(getFlowNode(1).position).toEqual({ x: 180, y: 160 });
		expect(getFlowNode(2).position).toEqual({ x: 560, y: 100 });
		expect(getFlowNode(3).position).toEqual({ x: 1020, y: 100 });
	});
});
