import { describe, expect, it } from "vitest";

import {
	clampBubbleToScrollport,
	computeForkHandlePosition,
	computeForkHandleTopPx,
	forkHandlePositionStyle,
	forkHandleTopPercent,
} from "#/features/canvas/chat/lib/fork-handle-clamp.ts";

function mockRect(top: number, bottom: number, left = 0): DOMRect {
	return {
		top,
		bottom,
		left,
		right: left + 100,
		width: 100,
		height: bottom - top,
		x: left,
		y: top,
		toJSON: () => ({}),
	} as DOMRect;
}

function mockElement(rect: DOMRect): HTMLElement {
	return {
		getBoundingClientRect: () => rect,
	} as HTMLElement;
}

describe("clampBubbleToScrollport", () => {
	it("returns visible when bubble is fully inside scrollport", () => {
		const scrollEl = mockElement(mockRect(100, 400));
		const bubbleEl = mockElement(mockRect(150, 250));

		expect(clampBubbleToScrollport(bubbleEl, scrollEl)).toBe("visible");
		expect(forkHandleTopPercent("visible")).toBe("50%");
	});

	it("returns above when bubble is scrolled above scrollport top", () => {
		const scrollEl = mockElement(mockRect(200, 500));
		const bubbleEl = mockElement(mockRect(50, 150));

		expect(clampBubbleToScrollport(bubbleEl, scrollEl)).toBe("above");
		expect(forkHandleTopPercent("above")).toBe("0%");
	});

	it("returns below when bubble is scrolled below scrollport bottom", () => {
		const scrollEl = mockElement(mockRect(100, 300));
		const bubbleEl = mockElement(mockRect(350, 450));

		expect(clampBubbleToScrollport(bubbleEl, scrollEl)).toBe("below");
		expect(forkHandleTopPercent("below")).toBe("100%");
	});
});

describe("computeForkHandleTopPx", () => {
	const nodeEl = mockElement(mockRect(0, 480));
	const scrollEl = mockElement(mockRect(120, 400));

	it("pins to scrollport top when bubble is above", () => {
		const bubbleEl = mockElement(mockRect(40, 100));
		expect(computeForkHandleTopPx(bubbleEl, scrollEl, nodeEl)).toBe(120);
	});

	it("pins to scrollport bottom when bubble is below", () => {
		const bubbleEl = mockElement(mockRect(420, 460));
		expect(computeForkHandleTopPx(bubbleEl, scrollEl, nodeEl)).toBe(400);
	});

	it("uses bubble center when visible", () => {
		const bubbleEl = mockElement(mockRect(200, 260));
		expect(computeForkHandleTopPx(bubbleEl, scrollEl, nodeEl)).toBe(230);
	});

	it("clamps partially visible tall bubble midpoint within scrollport bounds", () => {
		// Bubble top=60, bottom=140 -> partially visible inside [120, 400], midpoint=100 < 120
		const partiallyAbove = mockElement(mockRect(60, 140));
		expect(computeForkHandleTopPx(partiallyAbove, scrollEl, nodeEl)).toBe(120);

		// Bubble top=380, bottom=460 -> partially visible inside [120, 400], midpoint=420 > 400
		const partiallyBelow = mockElement(mockRect(380, 460));
		expect(computeForkHandleTopPx(partiallyBelow, scrollEl, nodeEl)).toBe(400);
	});

	it("divides DOMRect deltas by canvas zoom to return local node pixels", () => {
		// At zoom 0.5, screen rects are half size: node [0..240], scroll [60..200], bubble [100..130]
		const zoomedNode = mockElement(mockRect(0, 240));
		const zoomedScroll = mockElement(mockRect(60, 200));
		const zoomedBubble = mockElement(mockRect(100, 130));

		expect(
			computeForkHandleTopPx(zoomedBubble, zoomedScroll, zoomedNode, 0.5),
		).toBe(230);
	});
});

describe("computeForkHandlePosition", () => {
	it("returns clamp and topPx together", () => {
		const nodeEl = mockElement(mockRect(0, 480));
		const scrollEl = mockElement(mockRect(120, 400));
		const bubbleEl = mockElement(mockRect(420, 460));

		expect(computeForkHandlePosition(bubbleEl, scrollEl, nodeEl)).toEqual({
			clamp: "below",
			topPx: 400,
		});
	});

	it("treats exact top and bottom scrollport boundaries as clamped", () => {
		const nodeEl = mockElement(mockRect(0, 480));
		const scrollEl = mockElement(mockRect(120, 400));

		const touchingTop = mockElement(mockRect(60, 120));
		expect(computeForkHandlePosition(touchingTop, scrollEl, nodeEl)).toEqual({
			clamp: "above",
			topPx: 120,
		});

		const touchingBottom = mockElement(mockRect(400, 460));
		expect(computeForkHandlePosition(touchingBottom, scrollEl, nodeEl)).toEqual(
			{
				clamp: "below",
				topPx: 400,
			},
		);
	});

	it("scales topPx by canvas zoom while preserving clamp state", () => {
		const nodeEl = mockElement(mockRect(0, 240));
		const scrollEl = mockElement(mockRect(60, 200));
		const bubbleEl = mockElement(mockRect(20, 50));

		expect(computeForkHandlePosition(bubbleEl, scrollEl, nodeEl, 0.5)).toEqual({
			clamp: "above",
			topPx: 120,
		});
	});
});

describe("forkHandlePositionStyle", () => {
	it("centers handle on bubble when visible", () => {
		expect(forkHandlePositionStyle({ topPx: 230, clamp: "visible" })).toEqual({
			top: 230,
			transform: "translateY(-50%)",
		});
	});

	it("aligns handle to top edge when above", () => {
		expect(forkHandlePositionStyle({ topPx: 120, clamp: "above" })).toEqual({
			top: 120,
			transform: "translateY(0)",
		});
	});

	it("aligns handle to bottom edge when below", () => {
		expect(forkHandlePositionStyle({ topPx: 400, clamp: "below" })).toEqual({
			top: 400,
			transform: "translateY(-100%)",
		});
	});
});
