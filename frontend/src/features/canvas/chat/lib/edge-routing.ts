import { forkHandleId } from "#/features/canvas/chat/lib/branch-display.ts";

export type EdgeSide = "left" | "right";

export type HorizontalBounds = {
	x: number;
	width: number;
};

export type NodeScreenRect = {
	x: number;
	y: number;
	width: number;
	height: number;
};

export type CanvasViewport = {
	x: number;
	y: number;
	zoom: number;
};

export type ContainerDimensions = {
	width: number;
	height: number;
};

export type EdgeHandleAssignment = {
	sourceSide: EdgeSide;
	targetSide: EdgeSide;
	sourceHandle: string;
	targetHandle: string;
};

export function headerTargetHandleId(side: EdgeSide): string {
	return `target-${side}`;
}

export function forkClampKey(branchId: number, messageId: string): string {
	return `${branchId}:${messageId}`;
}

export function resolveEdgeSides(
	parent: HorizontalBounds,
	child: HorizontalBounds,
): { sourceSide: EdgeSide; targetSide: EdgeSide } {
	const parentCenterX = parent.x + parent.width / 2;
	const childCenterX = child.x + child.width / 2;

	if (childCenterX < parentCenterX) {
		return { sourceSide: "left", targetSide: "right" };
	}
	return { sourceSide: "right", targetSide: "left" };
}

export function resolveEdgeHandles(
	parent: HorizontalBounds,
	child: HorizontalBounds,
	sourceMessageId: string,
): EdgeHandleAssignment {
	const { sourceSide, targetSide } = resolveEdgeSides(parent, child);
	return {
		sourceSide,
		targetSide,
		sourceHandle: forkHandleId(sourceMessageId, sourceSide),
		targetHandle: headerTargetHandleId(targetSide),
	};
}

/**
 * Returns true if any portion of the node lies outside the visible canvas container
 * (accounting for current pan and zoom).
 */
export function isNodeOffscreen(
	node: NodeScreenRect,
	viewport: CanvasViewport,
	container: ContainerDimensions,
	margin = 16,
): boolean {
	if (container.width <= 0 || container.height <= 0) {
		return false;
	}
	const zoom =
		Number.isFinite(viewport.zoom) && viewport.zoom > 0 ? viewport.zoom : 1;
	const screenLeft = node.x * zoom + viewport.x;
	const screenTop = node.y * zoom + viewport.y;
	const screenRight = (node.x + node.width) * zoom + viewport.x;
	const screenBottom = (node.y + node.height) * zoom + viewport.y;

	return (
		screenLeft < margin ||
		screenTop < margin ||
		screenRight > container.width - margin ||
		screenBottom > container.height - margin
	);
}
