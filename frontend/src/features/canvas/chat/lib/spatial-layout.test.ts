import { describe, expect, it } from "vitest";

import {
	computeForkSpawnPosition,
	computeTreeAutoArrangeLayout,
	isRectInsideViewport,
	rectsOverlap,
	SPATIAL_HORIZONTAL_GAP,
	SPATIAL_VERTICAL_GAP,
	type SpatialRect,
} from "#/features/canvas/chat/lib/spatial-layout.ts";
import { makeChatTestBranch } from "#/features/canvas/chat/lib/test-fixtures.ts";
import { CHAT_NODE_H, CHAT_NODE_W } from "#/features/canvas/constants.ts";

describe("computeForkSpawnPosition", () => {
	const parentRect: SpatialRect = {
		x: 100,
		y: 100,
		width: CHAT_NODE_W,
		height: CHAT_NODE_H,
	};

	it("prefers placing the new fork to the right of the parent aligned near the source message", () => {
		const pos = computeForkSpawnPosition({
			parentRect,
			sourceMessageOffsetY: 140,
			existingRects: [parentRect],
		});

		expect(pos.x).toBe(
			parentRect.x + parentRect.width + SPATIAL_HORIZONTAL_GAP,
		);
		expect(pos.y).toBe(parentRect.y + 140);
		expect(
			rectsOverlap(
				{ x: pos.x, y: pos.y, width: CHAT_NODE_W, height: CHAT_NODE_H },
				parentRect,
			),
		).toBe(false);
	});

	it("shifts vertically on the right when a single existing window occupies the preferred right slot", () => {
		const rightX = parentRect.x + parentRect.width + SPATIAL_HORIZONTAL_GAP;
		const blocker: SpatialRect = {
			x: rightX,
			y: 200,
			width: CHAT_NODE_W,
			height: CHAT_NODE_H,
		};
		const existingRects = [parentRect, blocker];

		const pos = computeForkSpawnPosition({
			parentRect,
			sourceMessageOffsetY: 100,
			existingRects,
		});

		expect(pos.x).toBe(rightX);
		expect(pos.y).toBeGreaterThanOrEqual(
			blocker.y + blocker.height + SPATIAL_VERTICAL_GAP,
		);
		for (const rect of existingRects) {
			expect(
				rectsOverlap(
					{ x: pos.x, y: pos.y, width: CHAT_NODE_W, height: CHAT_NODE_H },
					rect,
				),
			).toBe(false);
		}
	});

	it("flips to the left side of the parent when the right column is crowded", () => {
		const rightX = parentRect.x + parentRect.width + SPATIAL_HORIZONTAL_GAP;
		const blockerTop: SpatialRect = {
			x: rightX,
			y: 100,
			width: CHAT_NODE_W,
			height: CHAT_NODE_H,
		};
		const blockerBottom: SpatialRect = {
			x: rightX,
			y: 100 + CHAT_NODE_H + SPATIAL_VERTICAL_GAP,
			width: CHAT_NODE_W,
			height: CHAT_NODE_H,
		};
		const existingRects = [parentRect, blockerTop, blockerBottom];

		const pos = computeForkSpawnPosition({
			parentRect,
			sourceMessageOffsetY: 80,
			existingRects,
		});

		expect(pos.x).toBe(parentRect.x - CHAT_NODE_W - SPATIAL_HORIZONTAL_GAP);
		expect(pos.y).toBe(parentRect.y + 80);
		for (const rect of existingRects) {
			expect(
				rectsOverlap(
					{ x: pos.x, y: pos.y, width: CHAT_NODE_W, height: CHAT_NODE_H },
					rect,
				),
			).toBe(false);
		}
	});

	it("finds a collision-free slot even when both immediate right and left slots are occupied and never mutates existing rects", () => {
		const rightX = parentRect.x + parentRect.width + SPATIAL_HORIZONTAL_GAP;
		const leftX = parentRect.x - CHAT_NODE_W - SPATIAL_HORIZONTAL_GAP;
		const existingRects: SpatialRect[] = [
			parentRect,
			{ x: rightX, y: 100, width: CHAT_NODE_W, height: CHAT_NODE_H },
			{
				x: rightX,
				y: 100 + CHAT_NODE_H + SPATIAL_VERTICAL_GAP,
				width: CHAT_NODE_W,
				height: CHAT_NODE_H,
			},
			{ x: leftX, y: 100, width: CHAT_NODE_W, height: CHAT_NODE_H },
		];
		const snapshot = existingRects.map((rect) => ({ ...rect }));

		const pos = computeForkSpawnPosition({
			parentRect,
			sourceMessageOffsetY: 0,
			existingRects,
		});

		expect(existingRects).toEqual(snapshot);
		for (const rect of existingRects) {
			expect(
				rectsOverlap(
					{ x: pos.x, y: pos.y, width: CHAT_NODE_W, height: CHAT_NODE_H },
					rect,
				),
			).toBe(false);
		}
	});
});

describe("computeTreeAutoArrangeLayout", () => {
	it("lays out visible branches into a non-overlapping left-to-right tree ordered by source message position", () => {
		const root = makeChatTestBranch(1, null, "root", null);
		const childFromLaterMsg = {
			...makeChatTestBranch(2, 1, "root.a", "m-later"),
			created_at: "2026-01-01T00:01:00Z",
		};
		const childFromEarlierMsg = {
			...makeChatTestBranch(3, 1, "root.b", "m-earlier"),
			created_at: "2026-01-01T00:02:00Z",
		};
		const grandchild = {
			...makeChatTestBranch(4, 3, "root.b.1", "m-sub"),
			created_at: "2026-01-01T00:03:00Z",
		};
		const branches = [root, childFromLaterMsg, childFromEarlierMsg, grandchild];

		const sourceMessageOrderByParent = new Map<
			number,
			ReadonlyMap<string, number>
		>([
			[
				1,
				new Map([
					["m-earlier", 0],
					["m-later", 1],
				]),
			],
		]);

		const positions = computeTreeAutoArrangeLayout(branches, {
			sourceMessageOrderByParent,
		});

		const rootPos = positions.get(1)!;
		const earlierPos = positions.get(3)!;
		const laterPos = positions.get(2)!;
		const grandchildPos = positions.get(4)!;

		// Left-to-right hierarchy
		expect(earlierPos.x).toBeGreaterThanOrEqual(
			rootPos.x + CHAT_NODE_W + SPATIAL_HORIZONTAL_GAP,
		);
		expect(laterPos.x).toBe(earlierPos.x);
		expect(grandchildPos.x).toBeGreaterThanOrEqual(
			earlierPos.x + CHAT_NODE_W + SPATIAL_HORIZONTAL_GAP,
		);

		// Earlier source message appears above later source message even though created later
		expect(earlierPos.y).toBeLessThan(laterPos.y);

		// Zero overlaps across all pairs
		const rects: SpatialRect[] = branches.map((b) => {
			const p = positions.get(b.id)!;
			return { x: p.x, y: p.y, width: CHAT_NODE_W, height: CHAT_NODE_H };
		});
		for (let i = 0; i < rects.length; i += 1) {
			for (let j = i + 1; j < rects.length; j += 1) {
				expect(rectsOverlap(rects[i]!, rects[j]!)).toBe(false);
			}
		}
	});

	it("respects custom per-node dimensions so wider parents push children further right", () => {
		const root = makeChatTestBranch(1, null, "root", null);
		const child = makeChatTestBranch(2, 1, "root.1", "m-1");
		const grandchild = makeChatTestBranch(3, 2, "root.1.1", "m-2");

		const defaultPositions = computeTreeAutoArrangeLayout([
			root,
			child,
			grandchild,
		]);
		const narrowChildPositions = computeTreeAutoArrangeLayout(
			[root, child, grandchild],
			{
				dimensionsByBranchId: new Map([
					[1, { width: CHAT_NODE_W, height: CHAT_NODE_H }],
					[2, { width: 200, height: CHAT_NODE_H }],
					[3, { width: CHAT_NODE_W, height: CHAT_NODE_H }],
				]),
			},
		);

		expect(narrowChildPositions.get(3)!.x).toBeLessThan(
			defaultPositions.get(3)!.x,
		);
	});
});

describe("isRectInsideViewport", () => {
	it("returns true when the rectangle is fully inside the viewport bounds", () => {
		expect(
			isRectInsideViewport(
				{ x: 100, y: 100, width: 360, height: 480 },
				{ x: 0, y: 0, zoom: 1 },
				{ width: 1200, height: 800 },
			),
		).toBe(true);
	});

	it("returns false when the rectangle extends beyond the right edge of the viewport", () => {
		expect(
			isRectInsideViewport(
				{ x: 1000, y: 100, width: 360, height: 480 },
				{ x: 0, y: 0, zoom: 1 },
				{ width: 1200, height: 800 },
			),
		).toBe(false);
	});
});
