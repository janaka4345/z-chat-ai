import { useQueryClient } from "@tanstack/react-query";
import type {
	Node,
	OnNodeDrag,
	OnNodesChange,
	ResizeParams,
	XYPosition,
} from "@xyflow/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import type { ChatBranchNodeData } from "#/features/canvas/chat/lib/chat-graph-layout.ts";
import {
	resolveBranchPositions,
	translateSubtreePositions,
} from "#/features/canvas/chat/lib/subtree-drag.ts";
import {
	clampWindowDimensions,
	type MobileWidthOverride,
	type ResizedWindowDimensions,
	resolveBranchDimensions,
} from "#/features/canvas/chat/lib/window-dimensions.ts";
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

type PendingLayoutUpdate = {
	x: number;
	y: number;
	width?: number;
	height?: number;
};

function pruneMapKeys<T>(
	prev: Map<number, T>,
	keys: readonly number[],
): Map<number, T> {
	let changed = false;
	const next = new Map(prev);
	for (const key of keys) {
		if (next.delete(key)) {
			changed = true;
		}
	}
	return changed ? next : prev;
}

export type UseSubtreeDragAndPersistOptions = {
	threadId?: string;
	allBranches: readonly BranchSummary[];
	fallbackPositions: ReadonlyMap<number, XYPosition>;
	mobileWidthOverride?: MobileWidthOverride;
	debounceMs?: number;
};

/**
 * Manages draggable chat window coordinates, subtree delta translation
 * (with `Alt`-drag single-window override), per-window resize dimensions,
 * and debounced batch layout persistence to Postgres.
 */
export function useSubtreeDragAndPersist({
	threadId,
	allBranches,
	fallbackPositions,
	mobileWidthOverride,
	debounceMs = LAYOUT_SAVE_DEBOUNCE_MS,
}: UseSubtreeDragAndPersistOptions) {
	const queryClient = useQueryClient();
	const [positionOverrides, setPositionOverrides] = useState<
		Map<number, XYPosition>
	>(() => new Map());
	const [dimensionOverrides, setDimensionOverrides] = useState<
		Map<number, ResizedWindowDimensions>
	>(() => new Map());

	const dragSessionRef = useRef<DragSession | null>(null);
	const pendingUpdatesRef = useRef<Map<number, PendingLayoutUpdate>>(new Map());
	const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const threadIdRef = useRef(threadId);
	threadIdRef.current = threadId;

	// Monotonic sequence counters guard against out-of-order PATCH responses
	// and allow pruning local overrides once the latest save is in cache.
	const moveSeqRef = useRef(0);
	const latestMoveSeqByBranchRef = useRef<Map<number, number>>(new Map());
	const latestAppliedSeqByBranchRef = useRef<Map<number, number>>(new Map());

	const flushPendingUpdates = useCallback(
		async (explicitThreadId?: string) => {
			if (debounceTimerRef.current !== null) {
				clearTimeout(debounceTimerRef.current);
				debounceTimerRef.current = null;
			}
			const targetThreadId = explicitThreadId ?? threadIdRef.current;
			if (
				targetThreadId === undefined ||
				pendingUpdatesRef.current.size === 0
			) {
				pendingUpdatesRef.current.clear();
				return;
			}

			const snapshot = Array.from(pendingUpdatesRef.current.entries());
			const batchSeqByBranch = new Map<number, number>();
			for (const [branchId] of snapshot) {
				batchSeqByBranch.set(
					branchId,
					latestMoveSeqByBranchRef.current.get(branchId) ?? moveSeqRef.current,
				);
			}
			pendingUpdatesRef.current.clear();

			const updates: BranchLayoutUpdateItem[] = snapshot.map(
				([branch_id, entry]) => ({
					branch_id,
					pos_x: entry.x,
					pos_y: entry.y,
					...(entry.width !== undefined ? { width: entry.width } : {}),
					...(entry.height !== undefined ? { height: entry.height } : {}),
				}),
			);

			try {
				const saved = await updateThreadBranchesLayout(targetThreadId, updates);
				const savedById = new Map(saved.map((branch) => [branch.id, branch]));
				const syncedIds: number[] = [];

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
							const batchSeq = batchSeqByBranch.get(branch.id) ?? 0;
							const appliedSeq =
								latestAppliedSeqByBranchRef.current.get(branch.id) ?? 0;
							if (batchSeq < appliedSeq) {
								return branch;
							}
							latestAppliedSeqByBranchRef.current.set(branch.id, batchSeq);
							const latestMoveSeq =
								latestMoveSeqByBranchRef.current.get(branch.id) ?? 0;
							if (batchSeq >= latestMoveSeq) {
								syncedIds.push(branch.id);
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

				if (syncedIds.length > 0 && threadIdRef.current === targetThreadId) {
					setPositionOverrides((prev) => pruneMapKeys(prev, syncedIds));
					setDimensionOverrides((prev) => pruneMapKeys(prev, syncedIds));
				}
			} catch {
				toast.error("Couldn't save window layout");
			}
		},
		[queryClient],
	);

	const prevThreadIdRef = useRef(threadId);
	useEffect(() => {
		const previousThreadId = prevThreadIdRef.current;
		if (previousThreadId === threadId) {
			return;
		}
		prevThreadIdRef.current = threadId;
		void flushPendingUpdates(previousThreadId);
		dragSessionRef.current = null;
		latestMoveSeqByBranchRef.current.clear();
		latestAppliedSeqByBranchRef.current.clear();
		setPositionOverrides(new Map());
		setDimensionOverrides(new Map());
	}, [flushPendingUpdates, threadId]);

	useEffect(() => {
		return () => {
			void flushPendingUpdates(threadIdRef.current);
		};
	}, [flushPendingUpdates]);

	const resolvedPositions = useMemo(
		() =>
			resolveBranchPositions(allBranches, fallbackPositions, positionOverrides),
		[allBranches, fallbackPositions, positionOverrides],
	);

	const resolvedDimensions = useMemo(
		() =>
			resolveBranchDimensions(
				allBranches,
				dimensionOverrides,
				mobileWidthOverride,
			),
		[allBranches, dimensionOverrides, mobileWidthOverride],
	);

	const resolvedPositionsRef = useRef(resolvedPositions);
	resolvedPositionsRef.current = resolvedPositions;

	const allBranchesRef = useRef(allBranches);
	allBranchesRef.current = allBranches;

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

			moveSeqRef.current += 1;
			const seq = moveSeqRef.current;

			setPositionOverrides((prev) => {
				const merged = new Map(prev);
				for (const id of movedBranchIds) {
					const pos = nextPositions.get(id);
					if (pos !== undefined) {
						merged.set(id, pos);
						latestMoveSeqByBranchRef.current.set(id, seq);
					}
				}
				return merged;
			});

			if (commitToSave && movedBranchIds.length > 0) {
				for (const id of movedBranchIds) {
					const pos = nextPositions.get(id);
					if (pos !== undefined) {
						const existing = pendingUpdatesRef.current.get(id);
						pendingUpdatesRef.current.set(id, {
							...existing,
							x: pos.x,
							y: pos.y,
						});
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
				if (
					change.type !== "position" ||
					change.position === undefined ||
					change.dragging !== true
				) {
					continue;
				}
				const branchId = Number(change.id);
				const session = dragSessionRef.current;
				if (
					!Number.isFinite(branchId) ||
					session === null ||
					session.branchId !== branchId
				) {
					continue;
				}
				applyDragPosition(branchId, change.position, session.altKey, false);
			}
		},
		[applyDragPosition],
	);

	const applyNodeResize = useCallback(
		(branchId: number, params: ResizeParams, commitToSave: boolean) => {
			if (
				!Number.isFinite(params.width) ||
				!Number.isFinite(params.height) ||
				!Number.isFinite(params.x) ||
				!Number.isFinite(params.y)
			) {
				return;
			}
			const clamped = clampWindowDimensions({
				width: params.width,
				height: params.height,
			});

			moveSeqRef.current += 1;
			const seq = moveSeqRef.current;
			latestMoveSeqByBranchRef.current.set(branchId, seq);

			setDimensionOverrides((prev) => {
				const next = new Map(prev);
				next.set(branchId, clamped);
				return next;
			});
			setPositionOverrides((prev) => {
				const next = new Map(prev);
				next.set(branchId, { x: params.x, y: params.y });
				return next;
			});

			if (commitToSave) {
				pendingUpdatesRef.current.set(branchId, {
					x: params.x,
					y: params.y,
					width: clamped.width,
					height: clamped.height,
				});
				scheduleFlush();
			}
		},
		[scheduleFlush],
	);

	const onNodeResize = useCallback(
		(branchId: number, params: ResizeParams) => {
			applyNodeResize(branchId, params, false);
		},
		[applyNodeResize],
	);

	const onNodeResizeEnd = useCallback(
		(branchId: number, params: ResizeParams) => {
			applyNodeResize(branchId, params, true);
		},
		[applyNodeResize],
	);

	const applyBatchPositions = useCallback(
		(
			positions: ReadonlyMap<number, XYPosition>,
			options?: { immediate?: boolean; upsertBranch?: BranchSummary },
		) => {
			if (positions.size === 0 && options?.upsertBranch === undefined) {
				return;
			}
			moveSeqRef.current += 1;
			const seq = moveSeqRef.current;

			setPositionOverrides((prev) => {
				const merged = new Map(prev);
				for (const [branchId, pos] of positions) {
					merged.set(branchId, pos);
					latestMoveSeqByBranchRef.current.set(branchId, seq);
				}
				return merged;
			});

			const targetThreadId = threadIdRef.current;
			if (options?.upsertBranch !== undefined && targetThreadId !== undefined) {
				const created = options.upsertBranch;
				const pos = positions.get(created.id);
				const nextBranch: BranchSummary = {
					...created,
					...(pos !== undefined ? { pos_x: pos.x, pos_y: pos.y } : {}),
				};
				queryClient.setQueryData<BranchSummary[]>(
					queryKeys.branches(targetThreadId),
					(previous) => {
						if (previous === undefined) {
							return [nextBranch];
						}
						if (previous.some((branch) => branch.id === nextBranch.id)) {
							return previous.map((branch) =>
								branch.id === nextBranch.id ? nextBranch : branch,
							);
						}
						return [...previous, nextBranch];
					},
				);
			}

			for (const [branchId, pos] of positions) {
				const existing = pendingUpdatesRef.current.get(branchId);
				pendingUpdatesRef.current.set(branchId, {
					...existing,
					x: pos.x,
					y: pos.y,
				});
			}

			if (options?.immediate) {
				void flushPendingUpdates();
			} else {
				scheduleFlush();
			}
		},
		[flushPendingUpdates, queryClient, scheduleFlush],
	);

	return {
		resolvedPositions,
		resolvedDimensions,
		onNodesChange,
		onNodeDragStart,
		onNodeDrag,
		onNodeDragStop,
		onNodeResize,
		onNodeResizeEnd,
		applyBatchPositions,
	};
}
