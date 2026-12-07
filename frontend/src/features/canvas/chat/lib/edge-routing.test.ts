import { describe, expect, it } from "vitest";

import {
	isNodeOffscreen,
	resolveEdgeHandles,
	resolveEdgeSides,
} from "#/features/canvas/chat/lib/edge-routing.ts";

describe("resolveEdgeSides", () => {
	it("routes right-to-left when child center is to the right of parent center", () => {
		expect(
			resolveEdgeSides({ x: 0, width: 360 }, { x: 420, width: 360 }),
		).toEqual({
			sourceSide: "right",
			targetSide: "left",
		});
	});

	it("routes left-to-right when child center is to the left of parent center", () => {
		expect(
			resolveEdgeSides({ x: 500, width: 360 }, { x: 40, width: 360 }),
		).toEqual({
			sourceSide: "left",
			targetSide: "right",
		});
	});

	it("uses horizontal centers when parent and child have different widths", () => {
		// parent center = 200 + 300 = 500; child center = 260 + 180 = 440 (< 500 -> left)
		expect(
			resolveEdgeSides({ x: 200, width: 600 }, { x: 260, width: 360 }),
		).toEqual({
			sourceSide: "left",
			targetSide: "right",
		});

		// parent center = 200 + 180 = 380; child center = 150 + 300 = 450 (>= 380 -> right)
		expect(
			resolveEdgeSides({ x: 200, width: 360 }, { x: 150, width: 600 }),
		).toEqual({
			sourceSide: "right",
			targetSide: "left",
		});
	});

	it("defaults to right-to-left when centers are equal", () => {
		expect(
			resolveEdgeSides({ x: 100, width: 360 }, { x: 100, width: 360 }),
		).toEqual({
			sourceSide: "right",
			targetSide: "left",
		});
	});
});

describe("resolveEdgeHandles", () => {
	it("assigns right source handle and left header target handle when child is to the right", () => {
		expect(
			resolveEdgeHandles({ x: 0, width: 360 }, { x: 420, width: 360 }, "msg-9"),
		).toEqual({
			sourceSide: "right",
			targetSide: "left",
			sourceHandle: "fork-msg-9-right",
			targetHandle: "target-left",
		});
	});

	it("assigns left source handle and right header target handle when child is to the left", () => {
		expect(
			resolveEdgeHandles(
				{ x: 500, width: 360 },
				{ x: 40, width: 360 },
				"msg-9",
			),
		).toEqual({
			sourceSide: "left",
			targetSide: "right",
			sourceHandle: "fork-msg-9-left",
			targetHandle: "target-right",
		});
	});
});

describe("isNodeOffscreen", () => {
	const container = { width: 1000, height: 700 };

	it("returns false when node is fully inside viewport", () => {
		expect(
			isNodeOffscreen(
				{ x: 100, y: 100, width: 360, height: 480 },
				{ x: 0, y: 0, zoom: 1 },
				container,
			),
		).toBe(false);
	});

	it("returns true when node is clipped off the left or right edge", () => {
		expect(
			isNodeOffscreen(
				{ x: -400, y: 100, width: 360, height: 480 },
				{ x: 0, y: 0, zoom: 1 },
				container,
			),
		).toBe(true);

		expect(
			isNodeOffscreen(
				{ x: 800, y: 100, width: 360, height: 480 },
				{ x: 0, y: 0, zoom: 1 },
				container,
			),
		).toBe(true);
	});

	it("accounts for viewport pan and zoom", () => {
		// screenX = 1200 * 0.5 + (-400) = 200; screenRight = 1560 * 0.5 - 400 = 380
		// screenY = 200 * 0.5 + 50 = 150; screenBottom = 680 * 0.5 + 50 = 390
		expect(
			isNodeOffscreen(
				{ x: 1200, y: 200, width: 360, height: 480 },
				{ x: -400, y: 50, zoom: 0.5 },
				container,
			),
		).toBe(false);
	});
});
