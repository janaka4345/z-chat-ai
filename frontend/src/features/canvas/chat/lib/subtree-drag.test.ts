import { describe, expect, it } from "vitest";

import {
	collectDescendantBranchIds,
	resolveBranchPositions,
	translateSubtreePositions,
} from "#/features/canvas/chat/lib/subtree-drag.ts";
import { makeChatTestBranch } from "#/features/canvas/chat/lib/test-fixtures.ts";

describe("collectDescendantBranchIds", () => {
	it("collects direct and nested descendants including collapsed branches while excluding ancestors and siblings", () => {
		const branches = [
			makeChatTestBranch(1, null, "root"),
			makeChatTestBranch(2, 1, "root.a", "1-2"),
			makeChatTestBranch(3, 1, "root.b", "1-2"),
			makeChatTestBranch(4, 2, "root.a.1", "2-2"),
			makeChatTestBranch(5, 4, "root.a.1.1", "4-2"), // depth 3 (collapsed by default)
		];

		expect(
			collectDescendantBranchIds(2, branches).sort((a, b) => a - b),
		).toEqual([4, 5]);
		expect(
			collectDescendantBranchIds(1, branches).sort((a, b) => a - b),
		).toEqual([2, 3, 4, 5]);
		expect(collectDescendantBranchIds(3, branches)).toEqual([]);
	});
});

describe("translateSubtreePositions", () => {
	const branches = [
		makeChatTestBranch(1, null, "root"),
		makeChatTestBranch(2, 1, "root.a", "1-2"),
		makeChatTestBranch(3, 1, "root.b", "1-2"),
		makeChatTestBranch(4, 2, "root.a.1", "2-2"),
		makeChatTestBranch(5, 4, "root.a.1.1", "4-2"), // collapsed descendant with saved coords
	];

	const basePositions = new Map([
		[1, { x: 0, y: 0 }],
		[2, { x: 480, y: 0 }],
		[3, { x: 480, y: 560 }],
		[4, { x: 960, y: 0 }],
		[5, { x: 1440, y: 120 }],
	]);

	it("translates the dragged branch and all visible and collapsed descendants by the same delta when Alt is not held", () => {
		const { nextPositions, movedBranchIds } = translateSubtreePositions(
			basePositions,
			2,
			{ x: 100, y: -40 },
			branches,
			{ altKey: false },
		);

		expect(movedBranchIds.sort((a, b) => a - b)).toEqual([2, 4, 5]);
		expect(nextPositions.get(1)).toEqual({ x: 0, y: 0 });
		expect(nextPositions.get(2)).toEqual({ x: 580, y: -40 });
		expect(nextPositions.get(3)).toEqual({ x: 480, y: 560 });
		expect(nextPositions.get(4)).toEqual({ x: 1060, y: -40 });
		expect(nextPositions.get(5)).toEqual({ x: 1540, y: 80 });
	});

	it("translates only the dragged branch when Alt is held", () => {
		const { nextPositions, movedBranchIds } = translateSubtreePositions(
			basePositions,
			2,
			{ x: 100, y: -40 },
			branches,
			{ altKey: true },
		);

		expect(movedBranchIds).toEqual([2]);
		expect(nextPositions.get(1)).toEqual({ x: 0, y: 0 });
		expect(nextPositions.get(2)).toEqual({ x: 580, y: -40 });
		expect(nextPositions.get(3)).toEqual({ x: 480, y: 560 });
		expect(nextPositions.get(4)).toEqual({ x: 960, y: 0 });
		expect(nextPositions.get(5)).toEqual({ x: 1440, y: 120 });
	});
});

describe("resolveBranchPositions", () => {
	it("prefers local overrides, then saved Postgres coordinates, and falls back only when saved coordinates are null", () => {
		const branches = [
			makeChatTestBranch(1, null, "root", null, { pos_x: 10, pos_y: 20 }),
			makeChatTestBranch(2, 1, "root.a", "1-2", { pos_x: 500, pos_y: 120 }),
			makeChatTestBranch(3, 1, "root.b", "1-2"),
		];
		const fallbackPositions = new Map([
			[1, { x: 999, y: 999 }],
			[2, { x: 888, y: 888 }],
			[3, { x: 480, y: 560 }],
		]);
		const overrides = new Map([[2, { x: 610, y: 220 }]]);

		const resolved = resolveBranchPositions(
			branches,
			fallbackPositions,
			overrides,
		);

		expect(resolved.get(1)).toEqual({ x: 10, y: 20 });
		expect(resolved.get(2)).toEqual({ x: 610, y: 220 });
		expect(resolved.get(3)).toEqual({ x: 480, y: 560 });
	});
});
