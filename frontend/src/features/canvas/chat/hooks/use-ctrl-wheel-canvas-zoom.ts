import { useReactFlow, type Viewport } from "@xyflow/react";
import { type RefObject, useEffect } from "react";

import {
	MAX_CANVAS_ZOOM,
	MIN_CANVAS_ZOOM,
} from "#/features/canvas/constants.ts";

export function computeZoomAroundPoint(
	viewport: Viewport,
	pointer: { x: number; y: number },
	deltaY: number,
	deltaMode: number,
	minZoom = MIN_CANVAS_ZOOM,
	maxZoom = MAX_CANVAS_ZOOM,
): Viewport {
	const factor = deltaMode === 1 ? 0.05 : deltaMode ? 1 : 0.002;
	const nextZoom = Math.min(
		maxZoom,
		Math.max(minZoom, viewport.zoom * 2 ** (-deltaY * factor)),
	);
	if (nextZoom === viewport.zoom) {
		return viewport;
	}
	const scaleRatio = nextZoom / viewport.zoom;
	return {
		x: pointer.x - (pointer.x - viewport.x) * scaleRatio,
		y: pointer.y - (pointer.y - viewport.y) * scaleRatio,
		zoom: nextZoom,
	};
}

/**
 * Allows Ctrl/Cmd + wheel (and trackpad pinch) to zoom the React Flow canvas
 * around the cursor even when hovering a `.nowheel` scroll container.
 */
export function useCtrlWheelCanvasZoom(
	containerRef: RefObject<HTMLElement | null>,
): void {
	const { getViewport, setViewport } = useReactFlow();

	useEffect(() => {
		const scrollEl = containerRef.current;
		if (scrollEl === null) {
			return;
		}
		const handleWheel = (event: WheelEvent) => {
			if (!event.ctrlKey && !event.metaKey) {
				return;
			}
			event.preventDefault();
			const viewport = getViewport();
			const flowRoot = scrollEl.closest(".react-flow");
			const rect = flowRoot?.getBoundingClientRect();
			const pointer =
				rect !== undefined
					? { x: event.clientX - rect.left, y: event.clientY - rect.top }
					: { x: event.clientX, y: event.clientY };

			const nextViewport = computeZoomAroundPoint(
				viewport,
				pointer,
				event.deltaY,
				event.deltaMode,
			);
			if (nextViewport === viewport) {
				return;
			}
			void setViewport(nextViewport);
		};
		scrollEl.addEventListener("wheel", handleWheel, { passive: false });
		return () => {
			scrollEl.removeEventListener("wheel", handleWheel);
		};
	}, [containerRef, getViewport, setViewport]);
}
