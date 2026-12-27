import { describe, expect, it } from "vitest";

import { computeZoomAroundPoint } from "#/features/canvas/chat/hooks/use-ctrl-wheel-canvas-zoom.ts";
import {
	MAX_CANVAS_ZOOM,
	MIN_CANVAS_ZOOM,
} from "#/features/canvas/constants.ts";

describe("computeZoomAroundPoint", () => {
	it("keeps the flow coordinate under the cursor stationary while zooming in", () => {
		const viewport = { x: 100, y: 50, zoom: 1 };
		const pointer = { x: 400, y: 250 };
		const flowPointBefore = {
			x: (pointer.x - viewport.x) / viewport.zoom,
			y: (pointer.y - viewport.y) / viewport.zoom,
		};

		const next = computeZoomAroundPoint(viewport, pointer, -100, 0);

		expect(next.zoom).toBeGreaterThan(1);
		expect(next.x).not.toBe(viewport.x);
		expect(next.y).not.toBe(viewport.y);

		const flowPointAfter = {
			x: (pointer.x - next.x) / next.zoom,
			y: (pointer.y - next.y) / next.zoom,
		};
		expect(flowPointAfter.x).toBeCloseTo(flowPointBefore.x, 6);
		expect(flowPointAfter.y).toBeCloseTo(flowPointBefore.y, 6);
	});

	it("allows zooming well below 0.5 and above 2 before clamping to [MIN_CANVAS_ZOOM, MAX_CANVAS_ZOOM]", () => {
		const zoomedOut = computeZoomAroundPoint(
			{ x: 0, y: 0, zoom: 0.5 },
			{ x: 200, y: 200 },
			500,
			0,
		);
		expect(zoomedOut.zoom).toBeLessThan(0.5);
		expect(zoomedOut.zoom).toBeGreaterThanOrEqual(MIN_CANVAS_ZOOM);

		const zoomedIn = computeZoomAroundPoint(
			{ x: 0, y: 0, zoom: 2 },
			{ x: 200, y: 200 },
			-500,
			0,
		);
		expect(zoomedIn.zoom).toBeGreaterThan(2);
		expect(zoomedIn.zoom).toBeLessThanOrEqual(MAX_CANVAS_ZOOM);

		const atMax = { x: 0, y: 0, zoom: MAX_CANVAS_ZOOM };
		expect(computeZoomAroundPoint(atMax, { x: 200, y: 200 }, -500, 0)).toBe(
			atMax,
		);

		const atMin = { x: 0, y: 0, zoom: MIN_CANVAS_ZOOM };
		expect(computeZoomAroundPoint(atMin, { x: 200, y: 200 }, 500, 0)).toBe(
			atMin,
		);
	});
});
