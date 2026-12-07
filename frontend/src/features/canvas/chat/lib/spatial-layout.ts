import type { XYPosition } from "@xyflow/react";

import { CHAT_NODE_H, CHAT_NODE_W } from "#/features/canvas/constants.ts";
import type { BranchSummary } from "#/lib/api-client.ts";

export type SpatialRect = {
	x: number;
	y: number;
	width: number;
	height: number;
};

export type SpatialSize = {
	width: number;
	height: number;
};

export const SPATIAL_HORIZONTAL_GAP = 96;
export const SPATIAL_VERTICAL_GAP = 40;
export const SPATIAL_MARGIN = 48;
export const SPATIAL_COLLISION_GAP = 24;

export function rectsOverlap(a: SpatialRect, b: SpatialRect, gap = 0): boolean {
	return (
		a.x < b.x + b.width + gap &&
		a.x + a.width + gap > b.x &&
		a.y < b.y + b.height + gap &&
		a.y + a.height + gap > b.y
	);
}

export type ForkSpawnOptions = {
	parentRect: SpatialRect;
	childSize?: SpatialSize;
	sourceMessageOffsetY?: number;
	existingRects: readonly SpatialRect[];
	horizontalGap?: number;
	verticalGap?: number;
};

function findOverlappingRects(
	candidate: SpatialRect,
	existingRects: readonly SpatialRect[],
	gap: number,
): SpatialRect[] {
	const overlapping: SpatialRect[] = [];
	for (const rect of existingRects) {
		if (rectsOverlap(candidate, rect, gap)) {
			overlapping.push(rect);
		}
	}
	return overlapping;
}

/**
 * Compute a collision-free initial position for a newly forked sub-chat window
 * near its parent's source assistant message without moving any existing window.
 *
 * Placement priority:
 *  1. Right of parent aligned near `sourceMessageOffsetY`
 *  2. One clean vertical shift down on the right if a single window blocks slot 1
 *  3. Flip to the left of parent aligned near `sourceMessageOffsetY`
 *  4. Alternating downward shifts on right and left until collision-free
 */
export function computeForkSpawnPosition({
	parentRect,
	childSize = { width: CHAT_NODE_W, height: CHAT_NODE_H },
	sourceMessageOffsetY = 0,
	existingRects,
	horizontalGap = SPATIAL_HORIZONTAL_GAP,
	verticalGap = SPATIAL_VERTICAL_GAP,
}: ForkSpawnOptions): XYPosition {
	const safeOffsetY = Number.isFinite(sourceMessageOffsetY)
		? Math.max(0, sourceMessageOffsetY)
		: 0;
	const baseY = parentRect.y + safeOffsetY;
	const rightX = parentRect.x + parentRect.width + horizontalGap;
	const leftX = parentRect.x - childSize.width - horizontalGap;

	const makeCandidate = (x: number, y: number): SpatialRect => ({
		x,
		y,
		width: childSize.width,
		height: childSize.height,
	});

	const rightBaseOverlaps = findOverlappingRects(
		makeCandidate(rightX, baseY),
		existingRects,
		SPATIAL_COLLISION_GAP,
	);
	if (rightBaseOverlaps.length === 0) {
		return { x: rightX, y: baseY };
	}

	const maxRightBottom = Math.max(
		...rightBaseOverlaps.map((rect) => rect.y + rect.height),
	);
	const shiftedRightY = maxRightBottom + verticalGap;
	if (
		shiftedRightY - baseY <= childSize.height + verticalGap &&
		findOverlappingRects(
			makeCandidate(rightX, shiftedRightY),
			existingRects,
			SPATIAL_COLLISION_GAP,
		).length === 0
	) {
		return { x: rightX, y: shiftedRightY };
	}

	const leftBaseOverlaps = findOverlappingRects(
		makeCandidate(leftX, baseY),
		existingRects,
		SPATIAL_COLLISION_GAP,
	);
	if (leftBaseOverlaps.length === 0) {
		return { x: leftX, y: baseY };
	}

	let nextRightY = shiftedRightY;
	let nextLeftY =
		Math.max(...leftBaseOverlaps.map((rect) => rect.y + rect.height)) +
		verticalGap;

	const maxIterations = existingRects.length * 2 + 16;
	for (let step = 0; step < maxIterations; step += 1) {
		const rightOverlaps = findOverlappingRects(
			makeCandidate(rightX, nextRightY),
			existingRects,
			SPATIAL_COLLISION_GAP,
		);
		if (rightOverlaps.length === 0) {
			return { x: rightX, y: nextRightY };
		}
		nextRightY =
			Math.max(...rightOverlaps.map((rect) => rect.y + rect.height)) +
			verticalGap;

		const leftOverlaps = findOverlappingRects(
			makeCandidate(leftX, nextLeftY),
			existingRects,
			SPATIAL_COLLISION_GAP,
		);
		if (leftOverlaps.length === 0) {
			return { x: leftX, y: nextLeftY };
		}
		nextLeftY =
			Math.max(...leftOverlaps.map((rect) => rect.y + rect.height)) +
			verticalGap;
	}

	return { x: rightX, y: nextRightY };
}

export type TreeAutoArrangeOptions = {
	dimensionsByBranchId?: ReadonlyMap<number, SpatialSize>;
	sourceMessageOrderByParent?: ReadonlyMap<number, ReadonlyMap<string, number>>;
	sourceMessageOffsetYByParent?: ReadonlyMap<
		number,
		ReadonlyMap<string, number>
	>;
	horizontalGap?: number;
	verticalGap?: number;
	originX?: number;
	originY?: number;
};

function compareBranchesByCreatedAndId(
	a: BranchSummary,
	b: BranchSummary,
): number {
	if (a.created_at !== b.created_at) {
		return a.created_at < b.created_at ? -1 : 1;
	}
	return a.id - b.id;
}

/**
 * Deterministic, non-overlapping left-to-right tree layout for all visible
 * branches. Siblings are ordered by their source message position in the
 * parent window (falling back to creation order) and aligned as closely as
 * possible to their source message Y offset.
 */
export function computeTreeAutoArrangeLayout(
	visibleBranches: readonly BranchSummary[],
	options: TreeAutoArrangeOptions = {},
): Map<number, XYPosition> {
	const positions = new Map<number, XYPosition>();
	if (visibleBranches.length === 0) {
		return positions;
	}

	const {
		dimensionsByBranchId,
		sourceMessageOrderByParent,
		sourceMessageOffsetYByParent,
		horizontalGap = SPATIAL_HORIZONTAL_GAP,
		verticalGap = SPATIAL_VERTICAL_GAP,
		originX = SPATIAL_MARGIN,
		originY = SPATIAL_MARGIN,
	} = options;

	const visibleById = new Map<number, BranchSummary>();
	for (const branch of visibleBranches) {
		visibleById.set(branch.id, branch);
	}

	const childrenByParent = new Map<number, BranchSummary[]>();
	const roots: BranchSummary[] = [];

	for (const branch of visibleBranches) {
		if (
			branch.parent_branch_id === null ||
			!visibleById.has(branch.parent_branch_id)
		) {
			roots.push(branch);
		} else {
			const siblings = childrenByParent.get(branch.parent_branch_id) ?? [];
			siblings.push(branch);
			childrenByParent.set(branch.parent_branch_id, siblings);
		}
	}

	roots.sort(compareBranchesByCreatedAndId);

	for (const [parentId, children] of childrenByParent) {
		const orderMap = sourceMessageOrderByParent?.get(parentId);
		children.sort((a, b) => {
			if (orderMap !== undefined) {
				const orderA =
					a.fork_source_message_id !== null
						? (orderMap.get(a.fork_source_message_id) ??
							Number.POSITIVE_INFINITY)
						: Number.POSITIVE_INFINITY;
				const orderB =
					b.fork_source_message_id !== null
						? (orderMap.get(b.fork_source_message_id) ??
							Number.POSITIVE_INFINITY)
						: Number.POSITIVE_INFINITY;
				if (orderA !== orderB) {
					return orderA - orderB;
				}
			}
			return compareBranchesByCreatedAndId(a, b);
		});
	}

	const getSize = (branchId: number): SpatialSize => {
		const dims = dimensionsByBranchId?.get(branchId);
		return {
			width: dims?.width ?? CHAT_NODE_W,
			height: dims?.height ?? CHAT_NODE_H,
		};
	};

	// First pass: assign depths and compute max column width per depth.
	const depthByBranchId = new Map<number, number>();
	const maxWidthByDepth = new Map<number, number>();
	const visited = new Set<number>();

	const assignDepth = (branchId: number, depth: number) => {
		if (visited.has(branchId)) {
			return;
		}
		visited.add(branchId);
		depthByBranchId.set(branchId, depth);
		const width = getSize(branchId).width;
		maxWidthByDepth.set(
			depth,
			Math.max(maxWidthByDepth.get(depth) ?? 0, width),
		);
		for (const child of childrenByParent.get(branchId) ?? []) {
			assignDepth(child.id, depth + 1);
		}
	};

	for (const root of roots) {
		assignDepth(root.id, 0);
	}
	for (const branch of visibleBranches) {
		if (!visited.has(branch.id)) {
			roots.push(branch);
			assignDepth(branch.id, 0);
		}
	}

	const maxDepth = Math.max(0, ...depthByBranchId.values());
	const colXByDepth = new Map<number, number>();
	let currentX = originX;
	for (let depth = 0; depth <= maxDepth; depth += 1) {
		colXByDepth.set(depth, currentX);
		currentX += (maxWidthByDepth.get(depth) ?? CHAT_NODE_W) + horizontalGap;
	}

	// Second pass: top-down placement tracking next available Y per depth
	// guarantees zero vertical overlaps within any depth column.
	const nextAvailableYByDepth = new Map<number, number>();
	const placed = new Set<number>();

	const placeSubtree = (
		branchId: number,
		depth: number,
		minY: number,
	): number => {
		if (placed.has(branchId)) {
			const existing = positions.get(branchId);
			return (existing?.y ?? minY) + getSize(branchId).height;
		}
		placed.add(branchId);

		const depthFloorY = nextAvailableYByDepth.get(depth) ?? originY;
		const myY = Math.max(minY, depthFloorY);
		const myX = colXByDepth.get(depth) ?? originX;
		const { height } = getSize(branchId);

		positions.set(branchId, { x: myX, y: myY });
		const myBottom = myY + height;
		nextAvailableYByDepth.set(depth, myBottom + verticalGap);

		const children = childrenByParent.get(branchId) ?? [];
		const offsetMap = sourceMessageOffsetYByParent?.get(branchId);
		let subtreeBottom = myBottom;
		let childCursorY = myY;

		for (const child of children) {
			const sourceOffset =
				child.fork_source_message_id !== null
					? (offsetMap?.get(child.fork_source_message_id) ?? 0)
					: 0;
			const desiredChildY = myY + Math.max(0, sourceOffset);
			const childStartY = Math.max(childCursorY, desiredChildY);
			const childBottom = placeSubtree(child.id, depth + 1, childStartY);
			childCursorY = childBottom + verticalGap;
			subtreeBottom = Math.max(subtreeBottom, childBottom);
		}

		return subtreeBottom;
	};

	let rootCursorY = originY;
	for (const root of roots) {
		const rootBottom = placeSubtree(root.id, 0, rootCursorY);
		rootCursorY = rootBottom + verticalGap;
	}

	return positions;
}

/**
 * Determine whether `rect` (in React Flow canvas coordinates) fits completely
 * inside the currently visible viewport bounds.
 */
export function isRectInsideViewport(
	rect: SpatialRect,
	viewport: { x: number; y: number; zoom: number },
	containerSize: SpatialSize,
	margin = 24,
): boolean {
	if (
		viewport.zoom <= 0 ||
		containerSize.width <= 0 ||
		containerSize.height <= 0
	) {
		return true;
	}

	const viewLeft = -viewport.x / viewport.zoom;
	const viewTop = -viewport.y / viewport.zoom;
	const viewWidth = containerSize.width / viewport.zoom;
	const viewHeight = containerSize.height / viewport.zoom;
	const safeMarginX = Math.min(margin, viewWidth / 4);
	const safeMarginY = Math.min(margin, viewHeight / 4);

	return (
		rect.x >= viewLeft + safeMarginX &&
		rect.y >= viewTop + safeMarginY &&
		rect.x + rect.width <= viewLeft + viewWidth - safeMarginX &&
		rect.y + rect.height <= viewTop + viewHeight - safeMarginY
	);
}
