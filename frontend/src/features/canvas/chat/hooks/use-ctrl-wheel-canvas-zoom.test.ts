import { describe, expect, it } from "vitest";

import { computeZoomAroundPoint } from "#/features/canvas/chat/hooks/use-ctrl-wheel-canvas-zoom.ts";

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

	it("clamps zoom to [minZoom, maxZoom] and returns the same reference at bounds", () => {
		const atMax = { x: 0, y: 0, zoom: 2 };
		expect(computeZoomAroundPoint(atMax, { x: 200, y: 200 }, -500, 0)).toBe(
			atMax,
		);

		const atMin = { x: 0, y: 0, zoom: 0.5 };
		expect(computeZoomAroundPoint(atMin, { x: 200, y: 200 }, 500, 0)).toBe(
			atMin,
		);
	});
});
