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
	makeChatTestBranch,
	makeChatTestMessage,
} from "#/features/canvas/chat/lib/test-fixtures.ts";
import type {
	BranchLayoutUpdateItem,
	BranchSummary,
	MessageSummary,
} from "#/lib/api-client.ts";

const FIXTURE_THREAD_ID = "00000000-0000-4000-8000-000000000077";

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

function getBranchNodeEl(branchId: number): HTMLElement {
	const el = document.querySelector(
		`[data-testid="chat-branch-node"][data-branch-id="${branchId}"]`,
	);
	if (!(el instanceof HTMLElement)) {
		throw new Error(`Branch node ${branchId} not rendered in DOM`);
	}
	return el;
}

function getFlowNode(branchId: number): Node<ChatBranchNodeData> {
	const node = latestFlowProps?.nodes?.find((n) => n.id === String(branchId));
	if (node === undefined) {
		throw new Error(`Flow node ${branchId} not found`);
	}
	return node;
}

function simulateNodeDrag(
	branchId: number,
	delta: { x: number; y: number },
	options?: { altKey?: boolean },
) {
	const altKey = options?.altKey ?? false;
	const startNode = getFlowNode(branchId);
	const movedNode: Node<ChatBranchNodeData> = {
		...startNode,
		position: {
			x: startNode.position.x + delta.x,
			y: startNode.position.y + delta.y,
		},
	};
	const mouseEvent = new MouseEvent("mousemove", { altKey });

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

describe("Two-way subtree collapse & expand with virtualization preservation", () => {
	let branchesStore: BranchSummary[];
	let updateLayoutSpy: Mock;

	beforeEach(async () => {
		stubDomPolyfills();
		mockDesktopViewport();
		latestFlowProps = null;
		mockSearch = { thread: FIXTURE_THREAD_ID, branch: 1 };

		// 1 (d1) -> 2 (d2), 3 (d2 leaf); 2 -> 4 (d3); 4 -> 5 (d4); 5 -> 6 (d5)
		branchesStore = [
			makeChatTestBranch(1, null, "root", null, { pos_x: 100, pos_y: 100 }),
			makeChatTestBranch(2, 1, "root.a", "1-2", { pos_x: 560, pos_y: 100 }),
			makeChatTestBranch(3, 1, "root.b", "1-2", { pos_x: 560, pos_y: 660 }),
			makeChatTestBranch(4, 2, "root.a.1", "2-2", { pos_x: 1020, pos_y: 100 }),
			makeChatTestBranch(5, 4, "root.a.1.1", "4-2", {
				pos_x: 1480,
				pos_y: 140,
			}),
			makeChatTestBranch(6, 5, "root.a.1.1.1", "5-2", {
				pos_x: 1940,
				pos_y: 180,
			}),
		];

		const messagesByBranch: Record<number, MessageSummary[]> = {
			1: [makeChatTestMessage("1-2", 1, "assistant", "Root reply")],
			2: [makeChatTestMessage("2-2", 2, "assistant", "Branch A reply")],
			3: [makeChatTestMessage("3-2", 3, "assistant", "Branch B reply")],
			4: [makeChatTestMessage("4-2", 4, "assistant", "Depth 3 reply")],
			5: [makeChatTestMessage("5-2", 5, "assistant", "Depth 4 reply")],
			6: [makeChatTestMessage("6-2", 6, "assistant", "Depth 5 reply")],
		};

		const apiClient = await import("#/lib/api-client.ts");
		vi.spyOn(apiClient, "listThreads").mockResolvedValue([
			{
				id: FIXTURE_THREAD_ID,
				owner_id: "dev",
				created_at: "2026-06-03T00:00:00Z",
			},
		]);
		vi.spyOn(apiClient, "listThreadBranches").mockImplementation(async () =>
			branchesStore.map((b) => ({ ...b })),
		);
		vi.spyOn(apiClient, "listBranchMessagesPage").mockImplementation(
			async (branchId) => ({
				messages: messagesByBranch[branchId] ?? [],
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
					branchesStore = branchesStore.map((branch) => {
						const upd = byId.get(branch.id);
						if (upd === undefined) {
							return branch;
						}
						return {
							...branch,
							pos_x: upd.pos_x,
							pos_y: upd.pos_y,
						};
					});
					return branchesStore.filter((b) => byId.has(b.id));
				},
			);
	});

	afterEach(() => {
		cleanup();
		vi.restoreAllMocks();
	});

	async function waitForCanvasReady() {
		await screen.findByTestId("chat-branch-canvas");
		await waitFor(
			() => {
				expect(latestFlowProps?.nodes?.length).toBeGreaterThanOrEqual(4);
			},
			{ timeout: 3000 },
		);
	}

	it("preserves viewport virtualization, depth-3 auto-collapse, and two-way toggle on depth-3 branches", async () => {
		renderShell();
		await waitForCanvasReady();

		// Viewport virtualization remains enabled
		expect(latestFlowProps?.onlyRenderVisibleElements).toBe(true);

		// Branches past depth 3 (5 and 6) auto-collapse on initial load
		expect(latestFlowProps?.nodes?.map((n) => n.id)).toEqual([
			"1",
			"2",
			"3",
			"4",
		]);

		// Every window with children displays a collapse/expand toggle; leaf branch 3 does not
		expect(
			within(getBranchNodeEl(1))
				.getByRole("button", { name: "Collapse nested branches" })
				.getAttribute("aria-expanded"),
		).toBe("true");
		expect(
			within(getBranchNodeEl(2))
				.getByRole("button", { name: "Collapse nested branches" })
				.getAttribute("aria-expanded"),
		).toBe("true");
		expect(
			within(getBranchNodeEl(3)).queryByTestId("branch-collapse-toggle"),
		).toBeNull();

		// Depth-3 branch 4 shows collapsed toggle + expandable count badge ("2 branches")
		const branch4El = getBranchNodeEl(4);
		expect(
			within(branch4El)
				.getByRole("button", { name: "Expand nested branches" })
				.getAttribute("aria-expanded"),
		).toBe("false");
		const badge4 = within(branch4El).getByTestId(
			"collapsed-branch-count-badge",
		);
		expect(badge4.textContent).toContain("2 branches");

		// Clicking the badge expands branch 4 one level (revealing branch 5, while 5 stays collapsed hiding 6)
		fireEvent.click(badge4);
		await waitFor(() => {
			expect(latestFlowProps?.nodes?.map((n) => n.id)).toEqual([
				"1",
				"2",
				"3",
				"4",
				"5",
			]);
		});

		// Clicking branch 5's badge expands one more level to reveal branch 6
		fireEvent.click(
			within(getBranchNodeEl(5)).getByTestId("collapsed-branch-count-badge"),
		);
		await waitFor(() => {
			expect(latestFlowProps?.nodes?.map((n) => n.id)).toEqual([
				"1",
				"2",
				"3",
				"4",
				"5",
				"6",
			]);
		});
		expect(
			within(getBranchNodeEl(4)).queryByTestId("collapsed-branch-count-badge"),
		).toBeNull();
		expect(
			within(getBranchNodeEl(4))
				.getByRole("button", { name: "Collapse nested branches" })
				.getAttribute("aria-expanded"),
		).toBe("true");

		// Clicking the header toggle re-collapses branches 5 and 6
		fireEvent.click(
			within(getBranchNodeEl(4)).getByRole("button", {
				name: "Collapse nested branches",
			}),
		);
		await waitFor(() => {
			expect(latestFlowProps?.nodes?.map((n) => n.id)).toEqual([
				"1",
				"2",
				"3",
				"4",
			]);
		});
		expect(
			within(getBranchNodeEl(4)).getByTestId("collapsed-branch-count-badge")
				.textContent,
		).toContain("2 branches");
	});

	it("collapses a shallow branch to hide its entire subtree behind a count badge and re-expands cleanly", async () => {
		renderShell();
		await waitForCanvasReady();

		// Collapse branch 2 -> hides 4 (plus already-collapsed 5 and 6 => 3 branches)
		fireEvent.click(
			within(getBranchNodeEl(2)).getByRole("button", {
				name: "Collapse nested branches",
			}),
		);
		await waitFor(() => {
			expect(latestFlowProps?.nodes?.map((n) => n.id)).toEqual(["1", "2", "3"]);
		});
		expect(
			within(getBranchNodeEl(2)).getByTestId("collapsed-branch-count-badge")
				.textContent,
		).toContain("3 branches");

		// Collapse root branch 1 -> hides all 5 descendants
		fireEvent.click(
			within(getBranchNodeEl(1)).getByRole("button", {
				name: "Collapse nested branches",
			}),
		);
		await waitFor(() => {
			expect(latestFlowProps?.nodes?.map((n) => n.id)).toEqual(["1"]);
		});
		expect(
			within(getBranchNodeEl(1)).getByTestId("collapsed-branch-count-badge")
				.textContent,
		).toContain("5 branches");

		// Expanding root via badge restores 2 and 3 while keeping branch 2 collapsed
		fireEvent.click(
			within(getBranchNodeEl(1)).getByTestId("collapsed-branch-count-badge"),
		);
		await waitFor(() => {
			expect(latestFlowProps?.nodes?.map((n) => n.id)).toEqual(["1", "2", "3"]);
		});
		expect(
			within(getBranchNodeEl(2)).getByTestId("collapsed-branch-count-badge")
				.textContent,
		).toContain("3 branches");

		// Expanding branch 2 via header toggle restores 4 (keeping 4 auto-collapsed)
		fireEvent.click(
			within(getBranchNodeEl(2)).getByRole("button", {
				name: "Expand nested branches",
			}),
		);
		await waitFor(() => {
			expect(latestFlowProps?.nodes?.map((n) => n.id)).toEqual([
				"1",
				"2",
				"3",
				"4",
			]);
		});
	});

	it("translates collapsed descendants when dragging their collapsed parent and reveals them at preserved relative positions", async () => {
		renderShell();
		await waitForCanvasReady();

		// Collapse branch 2 (hides 4, 5, 6)
		fireEvent.click(
			within(getBranchNodeEl(2)).getByRole("button", {
				name: "Collapse nested branches",
			}),
		);
		await waitFor(() => {
			expect(latestFlowProps?.nodes?.map((n) => n.id)).toEqual(["1", "2", "3"]);
		});

		// Drag collapsed parent branch 2 by (+150, -60)
		simulateNodeDrag(2, { x: 150, y: -60 }, { altKey: false });

		expect(getFlowNode(2).position).toEqual({ x: 710, y: 40 });
		// Unrelated sibling 3 and parent 1 do not move
		expect(getFlowNode(1).position).toEqual({ x: 100, y: 100 });
		expect(getFlowNode(3).position).toEqual({ x: 560, y: 660 });

		// Debounced persistence saves translated coordinates for 2, 4, 5, and 6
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
		expect(calledUpdates).toEqual(
			expect.arrayContaining([
				{ branch_id: 2, pos_x: 710, pos_y: 40 },
				{ branch_id: 4, pos_x: 1170, pos_y: 40 },
				{ branch_id: 5, pos_x: 1630, pos_y: 80 },
				{ branch_id: 6, pos_x: 2090, pos_y: 120 },
			]),
		);

		// Expand branch 2 and then branch 4 -> all descendants appear at translated relative positions
		fireEvent.click(
			within(getBranchNodeEl(2)).getByTestId("collapsed-branch-count-badge"),
		);
		await waitFor(() => {
			expect(getFlowNode(4).position).toEqual({ x: 1170, y: 40 });
		});

		fireEvent.click(
			within(getBranchNodeEl(4)).getByTestId("collapsed-branch-count-badge"),
		);
		await waitFor(() => {
			expect(getFlowNode(5).position).toEqual({ x: 1630, y: 80 });
		});

		fireEvent.click(
			within(getBranchNodeEl(5)).getByTestId("collapsed-branch-count-badge"),
		);
		await waitFor(() => {
			expect(getFlowNode(6).position).toEqual({ x: 2090, y: 120 });
		});
	});
});
