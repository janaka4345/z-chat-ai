import { type InfiniteData, useQueryClient } from "@tanstack/react-query";
import { useReactFlow, type XYPosition } from "@xyflow/react";
import {
	type RefObject,
	useCallback,
	useEffect,
	useRef,
	useState,
} from "react";
import { toast } from "sonner";

import type { ForkSpawnEvent } from "#/features/canvas/chat/chat-canvas-context.tsx";
import {
	computeForkSpawnPosition,
	computeTreeAutoArrangeLayout,
	isRectInsideViewport,
	type SpatialRect,
	type SpatialSize,
} from "#/features/canvas/chat/lib/spatial-layout.ts";
import type { WindowDimensions } from "#/features/canvas/chat/lib/window-dimensions.ts";
import { CHAT_NODE_H, CHAT_NODE_W } from "#/features/canvas/constants.ts";
import { flattenMessagePages } from "#/features/canvas/hooks/use-branch-message-segments.ts";
import type { BranchSummary, MessagePage } from "#/lib/api-client.ts";
import { queryKeys } from "#/lib/query-keys.ts";

const MESSAGE_OFFSET_HEADER_PX = 64;
const MESSAGE_OFFSET_BODY_RATIO = 0.65;

export type UseForkSpawnAndAutoArrangeOptions = {
	threadId?: string;
	visibleBranches: readonly BranchSummary[];
	resolvedPositions: ReadonlyMap<number, XYPosition>;
	fallbackPositions: ReadonlyMap<number, XYPosition>;
	resolvedDimensions: ReadonlyMap<number, WindowDimensions>;
	canvasContainerRef: RefObject<HTMLDivElement | null>;
	fitViewDuration: number;
	onFocusBranch: (branchId: number) => void;
	onEnsureBranchExpanded: (branchId: number) => void;
	applyBatchPositions: (
		positions: ReadonlyMap<number, XYPosition>,
		options?: { immediate?: boolean },
	) => void;
};

function resolveBranchRect(
	branchId: number,
	resolvedPositions: ReadonlyMap<number, XYPosition>,
	fallbackPositions: ReadonlyMap<number, XYPosition>,
	resolvedDimensions: ReadonlyMap<number, WindowDimensions>,
): SpatialRect {
	const pos = resolvedPositions.get(branchId) ??
		fallbackPositions.get(branchId) ?? { x: 0, y: 0 };
	const dims = resolvedDimensions.get(branchId);
	return {
		x: pos.x,
		y: pos.y,
		width: dims?.width ?? CHAT_NODE_W,
		height: dims?.height ?? CHAT_NODE_H,
	};
}

function estimateSourceMessageOffsetY(
	index: number,
	totalMessages: number,
	parentHeight: number,
): number {
	if (totalMessages <= 1) {
		return 0;
	}
	const usableBodyHeight = Math.max(
		0,
		Math.min(parentHeight, CHAT_NODE_H) - MESSAGE_OFFSET_HEADER_PX,
	);
	return Math.round(
		(index / (totalMessages - 1)) *
			usableBodyHeight *
			MESSAGE_OFFSET_BODY_RATIO,
	);
}

/**
 * Orchestrates collision-free fork spawning (including cache upsert,
 * parent expansion, conditional off-screen camera pan, and composer auto-focus)
 * and explicit left-to-right tree Auto-arrange with thread-scoped Undo.
 */
export function useForkSpawnAndAutoArrange({
	threadId,
	visibleBranches,
	resolvedPositions,
	fallbackPositions,
	resolvedDimensions,
	canvasContainerRef,
	fitViewDuration,
	onFocusBranch,
	onEnsureBranchExpanded,
	applyBatchPositions,
}: UseForkSpawnAndAutoArrangeOptions) {
	const queryClient = useQueryClient();
	const { getViewport, setCenter } = useReactFlow();
	const [pendingFocusBranchId, setPendingFocusBranchId] = useState<
		number | null
	>(null);

	const activeThreadIdRef = useRef(threadId);
	const undoToastIdRef = useRef<string | number | null>(null);

	useEffect(() => {
		if (activeThreadIdRef.current !== threadId) {
			activeThreadIdRef.current = threadId;
			if (
				undoToastIdRef.current !== null &&
				typeof toast.dismiss === "function"
			) {
				toast.dismiss(undoToastIdRef.current);
				undoToastIdRef.current = null;
			}
		}
	}, [threadId]);

	const handleComposerFocused = useCallback((branchId: number) => {
		setPendingFocusBranchId((current) =>
			current === branchId ? null : current,
		);
	}, []);

	const handleForkSuccess = useCallback(
		({ branch, parentBranchId, sourceMessageOffsetY }: ForkSpawnEvent) => {
			onEnsureBranchExpanded(parentBranchId);

			const parentRect = resolveBranchRect(
				parentBranchId,
				resolvedPositions,
				fallbackPositions,
				resolvedDimensions,
			);
			const existingRects = visibleBranches.map((visible) =>
				resolveBranchRect(
					visible.id,
					resolvedPositions,
					fallbackPositions,
					resolvedDimensions,
				),
			);

			const spawnPos = computeForkSpawnPosition({
				parentRect,
				childSize: { width: CHAT_NODE_W, height: CHAT_NODE_H },
				sourceMessageOffsetY,
				existingRects,
			});

			if (threadId !== undefined) {
				const nextBranch: BranchSummary = {
					...branch,
					pos_x: spawnPos.x,
					pos_y: spawnPos.y,
				};
				queryClient.setQueryData<BranchSummary[]>(
					queryKeys.branches(threadId),
					(previous) => {
						if (previous === undefined) {
							return [nextBranch];
						}
						if (previous.some((candidate) => candidate.id === nextBranch.id)) {
							return previous.map((candidate) =>
								candidate.id === nextBranch.id ? nextBranch : candidate,
							);
						}
						return [...previous, nextBranch];
					},
				);
			}

			applyBatchPositions(new Map([[branch.id, spawnPos]]), {
				immediate: true,
			});
			setPendingFocusBranchId(branch.id);
			onFocusBranch(branch.id);

			const containerEl = canvasContainerRef.current;
			if (containerEl !== null) {
				const containerRect = containerEl.getBoundingClientRect();
				if (containerRect.width > 0 && containerRect.height > 0) {
					const viewport = getViewport();
					const spawnedRect: SpatialRect = {
						x: spawnPos.x,
						y: spawnPos.y,
						width: CHAT_NODE_W,
						height: CHAT_NODE_H,
					};
					if (
						!isRectInsideViewport(spawnedRect, viewport, {
							width: containerRect.width,
							height: containerRect.height,
						})
					) {
						void setCenter(
							spawnPos.x + CHAT_NODE_W / 2,
							spawnPos.y + CHAT_NODE_H / 2,
							{
								zoom: viewport.zoom,
								duration: fitViewDuration,
							},
						);
					}
				}
			}
		},
		[
			applyBatchPositions,
			canvasContainerRef,
			fallbackPositions,
			fitViewDuration,
			getViewport,
			onEnsureBranchExpanded,
			onFocusBranch,
			queryClient,
			resolvedDimensions,
			resolvedPositions,
			setCenter,
			threadId,
			visibleBranches,
		],
	);

	const handleAutoArrange = useCallback(() => {
		if (visibleBranches.length === 0) {
			return;
		}

		const arrangeThreadId = threadId;
		const previousPositions = new Map<number, XYPosition>();
		const dimensionsByBranchId = new Map<number, SpatialSize>();
		const sourceMessageOrderByParent = new Map<
			number,
			ReadonlyMap<string, number>
		>();
		const sourceMessageOffsetYByParent = new Map<
			number,
			ReadonlyMap<string, number>
		>();

		for (const branch of visibleBranches) {
			const rect = resolveBranchRect(
				branch.id,
				resolvedPositions,
				fallbackPositions,
				resolvedDimensions,
			);
			previousPositions.set(branch.id, { x: rect.x, y: rect.y });
			dimensionsByBranchId.set(branch.id, {
				width: rect.width,
				height: rect.height,
			});

			const cachedInfinite = queryClient.getQueryData<
				InfiniteData<MessagePage>
			>(queryKeys.messages(branch.id));
			const cachedMessages = flattenMessagePages(cachedInfinite?.pages);
			if (cachedMessages.length > 0) {
				const orderMap = new Map<string, number>();
				const offsetMap = new Map<string, number>();
				cachedMessages.forEach((msg, index) => {
					orderMap.set(msg.id, index);
					offsetMap.set(
						msg.id,
						estimateSourceMessageOffsetY(
							index,
							cachedMessages.length,
							rect.height,
						),
					);
				});
				sourceMessageOrderByParent.set(branch.id, orderMap);
				sourceMessageOffsetYByParent.set(branch.id, offsetMap);
			}
		}

		const arrangedPositions = computeTreeAutoArrangeLayout(visibleBranches, {
			dimensionsByBranchId,
			sourceMessageOrderByParent,
			sourceMessageOffsetYByParent,
		});

		applyBatchPositions(arrangedPositions, { immediate: true });

		undoToastIdRef.current = toast.success("Canvas auto-arranged", {
			action: {
				label: "Undo",
				onClick: () => {
					if (activeThreadIdRef.current !== arrangeThreadId) {
						return;
					}
					applyBatchPositions(previousPositions, { immediate: true });
				},
			},
		});
	}, [
		applyBatchPositions,
		fallbackPositions,
		queryClient,
		resolvedDimensions,
		resolvedPositions,
		threadId,
		visibleBranches,
	]);

	return {
		pendingFocusBranchId,
		handleComposerFocused,
		handleForkSuccess,
		handleAutoArrange,
	};
}
