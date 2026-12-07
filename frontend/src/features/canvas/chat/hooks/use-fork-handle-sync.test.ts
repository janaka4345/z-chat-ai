import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const updateNodeInternalsMock = vi.fn();

vi.mock("@xyflow/react", () => ({
	useUpdateNodeInternals: () => updateNodeInternalsMock,
}));

import { useForkHandleSync } from "#/features/canvas/chat/hooks/use-fork-handle-sync.ts";

describe("useForkHandleSync", () => {
	afterEach(() => {
		vi.clearAllMocks();
	});

	it("computes clamped handle positions for registered bubble refs and calls updateNodeInternals", () => {
		const scrollEl = document.createElement("div");
		const nodeEl = document.createElement("div");
		const bubbleEl = document.createElement("div");

		vi.spyOn(scrollEl, "getBoundingClientRect").mockReturnValue({
			top: 100,
			bottom: 400,
			left: 0,
			right: 300,
			width: 300,
			height: 300,
			x: 0,
			y: 100,
			toJSON: () => ({}),
		});
		vi.spyOn(nodeEl, "getBoundingClientRect").mockReturnValue({
			top: 50,
			bottom: 500,
			left: 0,
			right: 300,
			width: 300,
			height: 450,
			x: 0,
			y: 50,
			toJSON: () => ({}),
		});
		vi.spyOn(bubbleEl, "getBoundingClientRect").mockReturnValue({
			top: 180,
			bottom: 240,
			left: 10,
			right: 290,
			width: 280,
			height: 60,
			x: 10,
			y: 180,
			toJSON: () => ({}),
		});

		const scrollRef = { current: scrollEl };
		const nodeRootRef = { current: nodeEl };

		const { result, rerender } = renderHook(
			({ ids }: { ids: string[] }) =>
				useForkHandleSync({
					branchId: 7,
					scrollRef,
					nodeRootRef,
					forkSourceMessageIds: ids,
					syncDeps: [],
				}),
			{ initialProps: { ids: [] as string[] } },
		);

		act(() => {
			result.current.registerForkBubbleRef("msg-1", bubbleEl);
		});

		rerender({ ids: ["msg-1"] });

		expect(result.current.forkHandlePositions.get("msg-1")).toEqual({
			topPx: 160,
			clamp: "visible",
		});
		expect(updateNodeInternalsMock).toHaveBeenCalledWith("7");
	});

	it("recomputes handle positions and refreshes node internals when container resizes", () => {
		let resizeCallback: ResizeObserverCallback | null = null;
		const observeMock = vi.fn();
		const disconnectMock = vi.fn();
		class ResizeObserverStub {
			constructor(cb: ResizeObserverCallback) {
				resizeCallback = cb;
			}
			observe = observeMock;
			unobserve = vi.fn();
			disconnect = disconnectMock;
		}
		vi.stubGlobal("ResizeObserver", ResizeObserverStub);
		vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
			cb(0);
			return 1;
		});

		const scrollEl = document.createElement("div");
		const nodeEl = document.createElement("div");
		const bubbleEl = document.createElement("div");

		let scrollBottom = 400;
		vi.spyOn(scrollEl, "getBoundingClientRect").mockImplementation(() => ({
			top: 100,
			bottom: scrollBottom,
			left: 0,
			right: 300,
			width: 300,
			height: scrollBottom - 100,
			x: 0,
			y: 100,
			toJSON: () => ({}),
		}));
		vi.spyOn(nodeEl, "getBoundingClientRect").mockReturnValue({
			top: 50,
			bottom: 500,
			left: 0,
			right: 300,
			width: 300,
			height: 450,
			x: 0,
			y: 50,
			toJSON: () => ({}),
		});
		vi.spyOn(bubbleEl, "getBoundingClientRect").mockReturnValue({
			top: 320,
			bottom: 380,
			left: 10,
			right: 290,
			width: 280,
			height: 60,
			x: 10,
			y: 320,
			toJSON: () => ({}),
		});

		const scrollRef = { current: scrollEl };
		const nodeRootRef = { current: nodeEl };

		const { result, rerender, unmount } = renderHook(
			({ ids }: { ids: string[] }) =>
				useForkHandleSync({
					branchId: 9,
					scrollRef,
					nodeRootRef,
					forkSourceMessageIds: ids,
					syncDeps: [],
				}),
			{ initialProps: { ids: [] as string[] } },
		);

		act(() => {
			result.current.registerForkBubbleRef("msg-2", bubbleEl);
		});
		rerender({ ids: ["msg-2"] });

		expect(result.current.forkHandlePositions.get("msg-2")).toEqual({
			topPx: 300,
			clamp: "visible",
		});

		updateNodeInternalsMock.mockClear();

		// Shrink scroll area so bubble is now below the visible scroll viewport
		scrollBottom = 280;
		act(() => {
			resizeCallback?.([], {} as ResizeObserver);
		});

		expect(result.current.forkHandlePositions.get("msg-2")).toEqual({
			topPx: 230,
			clamp: "below",
		});
		expect(updateNodeInternalsMock).toHaveBeenCalledWith("9");

		unmount();
		expect(disconnectMock).toHaveBeenCalled();
		vi.unstubAllGlobals();
	});

	it("reports clamp transitions via onClampsChange and scrolls to message via scrollToMessage", () => {
		const scrollEl = document.createElement("div");
		const nodeEl = document.createElement("div");
		const bubbleEl = document.createElement("div");
		const onClampsChange = vi.fn();

		const scrollToSpy = vi.fn();
		Object.defineProperty(scrollEl, "scrollTo", {
			value: scrollToSpy,
			writable: true,
		});
		Object.defineProperty(scrollEl, "scrollTop", {
			value: 300,
			writable: true,
		});

		vi.spyOn(scrollEl, "getBoundingClientRect").mockReturnValue({
			top: 100,
			bottom: 400,
			left: 0,
			right: 300,
			width: 300,
			height: 300,
			x: 0,
			y: 100,
			toJSON: () => ({}),
		});
		vi.spyOn(nodeEl, "getBoundingClientRect").mockReturnValue({
			top: 50,
			bottom: 500,
			left: 0,
			right: 300,
			width: 300,
			height: 450,
			x: 0,
			y: 50,
			toJSON: () => ({}),
		});

		let bubbleTop = 20;
		vi.spyOn(bubbleEl, "getBoundingClientRect").mockImplementation(() => ({
			top: bubbleTop,
			bottom: bubbleTop + 60,
			left: 10,
			right: 290,
			width: 280,
			height: 60,
			x: 10,
			y: bubbleTop,
			toJSON: () => ({}),
		}));

		const scrollRef = { current: scrollEl };
		const nodeRootRef = { current: nodeEl };

		const { result, rerender } = renderHook(
			({ ids }: { ids: string[] }) =>
				useForkHandleSync({
					branchId: 11,
					scrollRef,
					nodeRootRef,
					forkSourceMessageIds: ids,
					syncDeps: [],
					onClampsChange,
				}),
			{ initialProps: { ids: [] as string[] } },
		);

		act(() => {
			result.current.registerForkBubbleRef("msg-clamped", bubbleEl);
		});
		rerender({ ids: ["msg-clamped"] });

		expect(onClampsChange).toHaveBeenLastCalledWith(
			new Map([["msg-clamped", "above"]]),
		);

		// Scrolling to the message centers it inside scrollEl
		const didScroll = result.current.scrollToMessage("msg-clamped");
		expect(didScroll).toBe(true);
		expect(scrollToSpy).toHaveBeenCalledWith(
			expect.objectContaining({
				top: 100, // 300 + (20 - 100) - (300 - 60)/2 = 300 - 80 - 120 = 100
			}),
		);

		// Missing message id returns false
		expect(result.current.scrollToMessage("missing")).toBe(false);

		// Moving bubble back into view reports visible
		bubbleTop = 180;
		act(() => {
			scrollEl.dispatchEvent(new Event("scroll"));
		});
		expect(onClampsChange).toHaveBeenLastCalledWith(
			new Map([["msg-clamped", "visible"]]),
		);
	});
});
