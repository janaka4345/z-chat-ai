import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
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

const fitViewSpy = vi.fn().mockResolvedValue(true);
const setViewportSpy = vi.fn().mockResolvedValue(true);
let currentViewport = { x: 0, y: 0, zoom: 1 };

vi.mock("@xyflow/react", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@xyflow/react")>();
	return {
		...actual,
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
import type { BranchSummary, MessageSummary } from "#/lib/api-client.ts";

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

describe("direct multi-window interaction & stable chat nodes", () => {
	let branchesState: BranchSummary[];
	let messagesByBranch: Map<number, MessageSummary[]>;
	let streamBranchMessage: Mock;

	beforeEach(async () => {
		stubDomPolyfills();
		mockDesktopViewport();
		fitViewSpy.mockClear();
		setViewportSpy.mockClear();
		currentViewport = { x: 0, y: 0, zoom: 1 };
		mockSearch = { thread: FIXTURE_THREAD_ID, branch: 1 };

		branchesState = [
			makeChatTestBranch(1, null, "root"),
			makeChatTestBranch(2, 1, "root.a", "1-2"),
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
		]);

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

		vi.spyOn(apiClient, "listBranchMessagesPage").mockImplementation(
			async (branchId: number) => ({
				messages: [...(messagesByBranch.get(branchId) ?? [])],
				nextCursor: undefined,
			}),
		);

		let counter = 100;
		streamBranchMessage = vi
			.spyOn(apiClient, "streamBranchMessage")
			.mockImplementation(async function* (branchId: number, content: string) {
				const userMessage = makeChatTestMessage(
					`u-${counter++}`,
					branchId,
					"user",
					content,
				);
				const assistantId = `a-${counter++}`;
				messagesByBranch.set(branchId, [
					...(messagesByBranch.get(branchId) ?? []),
					userMessage,
				]);
				yield { type: "token" as const, delta: "Reply for " };
				yield { type: "token" as const, delta: `branch ${branchId}` };
				messagesByBranch.set(branchId, [
					...(messagesByBranch.get(branchId) ?? []),
					makeChatTestMessage(
						assistantId,
						branchId,
						"assistant",
						`Reply for branch ${branchId}`,
					),
				]);
				yield { type: "done" as const, message_id: assistantId };
			});
	});

	afterEach(() => {
		cleanup();
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
		forceRouterRerender = null;
	});

	it("keeps mounted chat window nodes stable without remounting across active-branch and streaming updates", async () => {
		renderShell();
		await waitForCanvasReady();

		const rootNodeBefore = getBranchNode(1);
		const rootComposerBefore = within(rootNodeBefore).getByLabelText(
			"Message this branch",
		) as HTMLTextAreaElement;

		fireEvent.change(rootComposerBefore, {
			target: { value: "Unsent draft in root" },
		});

		const childNode = getBranchNode(2);
		const childComposer = within(childNode).getByLabelText(
			"Message this branch",
		);
		fireEvent.focus(childComposer);
		fireEvent.change(childComposer, { target: { value: "Hello child" } });
		fireEvent.keyDown(childComposer, { key: "Enter", shiftKey: false });

		await waitFor(() => {
			expect(mockSearch.branch).toBe(2);
			expect(streamBranchMessage).toHaveBeenCalledWith(
				2,
				"Hello child",
				expect.any(Object),
			);
		});

		const rootNodeAfter = getBranchNode(1);
		const rootComposerAfter = within(rootNodeAfter).getByLabelText(
			"Message this branch",
		) as HTMLTextAreaElement;

		expect(rootNodeAfter).toBe(rootNodeBefore);
		expect(rootComposerAfter.value).toBe("Unsent draft in root");
	});

	it("allows direct typing and sending in any visible chat window without an unlock click and without dimming inactive windows", async () => {
		renderShell();
		await waitForCanvasReady();

		const rootNode = getBranchNode(1);
		const childNode = getBranchNode(2);

		expect(rootNode.getAttribute("data-active")).toBe("true");
		expect(childNode.getAttribute("data-active")).toBe("false");
		expect(childNode.className).not.toContain("opacity-");
		expect(
			within(childNode).getByTestId("chat-branch-node-content").className,
		).not.toContain("pointer-events-none");

		const rootComposer = within(rootNode).getByLabelText("Message this branch");
		const childComposer = within(childNode).getByLabelText(
			"Message this branch",
		);
		expect(rootComposer).toBeTruthy();
		expect(childComposer).toBeTruthy();

		// Type and send directly in the inactive child window without clicking to unlock first
		fireEvent.change(childComposer, {
			target: { value: "Direct child message" },
		});
		fireEvent.keyDown(childComposer, { key: "Enter", shiftKey: false });

		await waitFor(() => {
			expect(streamBranchMessage).toHaveBeenCalledWith(
				2,
				"Direct child message",
				expect.any(Object),
			);
		});
	});

	it("renders only own messages plus a compact fork-origin header chip in sub-chat windows", async () => {
		renderShell();
		await waitForCanvasReady();

		const rootNode = getBranchNode(1);
		const childNode = getBranchNode(2);

		expect(within(rootNode).queryByTestId("fork-origin-chip")).toBeNull();
		expect(
			within(rootNode).getByText("Rephrase the chatbot value prop"),
		).toBeTruthy();

		const chip = within(childNode).getByTestId("fork-origin-chip");
		expect(chip.textContent).toContain("Branch root");
		expect(chip.textContent).toContain(
			"This AI chatbot optimizes communication",
		);

		expect(within(childNode).getByText("What about optimizers?")).toBeTruthy();
		expect(
			within(childNode).queryByText("Rephrase the chatbot value prop"),
		).toBeNull();
		expect(
			within(childNode).queryByLabelText("Continued from fork"),
		).toBeNull();
	});

	it("traps plain wheel scrolling inside every visible window's message list and zooms on Ctrl/Cmd+wheel", async () => {
		renderShell();
		await waitForCanvasReady();

		const childNode = getBranchNode(2);
		const scrollContainer = within(childNode).getByTestId(
			"chat-message-scroll-area",
		);
		expect(scrollContainer.className).toContain("nowheel");

		// Messages inside remain non-draggable
		const messageText = within(scrollContainer).getByText(
			"What about optimizers?",
		);
		expect(messageText.closest('[draggable="true"]')).toBeNull();

		// Plain wheel does not zoom the canvas
		const plainWheel = new WheelEvent("wheel", {
			deltaY: -100,
			bubbles: true,
			cancelable: true,
		});
		scrollContainer.dispatchEvent(plainWheel);
		expect(setViewportSpy).not.toHaveBeenCalled();

		// Ctrl+wheel zooms the canvas around the pointer position
		const ctrlWheel = new WheelEvent("wheel", {
			deltaY: -100,
			clientX: 300,
			clientY: 200,
			ctrlKey: true,
			bubbles: true,
			cancelable: true,
		});
		scrollContainer.dispatchEvent(ctrlWheel);
		expect(ctrlWheel.defaultPrevented).toBe(true);
		expect(setViewportSpy).toHaveBeenCalledWith(
			expect.objectContaining({ zoom: expect.any(Number) }),
		);
		expect(currentViewport.zoom).toBeGreaterThan(1);
		expect(currentViewport.x).toBeLessThan(0);
		expect(currentViewport.y).toBeLessThan(0);
	});

	it("does not trigger automatic fitView when clicking or typing in an already-visible window, while initial load and breadcrumbs still pan", async () => {
		renderShell();
		await waitForCanvasReady();

		// Initial thread load triggers overview fitView
		await waitFor(() => {
			expect(fitViewSpy).toHaveBeenCalledTimes(1);
		});
		fitViewSpy.mockClear();

		// Clicking and focusing/typing in an already-visible window does NOT trigger fitView
		const childNode = getBranchNode(2);
		fireEvent.click(childNode);
		const childComposer = within(childNode).getByLabelText(
			"Message this branch",
		);
		fireEvent.focus(childComposer);
		fireEvent.change(childComposer, { target: { value: "Typing here" } });

		await waitFor(() => {
			expect(mockSearch.branch).toBe(2);
			expect(getBranchNode(2).getAttribute("data-active")).toBe("true");
		});
		expect(fitViewSpy).not.toHaveBeenCalled();

		// Explicit breadcrumb navigation DOES pan to the selected branch
		const breadcrumbs = screen.getByTestId("canvas-breadcrumb-overlay");
		fireEvent.click(
			within(breadcrumbs).getByRole("button", { name: "Branch root" }),
		);

		await waitFor(() => {
			expect(mockSearch.branch).toBe(1);
			expect(fitViewSpy).toHaveBeenCalledWith(
				expect.objectContaining({
					nodes: [{ id: "1" }],
				}),
			);
		});

		// Explicit minimap node navigation DOES pan to the selected branch
		fitViewSpy.mockClear();
		const minimapNode2 = screen.getByTestId("minimap-node-2");
		fireEvent.click(minimapNode2);

		await waitFor(() => {
			expect(mockSearch.branch).toBe(2);
			expect(fitViewSpy).toHaveBeenCalledWith(
				expect.objectContaining({
					nodes: [{ id: "2" }],
				}),
			);
		});
	});
});
