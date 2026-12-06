import {
	CHAT_NODE_MAX_H,
	CHAT_NODE_MAX_W,
	CHAT_NODE_MIN_H,
	CHAT_NODE_MIN_W,
	CHAT_NODE_W,
} from "#/features/canvas/constants.ts";
import type { BranchSummary } from "#/lib/api-client.ts";

export type WindowDimensions = {
	width: number;
	height?: number;
};

export type ResizedWindowDimensions = {
	width: number;
	height: number;
};

export type MobileWidthOverride = {
	isMobileLayout: boolean;
	activeBranchId?: number;
	activeMobileNodeWidth: number;
};

function clampFinite(value: number, min: number, max: number): number {
	return Math.round(Math.min(max, Math.max(min, value)));
}

export function clampWindowDimensions(
	dims: ResizedWindowDimensions,
): ResizedWindowDimensions {
	return {
		width: clampFinite(dims.width, CHAT_NODE_MIN_W, CHAT_NODE_MAX_W),
		height: clampFinite(dims.height, CHAT_NODE_MIN_H, CHAT_NODE_MAX_H),
	};
}

/**
 * Resolve effective dimensions for every branch:
 *   1. Local in-memory resize overrides (active or recent unsynced resize)
 *   2. Persisted `width` / `height` from Postgres (clamped to min/max bounds)
 *   3. Default width (`CHAT_NODE_W`, or `activeMobileNodeWidth` on mobile when
 *      not manually resized) and `height: undefined` (so un-resized windows
 *      grow vertically with content up to `CHAT_NODE_H` max-height)
 */
export function resolveBranchDimensions(
	allBranches: readonly BranchSummary[],
	overrides: ReadonlyMap<number, ResizedWindowDimensions>,
	mobileOverride?: MobileWidthOverride,
): Map<number, WindowDimensions> {
	const resolved = new Map<number, WindowDimensions>();

	for (const branch of allBranches) {
		const override = overrides.get(branch.id);
		let width: number;
		let height: number | undefined;

		if (override !== undefined) {
			const clamped = clampWindowDimensions(override);
			width = clamped.width;
			height = clamped.height;
		} else {
			const isActiveMobile =
				mobileOverride?.isMobileLayout === true &&
				branch.id === mobileOverride.activeBranchId;

			width = isActiveMobile
				? mobileOverride.activeMobileNodeWidth
				: typeof branch.width === "number" &&
						Number.isFinite(branch.width) &&
						branch.width > 0
					? clampFinite(branch.width, CHAT_NODE_MIN_W, CHAT_NODE_MAX_W)
					: CHAT_NODE_W;
			height =
				typeof branch.height === "number" &&
				Number.isFinite(branch.height) &&
				branch.height > 0
					? clampFinite(branch.height, CHAT_NODE_MIN_H, CHAT_NODE_MAX_H)
					: undefined;
		}

		resolved.set(branch.id, { width, height });
	}

	return resolved;
}
