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

let capturedDragHandlers: {
	onNodeDragStart?: (...args: unknown[]) => void;
	onNodeDrag?: (...args: unknown[]) => void;
	onNodeDragStop?: (...args: unknown[]) => void;
} = {};

const fitViewSpy = vi.fn().mockResolvedValue(true);
const setViewportSpy = vi.fn().mockResolvedValue(true);
let currentViewport = { x: 0, y: 0, zoom: 1 };

vi.mock("@xyflow/react", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@xyflow/react")>();
	return {
		...actual,
		ReactFlow: (props: Record<string, unknown>) => {
			const ActualReactFlow = actual.ReactFlow;
			capturedDragHandlers = {
				onNodeDragStart: props.onNodeDragStart as
					| ((...args: unknown[]) => void)
					| undefined,
				onNodeDrag: props.onNodeDrag as
					| ((...args: unknown[]) => void)
					| undefined,
				onNodeDragStop: props.onNodeDragStop as
					| ((...args: unknown[]) => void)
					| undefined,
			};
			return <ActualReactFlow {...(props as Record<string, unknown>)} />;
		},
		useReactFlow: () => {
			const flow = actual.useReactFlow();
			return {
				...flow,
				fitView: fitViewSpy,
				getViewport: () => currentViewport,
				setViewport: setViewportSpy.mockImplementation(
					async (next: { x: number; y: number; zoom: number }) => {
						currentViewport = next;
						return true;
					},
				),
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
	BranchSummary,
	MessageSummary,
	StreamEvent,
} from "#/lib/api-client.ts";

const FIXTURE_THREAD_ID = "00000000-0000-4000-8000-000000000099";

let mockSearch: { thread?: string; branch?: number } = {
	thread: FIXTURE_THREAD_ID,
	branch: 1,
};
let forceRouterRerender: (() => void) | null = null;

vi.mock("#/routes/index.tsx", () => ({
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

type ControlledStream = {
	branchId: number;
	content: string;
	signal?: AbortSignal;
	push: (event: StreamEvent) => void;
	finish: () => void;
};

function createControlledStream(
	branchId: number,
	content: string,
	signal?: AbortSignal,
): {
	iterator: AsyncGenerator<StreamEvent, void, void>;
	control: ControlledStream;
} {
	const queue: StreamEvent[] = [];
	let resolver: (() => void) | null = null;
	let done = false;

	const wake = () => {
		const fn = resolver;
		resolver = null;
		fn?.();
	};

	const control: ControlledStream = {
		branchId,
		content,
		signal,
		push(event) {
			queue.push(event);
			wake();
		},
		finish() {
			done = true;
			wake();
		},
	};

	async function* generator(): AsyncGenerator<StreamEvent, void, void> {
		while (true) {
			if (queue.length > 0) {
				yield queue.shift()!;
				continue;
			}
			if (done) {
				return;
			}
			await new Promise<void>((resolve) => {
				resolver = resolve;
			});
		}
	}

	return { iterator: generator(), control };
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

function getBranchNode(branchId: number): HTMLElement {
	const node = document.querySelector(
		`[data-testid="chat-branch-node"][data-branch-id="${branchId}"]`,
	);
	if (node === null) {
		throw new Error(`Chat branch node ${branchId} not found`);
	}
	return node as HTMLElement;
}

describe("06: independent concurrent per-branch streaming", () => {
	let branchesState: BranchSummary[];
	let messagesByBranch: Map<number, MessageSummary[]>;
	let streamsByBranch: Map<number, ControlledStream[]>;
	let streamBranchMessage: Mock;
	let forkBranch: Mock;
	let nextBranchId: number;
	let nextMessageCounter: number;

	beforeEach(async () => {
		stubDomPolyfills();
		mockDesktopViewport();
		capturedDragHandlers = {};
		fitViewSpy.mockClear();
		setViewportSpy.mockClear();
		currentViewport = { x: 0, y: 0, zoom: 1 };
		mockSearch = { thread: FIXTURE_THREAD_ID, branch: 1 };
		nextBranchId = 10;
		nextMessageCounter = 200;

		branchesState = [
			makeChatTestBranch(1, null, "root"),
			makeChatTestBranch(2, 1, "root.a", "1-2"),
			makeChatTestBranch(3, 1, "root.b", "1-2"),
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
				[
					makeChatTestMessage("2-1", 2, "user", "Branch A question"),
					makeChatTestMessage("2-2", 2, "assistant", "Branch A reply"),
				],
			],
			[
				3,
				[
					makeChatTestMessage("3-1", 3, "user", "Branch B question"),
					makeChatTestMessage("3-2", 3, "assistant", "Branch B reply"),
				],
			],
		]);
		streamsByBranch = new Map();

		const apiClient = await import("#/lib/api-client.ts");

		vi.spyOn(apiClient, "listThreads").mockResolvedValue([
			{
				id: FIXTURE_THREAD_ID,
				owner_id: null,
				created_at: "2026-06-03T00:00:00.000Z",
			},
		]);

		vi.spyOn(apiClient, "listThreadBranches").mockImplementation(async () => [
			...branchesState,
		]);

		vi.spyOn(apiClient, "listBranchMessages").mockImplementation(
			async (branchId: number) => [...(messagesByBranch.get(branchId) ?? [])],
		);

		vi.spyOn(apiClient, "updateThreadBranchesLayout").mockResolvedValue([]);

		forkBranch = vi
			.spyOn(apiClient, "forkBranch")
			.mockImplementation(async (branchId, body) => {
				const parent = branchesState.find((b) => b.id === branchId);
				const child = makeChatTestBranch(
					nextBranchId,
					branchId,
					`${parent?.path ?? "root"}.child${nextBranchId}`,
					body.source_message_id,
				);
				nextBranchId += 1;
				branchesState = [...branchesState, child];
				messagesByBranch.set(child.id, []);
				return { branch: child, existing: false };
			});

		streamBranchMessage = vi
			.spyOn(apiClient, "streamBranchMessage")
			.mockImplementation(
				(
					branchId: number,
					content: string,
					options?: { signal?: AbortSignal },
				) => {
					const userMsg = makeChatTestMessage(
						`u-${nextMessageCounter++}`,
						branchId,
						"user",
						content,
					);
					messagesByBranch.set(branchId, [
						...(messagesByBranch.get(branchId) ?? []),
						userMsg,
					]);
					const { iterator, control } = createControlledStream(
						branchId,
						content,
						options?.signal,
					);
					const list = streamsByBranch.get(branchId) ?? [];
					list.push(control);
					streamsByBranch.set(branchId, list);
					return iterator;
				},
			);
	});

	afterEach(() => {
		cleanup();
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		forceRouterRerender = null;
	});

	it("does not abort an active stream when switching focus to another window, dragging, or panning", async () => {
		renderShell();
		await waitForCanvasReady();

		const rootNode = getBranchNode(1);
		const rootComposer = within(rootNode).getByLabelText("Message this branch");

		fireEvent.change(rootComposer, { target: { value: "Stream in root" } });
		fireEvent.keyDown(rootComposer, { key: "Enter", shiftKey: false });

		await waitFor(() => {
			expect(streamsByBranch.get(1)).toHaveLength(1);
		});
		const rootStream = streamsByBranch.get(1)![0]!;
		expect(rootStream.signal?.aborted).toBe(false);
		expect(within(rootNode).getByText("Response in progress")).toBeTruthy();

		// Switch focus to branch 2
		const branch2Node = getBranchNode(2);
		fireEvent.click(branch2Node);
		const branch2Composer = within(branch2Node).getByLabelText(
			"Message this branch",
		);
		fireEvent.focus(branch2Composer);

		await waitFor(() => {
			expect(mockSearch.branch).toBe(2);
		});
		expect(rootStream.signal?.aborted).toBe(false);

		// Simulate dragging window 2 and panning the canvas
		act(() => {
			capturedDragHandlers.onNodeDragStart?.(
				{ altKey: false },
				{ id: "2", position: { x: 400, y: 0 }, data: { branchId: 2 } },
			);
			capturedDragHandlers.onNodeDrag?.(
				{ altKey: false },
				{ id: "2", position: { x: 520, y: 80 }, data: { branchId: 2 } },
			);
			capturedDragHandlers.onNodeDragStop?.(
				{ altKey: false },
				{ id: "2", position: { x: 520, y: 80 }, data: { branchId: 2 } },
			);
		});
		expect(rootStream.signal?.aborted).toBe(false);

		// Stream tokens into root while branch 2 remains focused
		act(() => {
			rootStream.push({ type: "token", delta: "Still streaming in root!" });
		});

		await waitFor(() => {
			expect(
				within(getBranchNode(1)).getByText("Still streaming in root!"),
			).toBeTruthy();
		});
		expect(
			within(getBranchNode(2)).queryByText("Still streaming in root!"),
		).toBeNull();

		// Finish root stream and verify persisted message appears in root
		const assistantId = `a-${nextMessageCounter++}`;
		messagesByBranch.set(1, [
			...(messagesByBranch.get(1) ?? []),
			makeChatTestMessage(
				assistantId,
				1,
				"assistant",
				"Still streaming in root!",
			),
		]);
		act(() => {
			rootStream.push({ type: "done", message_id: assistantId });
			rootStream.finish();
		});

		await waitFor(() => {
			expect(
				within(getBranchNode(1)).queryByText("Response in progress"),
			).toBeNull();
			expect(
				within(getBranchNode(1)).getByText("Still streaming in root!"),
			).toBeTruthy();
		});
	});

	it("streams concurrently in two distinct chat windows with independent indicators, warnings, and errors", async () => {
		renderShell();
		await waitForCanvasReady();

		// Send in branch 2
		const branch2Composer = within(getBranchNode(2)).getByLabelText(
			"Message this branch",
		);
		fireEvent.change(branch2Composer, { target: { value: "Ask branch A" } });
		fireEvent.keyDown(branch2Composer, { key: "Enter", shiftKey: false });

		await waitFor(() => {
			expect(streamsByBranch.get(2)).toHaveLength(1);
		});

		// Immediately send in branch 3 while branch 2 is still streaming
		const branch3Composer = within(getBranchNode(3)).getByLabelText(
			"Message this branch",
		);
		fireEvent.change(branch3Composer, { target: { value: "Ask branch B" } });
		fireEvent.keyDown(branch3Composer, { key: "Enter", shiftKey: false });

		await waitFor(() => {
			expect(streamsByBranch.get(3)).toHaveLength(1);
		});

		const stream2 = streamsByBranch.get(2)![0]!;
		const stream3 = streamsByBranch.get(3)![0]!;
		expect(stream2.signal?.aborted).toBe(false);
		expect(stream3.signal?.aborted).toBe(false);

		// Both show independent streaming indicators; branch 1 does not
		expect(
			within(getBranchNode(2)).getByText("Response in progress"),
		).toBeTruthy();
		expect(
			within(getBranchNode(3)).getByText("Response in progress"),
		).toBeTruthy();
		expect(
			within(getBranchNode(1)).queryByText("Response in progress"),
		).toBeNull();

		// Interleave tokens into both windows
		act(() => {
			stream2.push({ type: "token", delta: "Token from A" });
			stream3.push({ type: "token", delta: "Token from B" });
		});

		await waitFor(() => {
			expect(within(getBranchNode(2)).getByText("Token from A")).toBeTruthy();
			expect(within(getBranchNode(3)).getByText("Token from B")).toBeTruthy();
		});
		expect(within(getBranchNode(2)).queryByText("Token from B")).toBeNull();
		expect(within(getBranchNode(3)).queryByText("Token from A")).toBeNull();

		// Finish branch 2 with warning; branch 3 stays streaming
		const a2Id = `a-${nextMessageCounter++}`;
		messagesByBranch.set(2, [
			...(messagesByBranch.get(2) ?? []),
			makeChatTestMessage(a2Id, 2, "assistant", "Token from A"),
		]);
		act(() => {
			stream2.push({
				type: "done",
				message_id: a2Id,
				warning: { message: "Branch A summarized" },
			});
			stream2.finish();
		});

		await waitFor(() => {
			expect(
				within(getBranchNode(2)).queryByText("Response in progress"),
			).toBeNull();
			expect(
				within(getBranchNode(2)).getByText("Branch A summarized"),
			).toBeTruthy();
		});
		expect(
			within(getBranchNode(3)).getByText("Response in progress"),
		).toBeTruthy();
		expect(
			within(getBranchNode(3)).queryByText("Branch A summarized"),
		).toBeNull();

		// Finish branch 3 with error; branch 2 has no error
		const a3Id = `a-${nextMessageCounter++}`;
		messagesByBranch.set(3, [
			...(messagesByBranch.get(3) ?? []),
			makeChatTestMessage(a3Id, 3, "assistant", "Token from B"),
		]);
		act(() => {
			stream3.push({
				type: "done",
				message_id: a3Id,
				error: { message: "Branch B interrupted" },
			});
			stream3.finish();
		});

		await waitFor(() => {
			expect(
				within(getBranchNode(3)).queryByText("Response in progress"),
			).toBeNull();
			expect(
				within(getBranchNode(3)).getByText("Branch B interrupted"),
			).toBeTruthy();
		});
		expect(
			within(getBranchNode(2)).queryByText("Branch B interrupted"),
		).toBeNull();
	});

	it("blocks forking and duplicate sends on a streaming branch while keeping sibling branches forkable and sendable", async () => {
		renderShell();
		await waitForCanvasReady();

		// Start streaming on branch 2
		const branch2Node = getBranchNode(2);
		const branch2Composer = within(branch2Node).getByLabelText(
			"Message this branch",
		) as HTMLTextAreaElement;
		fireEvent.change(branch2Composer, { target: { value: "Stream A" } });
		fireEvent.keyDown(branch2Composer, { key: "Enter", shiftKey: false });

		await waitFor(() => {
			expect(streamsByBranch.get(2)).toHaveLength(1);
		});
		const stream2 = streamsByBranch.get(2)![0]!;

		// Branch 2 fork button and composer are locked
		const branch2ForkBtn = within(branch2Node).getByLabelText(
			"Fork this reply into a new branch",
		) as HTMLButtonElement;
		expect(branch2ForkBtn.disabled).toBe(true);
		expect(branch2ForkBtn.getAttribute("data-stream-locked")).toBe("true");
		expect(branch2Composer.disabled).toBe(true);

		// Attempting a duplicate send on branch 2 is ignored and does not abort stream 2
		fireEvent.keyDown(branch2Composer, { key: "Enter", shiftKey: false });
		expect(streamsByBranch.get(2)).toHaveLength(1);
		expect(stream2.signal?.aborted).toBe(false);

		// Sibling branch 3 remains forkable and sendable
		const branch3Node = getBranchNode(3);
		const branch3ForkBtn = within(branch3Node).getByLabelText(
			"Fork this reply into a new branch",
		) as HTMLButtonElement;
		const branch3Composer = within(branch3Node).getByLabelText(
			"Message this branch",
		) as HTMLTextAreaElement;
		expect(branch3ForkBtn.disabled).toBe(false);
		expect(branch3ForkBtn.getAttribute("data-stream-locked")).toBe("false");
		expect(branch3Composer.disabled).toBe(false);

		// Fork sibling branch 3 while branch 2 is actively streaming
		fireEvent.click(branch3ForkBtn);
		await waitFor(() => {
			expect(forkBranch).toHaveBeenCalledWith(
				3,
				expect.objectContaining({ source_message_id: "3-2" }),
			);
		});
		expect(stream2.signal?.aborted).toBe(false);

		// Also send a message on sibling branch 3 while branch 2 is still streaming
		fireEvent.change(branch3Composer, { target: { value: "Stream B" } });
		fireEvent.keyDown(branch3Composer, { key: "Enter", shiftKey: false });
		await waitFor(() => {
			expect(streamBranchMessage).toHaveBeenCalledWith(
				3,
				"Stream B",
				expect.objectContaining({ signal: expect.any(AbortSignal) }),
			);
		});
		expect(stream2.signal?.aborted).toBe(false);

		// Cleanly finish both streams
		act(() => {
			stream2.push({ type: "done", message_id: "a-done-2" });
			stream2.finish();
			const stream3 = streamsByBranch.get(3)![0]!;
			stream3.push({ type: "done", message_id: "a-done-3" });
			stream3.finish();
		});
	});
});
