import { describe, expect, it } from "vitest";

import { makeChatTestBranch } from "#/features/canvas/chat/lib/test-fixtures.ts";
import {
	clampWindowDimensions,
	resolveBranchDimensions,
} from "#/features/canvas/chat/lib/window-dimensions.ts";
import {
	CHAT_NODE_H,
	CHAT_NODE_MAX_H,
	CHAT_NODE_MAX_W,
	CHAT_NODE_MIN_H,
	CHAT_NODE_MIN_W,
	CHAT_NODE_W,
} from "#/features/canvas/constants.ts";

describe("clampWindowDimensions", () => {
	it("clamps width and height within min and max bounds and rounds to integers", () => {
		expect(clampWindowDimensions({ width: 120, height: 100 })).toEqual({
			width: CHAT_NODE_MIN_W,
			height: CHAT_NODE_MIN_H,
		});

		expect(clampWindowDimensions({ width: 2400, height: 3000 })).toEqual({
			width: CHAT_NODE_MAX_W,
			height: CHAT_NODE_MAX_H,
		});

		expect(clampWindowDimensions({ width: 420.4, height: 560.6 })).toEqual({
			width: 420,
			height: 561,
		});
	});
});

describe("resolveBranchDimensions", () => {
	it("uses default width and undefined height for un-resized branches so they grow up to max-height", () => {
		const root = makeChatTestBranch(1, null, "root", null, {
			width: null,
			height: null,
		});

		const resolved = resolveBranchDimensions([root], new Map());
		expect(resolved.get(1)).toEqual({
			width: CHAT_NODE_W,
			height: undefined,
		});
		expect(CHAT_NODE_H).toBe(480);
	});

	it("restores persisted width and height clamped within bounds", () => {
		const root = makeChatTestBranch(1, null, "root", null, {
			width: 520,
			height: 640,
		});
		const outOfBounds = makeChatTestBranch(2, 1, "root.a", "1-2", {
			width: 100,
			height: 5000,
		});

		const resolved = resolveBranchDimensions([root, outOfBounds], new Map());
		expect(resolved.get(1)).toEqual({ width: 520, height: 640 });
		expect(resolved.get(2)).toEqual({
			width: CHAT_NODE_MIN_W,
			height: CHAT_NODE_MAX_H,
		});
	});

	it("prefers local resize overrides over persisted dimensions", () => {
		const root = makeChatTestBranch(1, null, "root", null, {
			width: 400,
			height: 500,
		});

		const overrides = new Map<number, { width: number; height: number }>([
			[1, { width: 610, height: 700 }],
		]);

		const resolved = resolveBranchDimensions([root], overrides);
		expect(resolved.get(1)).toEqual({ width: 610, height: 700 });
	});

	it("applies mobile active width override unless an active resize override is present", () => {
		const root = makeChatTestBranch(1, null, "root", null, {
			width: 500,
			height: 600,
		});

		const mobileOverride = {
			isMobileLayout: true,
			activeBranchId: 1,
			activeMobileNodeWidth: 320,
		};

		const resolved = resolveBranchDimensions([root], new Map(), mobileOverride);
		expect(resolved.get(1)).toEqual({ width: 320, height: 600 });

		const activeResize = new Map<number, { width: number; height: number }>([
			[1, { width: 440, height: 520 }],
		]);
		const resolvedWithOverride = resolveBranchDimensions(
			[root],
			activeResize,
			mobileOverride,
		);
		expect(resolvedWithOverride.get(1)).toEqual({ width: 440, height: 520 });
	});
});
