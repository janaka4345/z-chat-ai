import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	act,
	cleanup,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import type {
	Node,
	NodeResizerProps,
	ReactFlowProps,
	ResizeDragEvent,
} from "@xyflow/react";
import { type ReactNode, useReducer } from "react";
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
const resizerPropsByNodeId = new Map<string, NodeResizerProps>();
const updateNodeInternalsSpy = vi.fn();
let latestActualUpdateNodeInternals: ((id: string) => void) | null = null;
const stableUpdateNodeInternals = (id: string) => {
	updateNodeInternalsSpy(id);
	latestActualUpdateNodeInternals?.(id);
};

vi.mock("@xyflow/react", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@xyflow/react")>();
	return {
		...actual,
		ReactFlow: (props: ReactFlowProps<Node<ChatBranchNodeData>>) => {
			latestFlowProps = props;
			const ActualReactFlow = actual.ReactFlow;
			return <ActualReactFlow {...props} />;
		},
		NodeResizer: (props: NodeResizerProps) => {
			const contextNodeId = actual.useNodeId();
			const id = props.nodeId ?? contextNodeId;
			if (id !== null && id !== undefined) {
				resizerPropsByNodeId.set(id, props);
			}
			const ActualNodeResizer = actual.NodeResizer;
			return <ActualNodeResizer {...props} />;
		},
		useUpdateNodeInternals: () => {
			latestActualUpdateNodeInternals = actual.useUpdateNodeInternals();
			return stableUpdateNodeInternals;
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
import {
	CHAT_NODE_H,
	CHAT_NODE_MAX_H,
	CHAT_NODE_MAX_W,
	CHAT_NODE_MIN_H,
	CHAT_NODE_MIN_W,
	CHAT_NODE_W,
	LAYOUT_SAVE_DEBOUNCE_MS,
} from "#/features/canvas/constants.ts";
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

vi.mock("#/components/ui/tooltip.tsx", () => ({
	TooltipProvider: ({ children }: { children: ReactNode }) => children,
	Tooltip: ({ children }: { children: ReactNode }) => children,
	TooltipTrigger: ({
		render,
		children,
	}: {
		render?: ReactNode;
		children?: ReactNode;
	}) => render ?? children,
	TooltipContent: () => null,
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

function makeMockApi(initialBranches: BranchSummary[]) {
	let branches = initialBranches.map((branch) => ({ ...branch }));
	const patchCalls: BranchLayoutUpdateItem[][] = [];

	const messagesByBranch = new Map<number, MessageSummary[]>();
	for (const message of CHAT_TEST_MESSAGES) {
		const list = messagesByBranch.get(message.branch_id) ?? [];
		list.push(message);
		messagesByBranch.set(message.branch_id, list);
	}

	const fetchMock = vi
		.fn()
		.mockImplementation(
			async (input: string | URL | Request, init?: RequestInit) => {
				const url =
					typeof input === "string"
						? input
						: input instanceof URL
							? input.toString()
							: input.url;
				const pathname = new URL(url, "http://localhost").pathname;
				const method = (init?.method ?? "GET").toUpperCase();

				if (pathname === "/api/v1/threads" && method === "GET") {
					return new Response(
						JSON.stringify([
							{
								id: FIXTURE_THREAD_ID,
								owner_id: "00000000-0000-4000-8000-000000000001",
								created_at: "2026-06-03T00:00:00.000Z",
							},
						]),
						{ status: 200, headers: { "Content-Type": "application/json" } },
					);
				}

				if (
					pathname === `/api/v1/threads/${FIXTURE_THREAD_ID}/branches` &&
					method === "GET"
				) {
					return new Response(JSON.stringify(branches), {
						status: 200,
						headers: { "Content-Type": "application/json" },
					});
				}

				if (
					pathname === `/api/v1/threads/${FIXTURE_THREAD_ID}/branches/layout` &&
					method === "PATCH"
				) {
					const body = JSON.parse(String(init?.body ?? "{}")) as {
						updates: BranchLayoutUpdateItem[];
					};
					patchCalls.push(body.updates);
					const updatesById = new Map(
						body.updates.map((item) => [item.branch_id, item]),
					);
					branches = branches.map((branch) => {
						const update = updatesById.get(branch.id);
						if (update === undefined) {
							return branch;
						}
						return {
							...branch,
							pos_x: update.pos_x,
							pos_y: update.pos_y,
							width: update.width ?? branch.width ?? null,
							height: update.height ?? branch.height ?? null,
						};
					});
					const updated = branches.filter((branch) =>
						updatesById.has(branch.id),
					);
					return new Response(JSON.stringify(updated), {
						status: 200,
						headers: { "Content-Type": "application/json" },
					});
				}

				const msgMatch = pathname.match(
					/^\/api\/v1\/branches\/(\d+)\/messages$/,
				);
				if (msgMatch !== null && method === "GET") {
					const branchId = Number(msgMatch[1]);
					const msgs = messagesByBranch.get(branchId) ?? [
						makeChatTestMessage(
							`${branchId}-1`,
							branchId,
							"assistant",
							`Message in branch ${branchId}`,
						),
					];
					return new Response(JSON.stringify(msgs), {
						status: 200,
						headers: { "Content-Type": "application/json" },
					});
				}

				return new Response(JSON.stringify({ detail: "Not found" }), {
					status: 404,
					headers: { "Content-Type": "application/json" },
				});
			},
		);

	return { fetchMock, patchCalls, getBranches: () => branches };
}

function getBranchNodeElement(branchId: number): HTMLElement {
	const nodes = screen.getAllByTestId("chat-branch-node");
	const found = nodes.find(
		(el) => el.getAttribute("data-branch-id") === String(branchId),
	);
	if (found === undefined) {
		throw new Error(`Could not find chat-branch-node for branch ${branchId}`);
	}
	return found;
}

describe("Per-window resizing with persisted dimensions", () => {
	beforeEach(() => {
		stubDomPolyfills();
		mockDesktopViewport();
		latestFlowProps = null;
		resizerPropsByNodeId.clear();
		updateNodeInternalsSpy.mockClear();
		mockSearch = { thread: FIXTURE_THREAD_ID, branch: 1 };
	});

	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
		vi.restoreAllMocks();
	});

	it("starts un-resized windows at default width and max-height with internal scrolling and bounded resize controls", async () => {
		const initialBranches: BranchSummary[] = [
			makeChatTestBranch(1, null, "root", null, { pos_x: 100, pos_y: 120 }),
			makeChatTestBranch(2, 1, "root.a", "1-2", { pos_x: 560, pos_y: 120 }),
		];
		const { fetchMock } = makeMockApi(initialBranches);
		vi.stubGlobal("fetch", fetchMock as Mock);

		renderShell();

		await waitFor(() => {
			expect(screen.getAllByTestId("chat-branch-node")).toHaveLength(2);
		});

		for (const branchId of [1, 2]) {
			const nodeEl = getBranchNodeElement(branchId);
			expect(nodeEl.style.width).toBe(`${CHAT_NODE_W}px`);
			expect(nodeEl.style.height).toBe("");
			expect(nodeEl.style.maxHeight).toBe(`${CHAT_NODE_H}px`);
			expect(nodeEl.getAttribute("data-resized")).toBe("false");

			const scrollArea = within(nodeEl).getByTestId("chat-message-scroll-area");
			expect(scrollArea.className).toContain("overflow-y-auto");
			expect(scrollArea.className).toContain("flex-1");
			expect(scrollArea.className).toContain("min-h-0");

			const resizerProps = resizerPropsByNodeId.get(String(branchId));
			expect(resizerProps).toBeDefined();
			expect(resizerProps?.minWidth).toBe(CHAT_NODE_MIN_W);
			expect(resizerProps?.maxWidth).toBe(CHAT_NODE_MAX_W);
			expect(resizerProps?.minHeight).toBe(CHAT_NODE_MIN_H);
			expect(resizerProps?.maxHeight).toBe(CHAT_NODE_MAX_H);
		}
	}, 15_000);

	it("clamps resize within min/max bounds, syncs node internals, persists on debounce, and restores custom dimensions on reload", async () => {
		const initialBranches: BranchSummary[] = [
			makeChatTestBranch(1, null, "root", null, { pos_x: 100, pos_y: 120 }),
			makeChatTestBranch(2, 1, "root.a", "1-2", { pos_x: 560, pos_y: 120 }),
		];
		const { fetchMock, patchCalls } = makeMockApi(initialBranches);
		vi.stubGlobal("fetch", fetchMock as Mock);

		const firstRender = renderShell();

		await waitFor(() => {
			expect(screen.getAllByTestId("chat-branch-node")).toHaveLength(2);
		});

		const rootResizer = resizerPropsByNodeId.get("1");
		expect(rootResizer?.onResize).toBeDefined();
		expect(rootResizer?.onResizeEnd).toBeDefined();

		updateNodeInternalsSpy.mockClear();

		// Simulate live resize beyond max bounds — should clamp and refresh internals
		act(() => {
			rootResizer?.onResize?.({} as ResizeDragEvent, {
				x: 100,
				y: 120,
				width: 1200,
				height: 1500,
				direction: [1, 1],
			});
		});

		const rootElDuringDrag = getBranchNodeElement(1);
		expect(rootElDuringDrag.style.width).toBe(`${CHAT_NODE_MAX_W}px`);
		expect(rootElDuringDrag.style.height).toBe(`${CHAT_NODE_MAX_H}px`);
		expect(rootElDuringDrag.style.maxHeight).toBe("");
		expect(rootElDuringDrag.getAttribute("data-resized")).toBe("true");
		expect(updateNodeInternalsSpy).toHaveBeenCalledWith("1");

		// No PATCH yet during active resize
		expect(patchCalls).toHaveLength(0);

		// Finish resize at a valid custom size (including top-left position shift)
		act(() => {
			rootResizer?.onResizeEnd?.({} as ResizeDragEvent, {
				x: 80,
				y: 95,
				width: 520,
				height: 640,
			});
		});

		const rootElAfterResize = getBranchNodeElement(1);
		expect(rootElAfterResize.style.width).toBe("520px");
		expect(rootElAfterResize.style.height).toBe("640px");

		// Wait for debounced PATCH
		await waitFor(
			() => {
				expect(patchCalls).toHaveLength(1);
			},
			{ timeout: LAYOUT_SAVE_DEBOUNCE_MS + 1000 },
		);

		expect(patchCalls[0]).toEqual([
			{
				branch_id: 1,
				pos_x: 80,
				pos_y: 95,
				width: 520,
				height: 640,
			},
		]);

		// Simulate full page reload with the updated persisted branches
		firstRender.unmount();
		resizerPropsByNodeId.clear();

		renderShell();

		await waitFor(() => {
			expect(screen.getAllByTestId("chat-branch-node")).toHaveLength(2);
		});

		const restoredRoot = getBranchNodeElement(1);
		expect(restoredRoot.style.width).toBe("520px");
		expect(restoredRoot.style.height).toBe("640px");
		expect(restoredRoot.getAttribute("data-resized")).toBe("true");

		// Un-resized sibling remains at default width and max-height
		const sibling = getBranchNodeElement(2);
		expect(sibling.style.width).toBe(`${CHAT_NODE_W}px`);
		expect(sibling.style.height).toBe("");
		expect(sibling.style.maxHeight).toBe(`${CHAT_NODE_H}px`);

		// React Flow node also reflects restored position and dimensions
		const restoredFlowRoot = latestFlowProps?.nodes?.find((n) => n.id === "1");
		expect(restoredFlowRoot?.position).toEqual({ x: 80, y: 95 });
		expect(restoredFlowRoot?.width).toBe(520);
		expect(restoredFlowRoot?.height).toBe(640);
	}, 15_000);
});
