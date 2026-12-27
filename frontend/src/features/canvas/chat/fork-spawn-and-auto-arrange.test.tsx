import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
	within,
} from "@testing-library/react";
import type { Node, ReactFlowProps } from "@xyflow/react";
import { type ReactNode, useReducer } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { ChatBranchNodeData } from "#/features/canvas/chat/lib/chat-graph-layout.ts";
import {
	rectsOverlap,
	SPATIAL_HORIZONTAL_GAP,
} from "#/features/canvas/chat/lib/spatial-layout.ts";
import { CHAT_NODE_H, CHAT_NODE_W } from "#/features/canvas/constants.ts";

let latestFlowProps: ReactFlowProps<Node<ChatBranchNodeData>> | null = null;
const fitViewSpy = vi.fn().mockResolvedValue(true);
const setCenterSpy = vi.fn().mockResolvedValue(true);
let currentViewport = { x: 0, y: 0, zoom: 1 };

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
				fitView: fitViewSpy,
				setCenter: setCenterSpy,
				getViewport: () => currentViewport,
			};
		},
	};
});

import { toast } from "sonner";
import { AppShell } from "#/features/canvas/app-shell.tsx";
import {
	makeChatTestBranch,
	makeChatTestMessage,
} from "#/features/canvas/chat/lib/test-fixtures.ts";
import type {
	BranchLayoutUpdateItem,
	BranchSummary,
	ForkRequestBody,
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
	constructor(_init?: string | number[]) {}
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

async function setupApiSpies(options: {
	branches: BranchSummary[];
	messagesByBranch: Record<number, MessageSummary[]>;
}) {
	const state = {
		branches: options.branches.map((branch) => ({ ...branch })),
		messagesByBranch: { ...options.messagesByBranch },
		nextBranchId:
			Math.max(0, ...options.branches.map((branch) => branch.id)) + 1,
		patchCalls: [] as BranchLayoutUpdateItem[][],
	};

	const apiClient = await import("#/lib/api-client.ts");

	vi.spyOn(apiClient, "listThreads").mockResolvedValue([
		{
			id: FIXTURE_THREAD_ID,
			owner_id: null,
			created_at: "2026-01-01T00:00:00Z",
		},
	]);

	vi.spyOn(apiClient, "listThreadBranches").mockImplementation(async () =>
		state.branches.map((b) => ({ ...b })),
	);

	vi.spyOn(apiClient, "listBranchMessagesPage").mockImplementation(
		async (branchId: number) => ({
			messages: [...(state.messagesByBranch[branchId] ?? [])],
			nextCursor: undefined,
		}),
	);

	vi.spyOn(apiClient, "updateThreadBranchesLayout").mockImplementation(
		async (_threadId: string, updates: readonly BranchLayoutUpdateItem[]) => {
			state.patchCalls.push([...updates]);
			const updated: BranchSummary[] = [];
			for (const item of updates) {
				const target = state.branches.find((b) => b.id === item.branch_id);
				if (target !== undefined) {
					target.pos_x = item.pos_x;
					target.pos_y = item.pos_y;
					if (item.width !== undefined) target.width = item.width;
					if (item.height !== undefined) target.height = item.height;
					updated.push({ ...target });
				}
			}
			return updated;
		},
	);

	vi.spyOn(apiClient, "forkBranch").mockImplementation(
		async (parentId: number, body: ForkRequestBody) => {
			const parent = state.branches.find((b) => b.id === parentId);
			const newId = state.nextBranchId++;
			const created: BranchSummary = {
				id: newId,
				thread_id: FIXTURE_THREAD_ID,
				parent_branch_id: parentId,
				fork_source_message_id: body.source_message_id,
				path: `${parent?.path ?? "root"}.${newId}`,
				is_streaming: false,
				stream_started_at: null,
				created_at: `2026-01-01T00:0${newId}:00Z`,
				pos_x: null,
				pos_y: null,
				width: null,
				height: null,
			};
			state.branches.push(created);
			state.messagesByBranch[newId] = [];
			return { branch: created, existing: false };
		},
	);

	return { state };
}

function getNodeByBranchId(branchId: number): Node<ChatBranchNodeData> {
	const node = latestFlowProps?.nodes?.find(
		(candidate) => candidate.data.branchId === branchId,
	);
	if (node === undefined) {
		throw new Error(`Expected flow node for branch ${branchId}`);
	}
	return node;
}

describe("Custom placement, instant fork spawn & Auto-arrange with Undo", () => {
	beforeEach(() => {
		latestFlowProps = null;
		fitViewSpy.mockClear();
		setCenterSpy.mockClear();
		currentViewport = { x: 0, y: 0, zoom: 1 };
		vi.mocked(toast.success).mockClear();
		vi.mocked(toast.error).mockClear();
		mockSearch = { thread: FIXTURE_THREAD_ID, branch: 1 };
		stubDomPolyfills();
		mockDesktopViewport();
	});

	afterEach(() => {
		cleanup();
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it("shows Fork only on completed assistant messages, locks it while streaming, and supports multiple forks from the same assistant message", async () => {
		const root = {
			...makeChatTestBranch(1, null, "root", null),
			pos_x: 100,
			pos_y: 100,
		};
		const streamingBranch = {
			...makeChatTestBranch(2, 1, "root.2", "m-asst-1"),
			is_streaming: true,
			pos_x: 600,
			pos_y: 100,
		};

		await setupApiSpies({
			branches: [root, streamingBranch],
			messagesByBranch: {
				1: [
					makeChatTestMessage("m-user-1", 1, "user", "User question"),
					makeChatTestMessage("m-asst-1", 1, "assistant", "Completed answer"),
					{
						...makeChatTestMessage("m-merge-1", 1, "assistant", "Merged note"),
						kind: "merge_block",
					},
				],
				2: [
					makeChatTestMessage(
						"m-asst-2",
						2,
						"assistant",
						"Streaming branch answer",
					),
				],
			},
		});

		renderShell();

		await waitFor(
			() => {
				expect(screen.getByText("Completed answer")).toBeTruthy();
				expect(screen.getByText("Streaming branch answer")).toBeTruthy();
			},
			{ timeout: 4000 },
		);

		const rootEl = document.querySelector(
			'[data-testid="chat-branch-node"][data-branch-id="1"]',
		) as HTMLElement;
		const rootForkButtons = within(rootEl).getAllByRole("button", {
			name: "Fork this reply into a new branch",
		});
		// Only the single completed assistant chat message gets a Fork button
		// (neither the user message nor the merge_block message).
		expect(rootForkButtons).toHaveLength(1);
		expect(rootForkButtons[0]!.hasAttribute("disabled")).toBe(false);

		const streamingEl = document.querySelector(
			'[data-testid="chat-branch-node"][data-branch-id="2"]',
		) as HTMLElement;
		const streamingForkButton = within(streamingEl).getByRole("button", {
			name: "Fork this reply into a new branch",
		});
		expect(streamingForkButton.hasAttribute("disabled")).toBe(true);
		expect(streamingForkButton.getAttribute("data-stream-locked")).toBe("true");

		// Fork twice from the same completed assistant message in root
		fireEvent.click(rootForkButtons[0]!);
		await waitFor(() => {
			expect(
				document.querySelector(
					'[data-testid="chat-branch-node"][data-branch-id="3"]',
				),
			).not.toBeNull();
		});

		fireEvent.click(rootForkButtons[0]!);
		await waitFor(() => {
			expect(
				document.querySelector(
					'[data-testid="chat-branch-node"][data-branch-id="4"]',
				),
			).not.toBeNull();
		});

		const pos3 = getNodeByBranchId(3).position;
		const pos4 = getNodeByBranchId(4).position;
		expect(
			rectsOverlap(
				{ x: pos3.x, y: pos3.y, width: CHAT_NODE_W, height: CHAT_NODE_H },
				{ x: pos4.x, y: pos4.y, width: CHAT_NODE_W, height: CHAT_NODE_H },
			),
		).toBe(false);
	});

	it("spawns a new fork collision-free without moving existing nodes, persists its position, auto-focuses its composer, and pans only when off-screen", async () => {
		const root = {
			...makeChatTestBranch(1, null, "root", null),
			pos_x: 100,
			pos_y: 100,
		};
		const existingNeighbor = {
			...makeChatTestBranch(2, 1, "root.2", "m-asst-1"),
			pos_x: 100 + CHAT_NODE_W + SPATIAL_HORIZONTAL_GAP,
			pos_y: 100,
		};

		const { state } = await setupApiSpies({
			branches: [root, existingNeighbor],
			messagesByBranch: {
				1: [
					makeChatTestMessage("m-user-1", 1, "user", "Explain spatial canvas"),
					makeChatTestMessage("m-asst-1", 1, "assistant", "Spatial answer"),
				],
				2: [],
			},
		});

		renderShell();

		await waitFor(
			() => {
				expect(screen.getByText("Spatial answer")).toBeTruthy();
			},
			{ timeout: 4000 },
		);

		// Make the canvas container large enough so a window at x=556, y=620 is OFF-SCREEN vertically (height 500)
		const canvasEl = screen.getByTestId("chat-branch-canvas");
		vi.spyOn(canvasEl, "getBoundingClientRect").mockReturnValue({
			x: 0,
			y: 0,
			top: 0,
			left: 0,
			right: 1200,
			bottom: 500,
			width: 1200,
			height: 500,
			toJSON: () => ({}),
		});

		const rootEl = document.querySelector(
			'[data-testid="chat-branch-node"][data-branch-id="1"]',
		) as HTMLElement;
		const forkBtn = within(rootEl).getByRole("button", {
			name: "Fork this reply into a new branch",
		});

		setCenterSpy.mockClear();
		fireEvent.click(forkBtn);

		await waitFor(() => {
			expect(
				document.querySelector(
					'[data-testid="chat-branch-node"][data-branch-id="3"]',
				),
			).not.toBeNull();
		});

		// Existing windows did not move
		expect(getNodeByBranchId(1).position).toEqual({ x: 100, y: 100 });
		expect(getNodeByBranchId(2).position).toEqual({
			x: existingNeighbor.pos_x,
			y: existingNeighbor.pos_y,
		});

		// New fork (id 3) is collision-free against both existing windows
		const pos3 = getNodeByBranchId(3).position;
		expect(
			rectsOverlap(
				{ x: pos3.x, y: pos3.y, width: CHAT_NODE_W, height: CHAT_NODE_H },
				{ x: 100, y: 100, width: CHAT_NODE_W, height: CHAT_NODE_H },
			),
		).toBe(false);
		expect(
			rectsOverlap(
				{ x: pos3.x, y: pos3.y, width: CHAT_NODE_W, height: CHAT_NODE_H },
				{
					x: existingNeighbor.pos_x,
					y: existingNeighbor.pos_y,
					width: CHAT_NODE_W,
					height: CHAT_NODE_H,
				},
			),
		).toBe(false);

		// Initial position persisted to Postgres
		await waitFor(() => {
			expect(state.patchCalls.length).toBeGreaterThanOrEqual(1);
		});
		const lastPatch = state.patchCalls[state.patchCalls.length - 1]!;
		expect(lastPatch).toEqual(
			expect.arrayContaining([
				expect.objectContaining({
					branch_id: 3,
					pos_x: pos3.x,
					pos_y: pos3.y,
				}),
			]),
		);

		// Composer in newly spawned branch is auto-focused
		const newBranchEl = document.querySelector(
			'[data-testid="chat-branch-node"][data-branch-id="3"]',
		) as HTMLElement;
		const newComposer = within(newBranchEl).getByLabelText(
			"Message this branch",
		);
		await waitFor(() => {
			expect(document.activeElement).toBe(newComposer);
		});

		// Spawned off-screen (y > 500) -> panned into view via setCenter
		expect(setCenterSpy).toHaveBeenCalledTimes(1);

		// Now expand viewport so next fork spawns inside viewport -> should NOT pan
		vi.spyOn(canvasEl, "getBoundingClientRect").mockReturnValue({
			x: 0,
			y: 0,
			top: 0,
			left: 0,
			right: 3000,
			bottom: 3000,
			width: 3000,
			height: 3000,
			toJSON: () => ({}),
		});
		currentViewport = { x: 800, y: 800, zoom: 1 };
		setCenterSpy.mockClear();

		fireEvent.click(forkBtn);
		await waitFor(() => {
			expect(
				document.querySelector(
					'[data-testid="chat-branch-node"][data-branch-id="4"]',
				),
			).not.toBeNull();
		});
		expect(setCenterSpy).not.toHaveBeenCalled();
	});

	it("Auto-arranges visible windows into a left-to-right tree ordered by source message and restores prior manual positions on Undo", async () => {
		const root = {
			...makeChatTestBranch(1, null, "root", null),
			pos_x: 240,
			pos_y: 180,
		};
		const childFromLater = {
			...makeChatTestBranch(2, 1, "root.2", "m-asst-2"),
			pos_x: 50,
			pos_y: 40,
			created_at: "2026-01-01T00:01:00Z",
		};
		const childFromEarlier = {
			...makeChatTestBranch(3, 1, "root.3", "m-asst-1"),
			pos_x: 120,
			pos_y: 260,
			created_at: "2026-01-01T00:02:00Z",
		};

		const { state } = await setupApiSpies({
			branches: [root, childFromLater, childFromEarlier],
			messagesByBranch: {
				1: [
					makeChatTestMessage("m-user-1", 1, "user", "First Q"),
					makeChatTestMessage("m-asst-1", 1, "assistant", "First A"),
					makeChatTestMessage("m-user-2", 1, "user", "Second Q"),
					makeChatTestMessage("m-asst-2", 1, "assistant", "Second A"),
				],
				2: [],
				3: [],
			},
		});

		renderShell();

		await waitFor(
			() => {
				expect(screen.getByText("Second A")).toBeTruthy();
			},
			{ timeout: 4000 },
		);

		const autoArrangeButton = screen.getByRole("button", {
			name: "Auto-arrange",
		});
		fireEvent.click(autoArrangeButton);

		// Tree is now left-to-right with earlier source message (branch 3) above later (branch 2)
		await waitFor(() => {
			const p1 = getNodeByBranchId(1).position;
			const p2 = getNodeByBranchId(2).position;
			const p3 = getNodeByBranchId(3).position;
			expect(p3.x).toBeGreaterThan(p1.x);
			expect(p2.x).toBe(p3.x);
			expect(p3.y).toBeLessThan(p2.y);
		});

		// Persisted arranged positions to Postgres
		await waitFor(() => {
			expect(state.patchCalls.length).toBeGreaterThanOrEqual(1);
		});

		// Undo toast was shown
		expect(vi.mocked(toast.success)).toHaveBeenCalledWith(
			"Canvas auto-arranged",
			expect.objectContaining({
				action: expect.objectContaining({
					label: "Undo",
					onClick: expect.any(Function),
				}),
			}),
		);

		// Trigger Undo from the toast action
		const toastCall = vi.mocked(toast.success).mock.calls[0];
		const toastOptions = toastCall?.[1] as {
			action: { label: string; onClick: () => void };
		};
		toastOptions.action.onClick();

		// Restores exact prior manual positions in UI
		await waitFor(() => {
			expect(getNodeByBranchId(1).position).toEqual({ x: 240, y: 180 });
			expect(getNodeByBranchId(2).position).toEqual({ x: 50, y: 40 });
			expect(getNodeByBranchId(3).position).toEqual({ x: 120, y: 260 });
		});

		// Persists restored positions to Postgres
		await waitFor(() => {
			expect(state.patchCalls.length).toBeGreaterThanOrEqual(2);
		});
		const undoPatch = state.patchCalls[state.patchCalls.length - 1]!;
		expect(undoPatch).toEqual(
			expect.arrayContaining([
				expect.objectContaining({ branch_id: 1, pos_x: 240, pos_y: 180 }),
				expect.objectContaining({ branch_id: 2, pos_x: 50, pos_y: 40 }),
				expect.objectContaining({ branch_id: 3, pos_x: 120, pos_y: 260 }),
			]),
		);
	});
});
