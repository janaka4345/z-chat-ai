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
import {
	MarkerType,
	type Node,
	Position,
	type ReactFlowProps,
} from "@xyflow/react";
import {
	afterEach,
	beforeEach,
	describe,
	expect,
	it,
	type Mock,
	vi,
} from "vitest";

import {
	CHAT_BRANCH_EDGE_TYPE,
	type ChatBranchFlowEdge,
} from "#/features/canvas/chat/chat-branch-edge.tsx";
import type { ChatBranchNodeData } from "#/features/canvas/chat/lib/chat-graph-layout.ts";

let latestFlowProps: ReactFlowProps<
	Node<ChatBranchNodeData>,
	ChatBranchFlowEdge
> | null = null;
const setCenterMock = vi.fn().mockResolvedValue(true);
const fitViewMock = vi.fn().mockResolvedValue(true);
let mockViewport = { x: 0, y: 0, zoom: 1 };

vi.mock("@xyflow/react", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@xyflow/react")>();
	return {
		...actual,
		ReactFlow: (
			props: ReactFlowProps<Node<ChatBranchNodeData>, ChatBranchFlowEdge>,
		) => {
			latestFlowProps = props;
			const ActualReactFlow = actual.ReactFlow;
			const EdgeComponent = props.edgeTypes?.[CHAT_BRANCH_EDGE_TYPE];
			return (
				<>
					<ActualReactFlow {...props} />
					{EdgeComponent && props.edges && props.edges.length > 0 ? (
						<svg data-testid="test-rendered-edges" aria-hidden>
							{props.edges.map((edge) => (
								<EdgeComponent
									key={edge.id}
									id={edge.id}
									type={edge.type ?? CHAT_BRANCH_EDGE_TYPE}
									source={edge.source}
									target={edge.target}
									sourceX={360}
									sourceY={240}
									targetX={460}
									targetY={40}
									sourcePosition={
										edge.data?.sourceSide === "left"
											? Position.Left
											: Position.Right
									}
									targetPosition={
										edge.data?.targetSide === "right"
											? Position.Right
											: Position.Left
									}
									markerEnd="url(#arrow)"
									style={edge.style}
									data={edge.data}
									selected={false}
									animated={false}
									selectable={true}
									deletable={false}
								/>
							))}
						</svg>
					) : null}
				</>
			);
		},
		useReactFlow: () => {
			const flow = actual.useReactFlow();
			return {
				...flow,
				fitView: fitViewMock,
				setCenter: setCenterMock,
				getViewport: () => mockViewport,
			};
		},
	};
});

import { ChatBranchCanvas } from "#/features/canvas/chat/chat-branch-canvas.tsx";
import { CLAMPED_EDGE_Z_INDEX } from "#/features/canvas/chat/hooks/use-dynamic-chat-edges.ts";
import {
	makeChatTestBranch,
	makeChatTestMessage,
} from "#/features/canvas/chat/lib/test-fixtures.ts";
import type { BranchSummary, MessageSummary } from "#/lib/api-client.ts";

const THREAD_ID = "00000000-0000-4000-8000-000000000055";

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
		"(prefers-reduced-motion: reduce)": false,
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

function mockRect(top: number, bottom: number, left = 0, width = 360): DOMRect {
	return {
		top,
		bottom,
		left,
		right: left + width,
		width,
		height: bottom - top,
		x: left,
		y: top,
		toJSON: () => ({}),
	} as DOMRect;
}

function setupFetch(
	branches: readonly BranchSummary[],
	messagesByBranch: Record<number, MessageSummary[]>,
) {
	const fetchMock = vi
		.fn()
		.mockImplementation((input: string | URL, init?: RequestInit) => {
			const url = String(input);
			const method = (init?.method ?? "GET").toUpperCase();

			if (method === "GET" && url.includes(`/threads/${THREAD_ID}/branches`)) {
				return Promise.resolve(
					new Response(JSON.stringify(branches), { status: 200 }),
				);
			}
			const messagesMatch = url.match(/\/branches\/(\d+)\/messages/);
			if (method === "GET" && messagesMatch !== null) {
				const branchId = Number(messagesMatch[1]);
				return Promise.resolve(
					new Response(JSON.stringify(messagesByBranch[branchId] ?? []), {
						status: 200,
					}),
				);
			}
			if (method === "PATCH" && url.includes("/branches/layout")) {
				return Promise.resolve(
					new Response(JSON.stringify({ updated: 1 }), { status: 200 }),
				);
			}
			return Promise.resolve(
				new Response(JSON.stringify({ detail: `Unhandled ${method} ${url}` }), {
					status: 404,
				}),
			);
		});

	vi.stubGlobal("fetch", fetchMock);
	return fetchMock as Mock;
}

function renderCanvas(branches: readonly BranchSummary[]) {
	const queryClient = new QueryClient({
		defaultOptions: {
			queries: { retry: false },
			mutations: { retry: false },
		},
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<ChatBranchCanvas
				threadId={THREAD_ID}
				activeBranchId={1}
				onActiveBranchChange={vi.fn()}
				branchesOverride={branches}
			/>
		</QueryClientProvider>,
	);
}

function getFlowNode(branchId: number): Node<ChatBranchNodeData> {
	const node = latestFlowProps?.nodes?.find((n) => n.id === String(branchId));
	if (node === undefined) {
		throw new Error(`ReactFlow node ${branchId} not found`);
	}
	return node;
}

function getFlowEdge(parentId: number, childId: number): ChatBranchFlowEdge {
	const edge = latestFlowProps?.edges?.find(
		(e) => e.source === String(parentId) && e.target === String(childId),
	);
	if (edge === undefined) {
		throw new Error(`ReactFlow edge ${parentId}->${childId} not found`);
	}
	return edge;
}

describe("05: Dynamic left/right message-anchored bezier edges & scroll-out clamping", () => {
	const branches: BranchSummary[] = [
		{ ...makeChatTestBranch(1, null, "root"), pos_x: 100, pos_y: 80 },
		{
			...makeChatTestBranch(2, 1, "root.1", "msg-fork-1"),
			pos_x: 560,
			pos_y: 80,
		},
	];

	const messagesByBranch: Record<number, MessageSummary[]> = {
		1: [
			makeChatTestMessage("msg-1", 1, "user", "Explain bezier curves"),
			makeChatTestMessage(
				"msg-fork-1",
				1,
				"assistant",
				"Cubic bezier curves connect two anchors smoothly.",
			),
		],
		2: [makeChatTestMessage("msg-2-1", 2, "user", "What about arrowheads?")],
	};

	beforeEach(() => {
		latestFlowProps = null;
		mockViewport = { x: 0, y: 0, zoom: 1 };
		setCenterMock.mockClear();
		fitViewMock.mockClear();
		stubDomPolyfills();
		mockDesktopViewport();
		setupFetch(branches, messagesByBranch);
	});

	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
	});

	it("exposes left/right target handles on header bars and left/right source handles on forked messages", async () => {
		renderCanvas(branches);

		await waitFor(() => {
			expect(
				screen.getByText("Cubic bezier curves connect two anchors smoothly."),
			).toBeTruthy();
		});

		const nodes = screen.getAllByTestId("chat-branch-node");
		expect(nodes).toHaveLength(2);

		// Each chat window header exposes both left and right target handles
		for (const node of nodes) {
			const header = within(node).getByTestId("chat-branch-header");
			expect(
				header.querySelector('[data-handleid="target-left"]'),
			).not.toBeNull();
			expect(
				header.querySelector('[data-handleid="target-right"]'),
			).not.toBeNull();
		}

		// Parent node exposes left and right source handles for the forked message
		const parentNode = nodes.find(
			(el) => el.getAttribute("data-branch-id") === "1",
		);
		expect(parentNode).toBeDefined();
		expect(
			parentNode?.querySelector('[data-handleid="fork-msg-fork-1-left"]'),
		).not.toBeNull();
		expect(
			parentNode?.querySelector('[data-handleid="fork-msg-fork-1-right"]'),
		).not.toBeNull();

		// Edge uses custom bezier edge type with arrowhead pointing into child header
		const edge = getFlowEdge(1, 2);
		expect(edge.type).toBe(CHAT_BRANCH_EDGE_TYPE);
		expect(edge.markerEnd).toMatchObject({ type: MarkerType.ArrowClosed });
		expect(edge.sourceHandle).toBe("fork-msg-fork-1-right");
		expect(edge.targetHandle).toBe("target-left");
	});

	it("dynamically flips both source and target handles left/right when dragging child across parent", async () => {
		renderCanvas(branches);

		await waitFor(() => {
			expect(
				screen.getByText("Cubic bezier curves connect two anchors smoothly."),
			).toBeTruthy();
		});

		// Initially child (x=560) is to the right of parent (x=100)
		expect(getFlowEdge(1, 2)).toMatchObject({
			sourceHandle: "fork-msg-fork-1-right",
			targetHandle: "target-left",
			data: expect.objectContaining({
				sourceSide: "right",
				targetSide: "left",
			}),
		});

		// Drag child across to the left of parent (x=-340)
		const childStart = getFlowNode(2);
		const draggedLeft: Node<ChatBranchNodeData> = {
			...childStart,
			position: { x: -340, y: childStart.position.y },
		};
		const mouseEvent = new MouseEvent("mousedown");

		act(() => {
			latestFlowProps?.onNodeDragStart?.(mouseEvent, childStart, [childStart]);
		});
		act(() => {
			latestFlowProps?.onNodeDrag?.(mouseEvent, draggedLeft, [draggedLeft]);
		});

		// Flipped live during drag!
		expect(getFlowEdge(1, 2)).toMatchObject({
			sourceHandle: "fork-msg-fork-1-left",
			targetHandle: "target-right",
			data: expect.objectContaining({
				sourceSide: "left",
				targetSide: "right",
			}),
		});

		// Drag back to the right of parent (x=600)
		const draggedRight: Node<ChatBranchNodeData> = {
			...childStart,
			position: { x: 600, y: childStart.position.y },
		};
		act(() => {
			latestFlowProps?.onNodeDrag?.(mouseEvent, draggedRight, [draggedRight]);
		});

		expect(getFlowEdge(1, 2)).toMatchObject({
			sourceHandle: "fork-msg-fork-1-right",
			targetHandle: "target-left",
			data: expect.objectContaining({
				sourceSide: "right",
				targetSide: "left",
			}),
		});
	});

	it("clamps edge to scrollport border on scroll, styles as clamped, and scrolls parent back (+ pans when off-screen) on click", async () => {
		renderCanvas(branches);

		await waitFor(() => {
			expect(
				screen.getByText("Cubic bezier curves connect two anchors smoothly."),
			).toBeTruthy();
		});

		const canvasEl = screen.getByTestId("chat-branch-canvas");
		vi.spyOn(canvasEl, "getBoundingClientRect").mockReturnValue(
			mockRect(0, 700, 0, 1000),
		);

		const parentNode = screen
			.getAllByTestId("chat-branch-node")
			.find((el) => el.getAttribute("data-branch-id") === "1");
		if (parentNode === undefined) {
			throw new Error("Parent node not found");
		}
		const scrollEl = within(parentNode).getByTestId("chat-message-scroll-area");
		const bubbleTextEl = within(parentNode).getByText(
			"Cubic bezier curves connect two anchors smoothly.",
		);
		const bubbleEl = bubbleTextEl.closest("div.relative") as HTMLElement;

		vi.spyOn(parentNode, "getBoundingClientRect").mockReturnValue(
			mockRect(0, 480, 100, 360),
		);
		vi.spyOn(scrollEl, "getBoundingClientRect").mockReturnValue(
			mockRect(100, 380, 100, 360),
		);

		// Spy on scrollTo for smooth scroll verification
		const scrollToSpy = vi.fn();
		Object.defineProperty(scrollEl, "scrollTo", {
			value: scrollToSpy,
			writable: true,
		});

		// Simulate scrolling parent so forked message moves ABOVE visible scrollport
		let bubbleRect = mockRect(10, 70, 110, 280);
		vi.spyOn(bubbleEl, "getBoundingClientRect").mockImplementation(
			() => bubbleRect,
		);

		act(() => {
			fireEvent.scroll(scrollEl);
		});

		await waitFor(() => {
			expect(getFlowEdge(1, 2).data?.clamp).toBe("above");
		});
		expect(getFlowEdge(1, 2).zIndex).toBe(CLAMPED_EDGE_Z_INDEX);

		// Rendered edge shows clamped state + dashed stroke + interactive anchor dot
		const renderedEdge = screen.getByTestId("chat-branch-edge");
		expect(renderedEdge.getAttribute("data-edge-clamped")).toBe("above");
		const anchorDot = screen.getByTestId("clamped-edge-anchor-dot");
		expect(anchorDot.getAttribute("data-clamp")).toBe("above");

		// Parent window is currently on-screen (x=100, y=80 inside 1000x700 viewport)
		fireEvent.click(anchorDot);
		expect(scrollToSpy).toHaveBeenCalledWith(
			expect.objectContaining({ behavior: "smooth" }),
		);
		expect(setCenterMock).not.toHaveBeenCalled();

		// Now pan canvas so parent window is off-screen, and scroll message BELOW viewport
		scrollToSpy.mockClear();
		mockViewport = { x: -800, y: 0, zoom: 1 };
		bubbleRect = mockRect(420, 470, 110, 280);

		act(() => {
			fireEvent.scroll(scrollEl);
		});

		await waitFor(() => {
			expect(getFlowEdge(1, 2).data?.clamp).toBe("below");
		});

		// Click the clamped edge hit area itself
		const clampedHitArea = screen.getByTestId("clamped-edge-hit-area");
		fireEvent.click(clampedHitArea);

		expect(scrollToSpy).toHaveBeenCalledWith(
			expect.objectContaining({ behavior: "smooth" }),
		);
		expect(setCenterMock).toHaveBeenCalledWith(
			100 + 360 / 2,
			80 + 480 / 2,
			expect.objectContaining({ zoom: 1 }),
		);
	});
});
