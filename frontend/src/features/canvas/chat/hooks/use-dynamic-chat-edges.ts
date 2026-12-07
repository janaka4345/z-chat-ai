import { useReactFlow, type XYPosition } from "@xyflow/react";
import {
	type RefObject,
	useCallback,
	useMemo,
	useRef,
	useState,
} from "react";

import type { ChatBranchFlowEdge } from "#/features/canvas/chat/chat-branch-edge.tsx";
import type { MessageScrollHandler } from "#/features/canvas/chat/chat-canvas-context.tsx";
import {
	isNodeOffscreen,
	resolveEdgeHandles,
} from "#/features/canvas/chat/lib/edge-routing.ts";
import type { BubbleClamp } from "#/features/canvas/chat/lib/fork-handle-clamp.ts";
import type { WindowDimensions } from "#/features/canvas/chat/lib/window-dimensions.ts";
import { CHAT_NODE_H, CHAT_NODE_W } from "#/features/canvas/constants.ts";

/** Elevates clamped edges above React Flow nodes so the interactive anchor dot is never obscured. */
export const CLAMPED_EDGE_Z_INDEX = 1000;

export type UseDynamicChatEdgesOptions = {
	edges: readonly ChatBranchFlowEdge[];
	resolvedPositions: ReadonlyMap<number, XYPosition>;
	fallbackPositions: ReadonlyMap<number, XYPosition>;
	resolvedDimensions: ReadonlyMap<number, WindowDimensions>;
	canvasContainerRef: RefObject<HTMLDivElement | null>;
	fitViewDuration: number;
};

/**
 * Owns live left/right edge handle flipping, per-branch scroll-clamp tracking,
 * and click-to-scroll-back (+ offscreen canvas panning) for clamped fork edges.
 */
export function useDynamicChatEdges({
	edges,
	resolvedPositions,
	fallbackPositions,
	resolvedDimensions,
	canvasContainerRef,
	fitViewDuration,
}: UseDynamicChatEdgesOptions) {
	const { getViewport, setCenter } = useReactFlow();
	const messageScrollHandlersRef = useRef<Map<number, MessageScrollHandler>>(
		new Map(),
	);
	const [clampsByBranch, setClampsByBranch] = useState<
		Map<number, ReadonlyMap<string, BubbleClamp>>
	>(() => new Map());

	const handleForkClampsChange = useCallback(
		(branchId: number, clamps: ReadonlyMap<string, BubbleClamp>) => {
			setClampsByBranch((prev) => {
				const prior = prev.get(branchId);
				if (clamps.size === 0) {
					if (prior === undefined || prior.size === 0) {
						return prev;
					}
					const next = new Map(prev);
					next.delete(branchId);
					return next;
				}

				let changed = prior === undefined || prior.size !== clamps.size;
				if (!changed && prior !== undefined) {
					for (const [messageId, clamp] of clamps) {
						if (prior.get(messageId) !== clamp) {
							changed = true;
							break;
						}
					}
				}
				if (!changed) {
					return prev;
				}

				const next = new Map(prev);
				next.set(branchId, new Map(clamps));
				return next;
			});
		},
		[],
	);

	const registerMessageScrollHandler = useCallback(
		(branchId: number, handler: MessageScrollHandler | null) => {
			if (handler === null) {
				messageScrollHandlersRef.current.delete(branchId);
			} else {
				messageScrollHandlersRef.current.set(branchId, handler);
			}
		},
		[],
	);

	const handleScrollToForkSource = useCallback(
		(parentBranchId: number, sourceMessageId: string) => {
			messageScrollHandlersRef.current.get(parentBranchId)?.(sourceMessageId);

			const parentPos =
				resolvedPositions.get(parentBranchId) ??
				fallbackPositions.get(parentBranchId);
			const containerEl = canvasContainerRef.current;
			if (parentPos === undefined || containerEl === null) {
				return;
			}

			const containerRect = containerEl.getBoundingClientRect();
			const viewport = getViewport();
			const dims = resolvedDimensions.get(parentBranchId);
			const parentWidth = dims?.width ?? CHAT_NODE_W;
			const parentHeight = dims?.height ?? CHAT_NODE_H;

			if (
				isNodeOffscreen(
					{
						x: parentPos.x,
						y: parentPos.y,
						width: parentWidth,
						height: parentHeight,
					},
					viewport,
					{ width: containerRect.width, height: containerRect.height },
				)
			) {
				void setCenter(
					parentPos.x + parentWidth / 2,
					parentPos.y + parentHeight / 2,
					{ zoom: viewport.zoom, duration: fitViewDuration },
				);
			}
		},
		[
			canvasContainerRef,
			fallbackPositions,
			fitViewDuration,
			getViewport,
			resolvedDimensions,
			resolvedPositions,
			setCenter,
		],
	);

	const displayEdges = useMemo<ChatBranchFlowEdge[]>(
		() =>
			edges.map((edge) => {
				const data = edge.data;
				if (data === undefined) {
					return edge;
				}
				const parentPos = resolvedPositions.get(data.parentBranchId) ??
					fallbackPositions.get(data.parentBranchId) ?? { x: 0, y: 0 };
				const childPos = resolvedPositions.get(data.childBranchId) ??
					fallbackPositions.get(data.childBranchId) ?? { x: 0, y: 0 };
				const parentWidth =
					resolvedDimensions.get(data.parentBranchId)?.width ?? CHAT_NODE_W;
				const childWidth =
					resolvedDimensions.get(data.childBranchId)?.width ?? CHAT_NODE_W;

				const assignment = resolveEdgeHandles(
					{ x: parentPos.x, width: parentWidth },
					{ x: childPos.x, width: childWidth },
					data.sourceMessageId,
				);
				const clamp =
					clampsByBranch.get(data.parentBranchId)?.get(data.sourceMessageId) ??
					"visible";
				const isClamped = clamp !== "visible";

				return {
					...edge,
					sourceHandle: assignment.sourceHandle,
					targetHandle: assignment.targetHandle,
					zIndex: isClamped ? CLAMPED_EDGE_Z_INDEX : undefined,
					data: {
						...data,
						sourceSide: assignment.sourceSide,
						targetSide: assignment.targetSide,
						clamp,
					},
				};
			}),
		[
			clampsByBranch,
			edges,
			fallbackPositions,
			resolvedDimensions,
			resolvedPositions,
		],
	);

	return {
		displayEdges,
		handleForkClampsChange,
		registerMessageScrollHandler,
		handleScrollToForkSource,
	};
}
