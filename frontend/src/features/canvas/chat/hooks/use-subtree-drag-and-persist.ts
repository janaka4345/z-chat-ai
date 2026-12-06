import { useQueryClient } from "@tanstack/react-query";
import type {
	Node,
	OnNodeDrag,
	OnNodesChange,
	XYPosition,
} from "@xyflow/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import type { ChatBranchNodeData } from "#/features/canvas/chat/lib/chat-graph-layout.ts";
import {
	resolveBranchPositions,
	translateSubtreePositions,
} from "#/features/canvas/chat/lib/subtree-drag.ts";
import { LAYOUT_SAVE_DEBOUNCE_MS } from "#/features/canvas/constants.ts";
import {
	type BranchLayoutUpdateItem,
	type BranchSummary,
	updateThreadBranchesLayout,
} from "#/lib/api-client.ts";
import { queryKeys } from "#/lib/query-keys.ts";

type DragSession = {
	branchId: number;
	altKey: boolean;
	startPosition: XYPosition;
	basePositions: Map<number, XYPosition>;
};

export type UseSubtreeDragAndPersistOptions = {
	threadId?: string;
	allBranches: readonly BranchSummary[];
	fallbackPositions: ReadonlyMap<number, XYPosition>;
	debounceMs?: number;
};

/**
 * Manages draggable chat window coordinates, subtree delta translation
 * (with `Alt`-drag single-window override), and debounced batch layout
 * persistence to Postgres.
 */
export function useSubtreeDragAndPersist({
	threadId,
	allBranches,
	fallbackPositions,
	debounceMs = LAYOUT_SAVE_DEBOUNCE_MS,
}: UseSubtreeDragAndPersistOptions) {
	const queryClient = useQueryClient();
	const [positionOverrides, setPositionOverrides] = useState<
		Map<number, XYPosition>
	>(() => new Map());

	const dragSessionRef = useRef<DragSession | null>(null);
	const pendingUpdatesRef = useRef<Map<number, XYPosition>>(new Map());
	const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const threadIdRef = useRef(threadId);
	threadIdRef.current = threadId;

	const cancelPendingSave = useCallback(() => {
		if (debounceTimerRef.current !== null) {
			clearTimeout(debounceTimerRef.current);
			debounceTimerRef.current = null;
		}
		pendingUpdatesRef.current.clear();
	}, []);

	const prevThreadIdRef = useRef(threadId);
	useEffect(() => {
		if (prevThreadIdRef.current === threadId) {
			return;
		}
		prevThreadIdRef.current = threadId;
		dragSessionRef.current = null;
		cancelPendingSave();
		setPositionOverrides(new Map());
	}, [cancelPendingSave, threadId]);

	useEffect(() => cancelPendingSave, [cancelPendingSave]);

	const resolvedPositions = useMemo(
		() =>
			resolveBranchPositions(allBranches, fallbackPositions, positionOverrides),
		[allBranches, fallbackPositions, positionOverrides],
	);

	const resolvedPositionsRef = useRef(resolvedPositions);
	resolvedPositionsRef.current = resolvedPositions;

	const allBranchesRef = useRef(allBranches);
	allBranchesRef.current = allBranches;

	const flushPendingUpdates = useCallback(async () => {
		debounceTimerRef.current = null;
		const targetThreadId = threadIdRef.current;
		if (targetThreadId === undefined || pendingUpdatesRef.current.size === 0) {
			pendingUpdatesRef.current.clear();
			return;
		}

		const updates: BranchLayoutUpdateItem[] = Array.from(
			pendingUpdatesRef.current.entries(),
		).map(([branch_id, pos]) => ({
			branch_id,
			pos_x: pos.x,
			pos_y: pos.y,
		}));
		pendingUpdatesRef.current.clear();

		try {
			const saved = await updateThreadBranchesLayout(targetThreadId, updates);
			const savedById = new Map(saved.map((branch) => [branch.id, branch]));
			queryClient.setQueryData<BranchSummary[]>(
				queryKeys.branches(targetThreadId),
				(previous) => {
					if (previous === undefined) {
						return previous;
					}
					return previous.map((branch) => {
						const updated = savedById.get(branch.id);
						if (updated === undefined) {
							return branch;
						}
						return {
							...branch,
							pos_x: updated.pos_x,
							pos_y: updated.pos_y,
							width: updated.width,
							height: updated.height,
						};
					});
				},
			);
		} catch {
			toast.error("Couldn't save window layout");
		}
	}, [queryClient]);

	const scheduleFlush = useCallback(() => {
		if (debounceTimerRef.current !== null) {
			clearTimeout(debounceTimerRef.current);
		}
		debounceTimerRef.current = setTimeout(() => {
			void flushPendingUpdates();
		}, debounceMs);
	}, [debounceMs, flushPendingUpdates]);

	const applyDragPosition = useCallback(
		(
			branchId: number,
			nextPosition: XYPosition,
			altKeyFallback: boolean,
			commitToSave: boolean,
		) => {
			let session = dragSessionRef.current;
			if (session === null || session.branchId !== branchId) {
				const base = new Map(resolvedPositionsRef.current);
				const startPos = base.get(branchId) ?? nextPosition;
				session = {
					branchId,
					altKey: altKeyFallback,
					startPosition: { ...startPos },
					basePositions: base,
				};
				dragSessionRef.current = session;
			}

			const delta: XYPosition = {
				x: nextPosition.x - session.startPosition.x,
				y: nextPosition.y - session.startPosition.y,
			};

			if (commitToSave) {
				dragSessionRef.current = null;
				if (delta.x === 0 && delta.y === 0) {
					return;
				}
			}

			const { nextPositions, movedBranchIds } = translateSubtreePositions(
				session.basePositions,
				branchId,
				delta,
				allBranchesRef.current,
				{ altKey: session.altKey },
			);

			setPositionOverrides((prev) => {
				const merged = new Map(prev);
				for (const id of movedBranchIds) {
					const pos = nextPositions.get(id);
					if (pos !== undefined) {
						merged.set(id, pos);
					}
				}
				return merged;
			});

			if (commitToSave && movedBranchIds.length > 0) {
				for (const id of movedBranchIds) {
					const pos = nextPositions.get(id);
					if (pos !== undefined) {
						pendingUpdatesRef.current.set(id, pos);
					}
				}
				scheduleFlush();
			}
		},
		[scheduleFlush],
	);

	const onNodeDragStart = useCallback<OnNodeDrag<Node<ChatBranchNodeData>>>(
		(event, node) => {
			dragSessionRef.current = {
				branchId: node.data.branchId,
				altKey: event.altKey,
				startPosition: { ...node.position },
				basePositions: new Map(resolvedPositionsRef.current),
			};
		},
		[],
	);

	const onNodeDrag = useCallback<OnNodeDrag<Node<ChatBranchNodeData>>>(
		(event, node) => {
			applyDragPosition(node.data.branchId, node.position, event.altKey, false);
		},
		[applyDragPosition],
	);

	const onNodeDragStop = useCallback<OnNodeDrag<Node<ChatBranchNodeData>>>(
		(event, node) => {
			applyDragPosition(node.data.branchId, node.position, event.altKey, true);
		},
		[applyDragPosition],
	);

	const onNodesChange = useCallback<OnNodesChange<Node<ChatBranchNodeData>>>(
		(changes) => {
			for (const change of changes) {
				if (change.type !== "position" || change.position === undefined) {
					continue;
				}
				const branchId = Number(change.id);
				if (!Number.isFinite(branchId)) {
					continue;
				}
				const altKey = dragSessionRef.current?.altKey ?? false;
				applyDragPosition(branchId, change.position, altKey, false);
			}
		},
		[applyDragPosition],
	);

	return {
		resolvedPositions,
		onNodesChange,
		onNodeDragStart,
		onNodeDrag,
		onNodeDragStop,
	};
}
