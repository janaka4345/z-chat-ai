import type { XYPosition } from "@xyflow/react";

import type { BranchSummary } from "#/lib/api-client.ts";

/**
 * Walk `parent_branch_id` edges to collect every descendant branch ID
 * (both visible and collapsed) beneath `rootBranchId`.
 */
export function collectDescendantBranchIds(
	rootBranchId: number,
	allBranches: readonly BranchSummary[],
): number[] {
	const childrenByParent = new Map<number, number[]>();
	for (const branch of allBranches) {
		if (branch.parent_branch_id === null) {
			continue;
		}
		const list = childrenByParent.get(branch.parent_branch_id) ?? [];
		list.push(branch.id);
		childrenByParent.set(branch.parent_branch_id, list);
	}

	const descendants: number[] = [];
	const visited = new Set<number>([rootBranchId]);
	const queue: number[] = [rootBranchId];

	while (queue.length > 0) {
		const currentId = queue.shift();
		if (currentId === undefined) {
			continue;
		}
		const children = childrenByParent.get(currentId);
		if (children === undefined) {
			continue;
		}
		for (const childId of children) {
			if (visited.has(childId)) {
				continue;
			}
			visited.add(childId);
			descendants.push(childId);
			queue.push(childId);
		}
	}

	return descendants;
}

/**
 * Translate a dragged branch (and, unless `altKey` is held, all of its
 * descendants that have known positions, including collapsed descendants)
 * by `delta`.
 */
export function translateSubtreePositions(
	positions: ReadonlyMap<number, XYPosition>,
	draggedBranchId: number,
	delta: XYPosition,
	allBranches: readonly BranchSummary[],
	options: { altKey: boolean },
): {
	nextPositions: Map<number, XYPosition>;
	movedBranchIds: number[];
} {
	const nextPositions = new Map<number, XYPosition>(positions);
	const candidateIds = options.altKey
		? [draggedBranchId]
		: [
				draggedBranchId,
				...collectDescendantBranchIds(draggedBranchId, allBranches),
			];

	const movedBranchIds: number[] = [];
	for (const branchId of candidateIds) {
		const current = positions.get(branchId);
		if (current === undefined) {
			continue;
		}
		nextPositions.set(branchId, {
			x: current.x + delta.x,
			y: current.y + delta.y,
		});
		movedBranchIds.push(branchId);
	}

	return { nextPositions, movedBranchIds };
}

/**
 * Resolve effective canvas positions for all branches without silently
 * overwriting persisted coordinates:
 *   1. Local in-memory overrides (active drag / recent unsynced move)
 *   2. Persisted `pos_x` / `pos_y` from Postgres
 *   3. Fallback auto-layout position (only when saved coords are null/absent)
 */
export function resolveBranchPositions(
	allBranches: readonly BranchSummary[],
	fallbackPositions: ReadonlyMap<number, XYPosition>,
	overrides: ReadonlyMap<number, XYPosition>,
): Map<number, XYPosition> {
	const resolved = new Map<number, XYPosition>();
	for (const branch of allBranches) {
		const override = overrides.get(branch.id);
		if (override !== undefined) {
			resolved.set(branch.id, override);
			continue;
		}
		if (
			typeof branch.pos_x === "number" &&
			Number.isFinite(branch.pos_x) &&
			typeof branch.pos_y === "number" &&
			Number.isFinite(branch.pos_y)
		) {
			resolved.set(branch.id, { x: branch.pos_x, y: branch.pos_y });
			continue;
		}
		const fallback = fallbackPositions.get(branch.id);
		if (fallback !== undefined) {
			resolved.set(branch.id, fallback);
		}
	}
	return resolved;
}
