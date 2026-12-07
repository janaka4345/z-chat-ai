import { MarkerType, type Node, Position } from "@xyflow/react";
import {
	CHAT_BRANCH_EDGE_TYPE,
	type ChatBranchFlowEdge,
} from "#/features/canvas/chat/chat-branch-edge.tsx";
import { forkHandleId } from "#/features/canvas/chat/lib/branch-display.ts";
import { headerTargetHandleId } from "#/features/canvas/chat/lib/edge-routing.ts";
import {
	computeTreeAutoArrangeLayout,
	type SpatialSize,
} from "#/features/canvas/chat/lib/spatial-layout.ts";
import {
	CHAT_NODE_H,
	CHAT_NODE_W,
	CHAT_WINDOW_DRAG_HANDLE_CLASS,
} from "#/features/canvas/constants.ts";
import {
	branchHasChildren,
	branchHasCollapsedDescendants,
	type CollapseStateInput,
	countCollapsedDescendants,
} from "#/features/canvas/lib/depth-collapse.ts";
import type { BranchSummary } from "#/lib/api-client.ts";

export const CHAT_BRANCH_NODE_TYPE = "chatBranch" as const;

export type ChatBranchNodeData = {
	branchId: number;
	path: string;
	title: string;
	hasChildren: boolean;
	hasCollapsedChildren: boolean;
	collapsedDescendantCount: number;
};

function branchTitle(path: string): string {
	const segments = path.split(".").filter(Boolean);
	const last = segments[segments.length - 1];
	return last !== undefined && last.length > 0 ? `Branch ${last}` : "Root";
}

export function buildChatFlowElements(
	branches: readonly BranchSummary[],
	options: {
		allBranches: readonly BranchSummary[];
		collapseState?: CollapseStateInput;
		expandedBranchIds?: ReadonlySet<number>;
	},
): {
	nodes: Node<ChatBranchNodeData>[];
	edges: ChatBranchFlowEdge[];
} {
	const collapseInput: CollapseStateInput =
		options.collapseState ?? options.expandedBranchIds ?? new Set<number>();

	const nodes: Node<ChatBranchNodeData>[] = branches.map((branch) => ({
		id: String(branch.id),
		type: CHAT_BRANCH_NODE_TYPE,
		position: { x: 0, y: 0 },
		data: {
			branchId: branch.id,
			path: branch.path,
			title: branchTitle(branch.path),
			hasChildren: branchHasChildren(branch, options.allBranches),
			hasCollapsedChildren: branchHasCollapsedDescendants(
				branch,
				options.allBranches,
				collapseInput,
			),
			collapsedDescendantCount: countCollapsedDescendants(
				branch,
				options.allBranches,
				collapseInput,
			),
		},
	}));

	const visibleIds = new Set(branches.map((branch) => branch.id));
	const edges: ChatBranchFlowEdge[] = [];

	for (const branch of branches) {
		const parentId = branch.parent_branch_id;
		if (
			parentId === null ||
			branch.fork_source_message_id === null ||
			!visibleIds.has(parentId)
		) {
			continue;
		}

		edges.push({
			id: `${parentId}-${branch.id}-${branch.fork_source_message_id}`,
			source: String(parentId),
			sourceHandle: forkHandleId(branch.fork_source_message_id, "right"),
			target: String(branch.id),
			targetHandle: headerTargetHandleId("left"),
			type: CHAT_BRANCH_EDGE_TYPE,
			markerEnd: {
				type: MarkerType.ArrowClosed,
				width: 16,
				height: 16,
				color: "#94A3B8",
			},
			style: { stroke: "#94A3B8", strokeWidth: 2 },
			data: {
				parentBranchId: parentId,
				childBranchId: branch.id,
				sourceMessageId: branch.fork_source_message_id,
				sourceSide: "right",
				targetSide: "left",
				clamp: "visible",
			},
		});
	}

	return { nodes, edges };
}

export type ChatBranchNodeDimension = {
	width: number;
	height: number;
};

export type ChatBranchNodeDimensionMap = ReadonlyMap<
	string,
	ChatBranchNodeDimension
>;

/** Filter → flow elements → deterministic left-to-right spatial tree layout. */
export function layoutVisibleChatBranchGraph(
	visibleBranches: readonly BranchSummary[],
	nodeDimensions?: ChatBranchNodeDimensionMap,
	options?: {
		allBranches: readonly BranchSummary[];
		collapseState?: CollapseStateInput;
		expandedBranchIds?: ReadonlySet<number>;
		sourceMessageOrderByParent?: ReadonlyMap<
			number,
			ReadonlyMap<string, number>
		>;
		sourceMessageOffsetYByParent?: ReadonlyMap<
			number,
			ReadonlyMap<string, number>
		>;
	},
): { nodes: Node<ChatBranchNodeData>[]; edges: ChatBranchFlowEdge[] } {
	const collapseOptions = options ?? {
		allBranches: visibleBranches,
		expandedBranchIds: new Set<number>(),
	};
	const { nodes, edges } = buildChatFlowElements(
		visibleBranches,
		collapseOptions,
	);

	const dimensionsByBranchId = new Map<number, SpatialSize>();
	for (const branch of visibleBranches) {
		const dims = nodeDimensions?.get(String(branch.id));
		dimensionsByBranchId.set(branch.id, {
			width: dims?.width ?? CHAT_NODE_W,
			height: dims?.height ?? CHAT_NODE_H,
		});
	}

	const positions = computeTreeAutoArrangeLayout(visibleBranches, {
		dimensionsByBranchId,
		sourceMessageOrderByParent: options?.sourceMessageOrderByParent,
		sourceMessageOffsetYByParent: options?.sourceMessageOffsetYByParent,
	});

	return {
		nodes: nodes.map((node) => {
			const dims = dimensionsByBranchId.get(node.data.branchId);
			const width = dims?.width ?? CHAT_NODE_W;
			const height = dims?.height ?? CHAT_NODE_H;
			const pos = positions.get(node.data.branchId) ?? { x: 0, y: 0 };
			return {
				...node,
				initialWidth: width,
				initialHeight: height,
				position: pos,
				sourcePosition: Position.Right,
				targetPosition: Position.Left,
				draggable: true,
				dragHandle: `.${CHAT_WINDOW_DRAG_HANDLE_CLASS}`,
			};
		}),
		edges,
	};
}
