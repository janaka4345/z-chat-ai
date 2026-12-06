import { useUpdateNodeInternals } from "@xyflow/react";
import {
	type RefObject,
	useCallback,
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from "react";

import {
	computeForkHandlePosition,
	type ForkHandlePosition,
} from "#/features/canvas/chat/lib/fork-handle-clamp.ts";

export type UseForkHandleSyncOptions = {
	branchId: number;
	scrollRef: RefObject<HTMLDivElement | null>;
	nodeRootRef: RefObject<HTMLDivElement | null>;
	forkSourceMessageIds: string[];
	syncDeps: unknown[];
	onScroll?: () => void;
};

/**
 * Deep module for fork-handle positioning: owns bubble refs, scroll/resize
 * listeners, rAF-throttled updateNodeInternals, and clamping math.
 */
export function useForkHandleSync({
	branchId,
	scrollRef,
	nodeRootRef,
	forkSourceMessageIds,
	syncDeps,
	onScroll,
}: UseForkHandleSyncOptions) {
	const forkBubbleRefs = useRef<Map<string, HTMLElement>>(new Map());
	const updateNodeInternals = useUpdateNodeInternals();
	const [forkHandlePositions, setForkHandlePositions] = useState<
		Map<string, ForkHandlePosition>
	>(new Map());
	const forkHandlePositionsRef = useRef(forkHandlePositions);
	forkHandlePositionsRef.current = forkHandlePositions;

	const registerForkBubbleRef = useCallback(
		(messageId: string, el: HTMLElement | null) => {
			if (el === null) {
				forkBubbleRefs.current.delete(messageId);
			} else {
				forkBubbleRefs.current.set(messageId, el);
			}
		},
		[],
	);

	const recomputeForkHandlePositions = useCallback((): boolean => {
		const scrollEl = scrollRef.current;
		const nodeEl = nodeRootRef.current;
		if (scrollEl === null || nodeEl === null) {
			return false;
		}

		const next = new Map<string, ForkHandlePosition>();
		for (const [messageId, bubbleEl] of forkBubbleRefs.current) {
			next.set(
				messageId,
				computeForkHandlePosition(bubbleEl, scrollEl, nodeEl),
			);
		}

		const prev = forkHandlePositionsRef.current;
		let changed = prev.size !== next.size;
		if (!changed) {
			for (const [messageId, position] of next) {
				const prior = prev.get(messageId);
				if (
					prior === undefined ||
					prior.clamp !== position.clamp ||
					Math.abs(prior.topPx - position.topPx) > 0.5
				) {
					changed = true;
					break;
				}
			}
		}

		if (changed) {
			setForkHandlePositions(next);
		}
		return changed;
	}, [nodeRootRef, scrollRef]);

	const syncForkHandlePositions = useCallback(() => {
		if (recomputeForkHandlePositions()) {
			updateNodeInternals(String(branchId));
		}
	}, [branchId, recomputeForkHandlePositions, updateNodeInternals]);

	useLayoutEffect(() => {
		syncForkHandlePositions();
	}, [forkSourceMessageIds, syncForkHandlePositions]);

	useEffect(() => {
		updateNodeInternals(String(branchId));
		syncForkHandlePositions();
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [branchId, syncForkHandlePositions, updateNodeInternals, ...syncDeps]);

	useEffect(() => {
		const element = scrollRef.current;
		if (element === null) {
			return;
		}

		let rafId: number | null = null;
		const handleScroll = () => {
			onScroll?.();
			const positionsChanged = recomputeForkHandlePositions();
			if (!positionsChanged) {
				return;
			}
			if (rafId !== null) {
				cancelAnimationFrame(rafId);
			}
			rafId = requestAnimationFrame(() => {
				updateNodeInternals(String(branchId));
				rafId = null;
			});
		};

		element.addEventListener("scroll", handleScroll);
		return () => {
			element.removeEventListener("scroll", handleScroll);
			if (rafId !== null) {
				cancelAnimationFrame(rafId);
			}
		};
	}, [
		branchId,
		onScroll,
		recomputeForkHandlePositions,
		scrollRef,
		updateNodeInternals,
	]);

	useEffect(() => {
		const handleResize = () => {
			if (recomputeForkHandlePositions()) {
				updateNodeInternals(String(branchId));
			}
		};

		window.addEventListener("resize", handleResize);

		let observer: ResizeObserver | null = null;
		let rafId: number | null = null;
		const nodeEl = nodeRootRef.current;
		const scrollEl = scrollRef.current;

		if (
			typeof ResizeObserver !== "undefined" &&
			(nodeEl !== null || scrollEl !== null)
		) {
			observer = new ResizeObserver(() => {
				recomputeForkHandlePositions();
				if (rafId !== null) {
					cancelAnimationFrame(rafId);
				}
				rafId = requestAnimationFrame(() => {
					updateNodeInternals(String(branchId));
					rafId = null;
				});
			});
			if (nodeEl !== null) {
				observer.observe(nodeEl);
			}
			if (scrollEl !== null) {
				observer.observe(scrollEl);
			}
		}

		return () => {
			window.removeEventListener("resize", handleResize);
			observer?.disconnect();
			if (rafId !== null) {
				cancelAnimationFrame(rafId);
			}
		};
	}, [
		branchId,
		nodeRootRef,
		recomputeForkHandlePositions,
		scrollRef,
		updateNodeInternals,
	]);

	const refreshNodeInternals = useCallback(() => {
		updateNodeInternals(String(branchId));
	}, [branchId, updateNodeInternals]);

	return {
		forkHandlePositions,
		registerForkBubbleRef,
		refreshNodeInternals,
	};
}
