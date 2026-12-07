import { normalizeCanvasZoom } from "#/features/canvas/chat/lib/edge-routing.ts";

export type BubbleClamp = "visible" | "above" | "below";

export type ForkHandlePosition = {
	topPx: number;
	clamp: BubbleClamp;
};

export function clampBubbleToScrollport(
	bubbleEl: HTMLElement,
	scrollEl: HTMLElement,
): BubbleClamp {
	const bubbleRect = bubbleEl.getBoundingClientRect();
	const scrollRect = scrollEl.getBoundingClientRect();

	if (bubbleRect.bottom <= scrollRect.top) {
		return "above";
	}
	if (bubbleRect.top >= scrollRect.bottom) {
		return "below";
	}
	return "visible";
}

/** Pixel `top` for a fork handle relative to the chat node root (not the bubble). */
export function computeForkHandleTopPx(
	bubbleEl: HTMLElement,
	scrollEl: HTMLElement,
	nodeEl: HTMLElement,
	zoom = 1,
): number {
	const safeZoom = normalizeCanvasZoom(zoom);
	const nodeRect = nodeEl.getBoundingClientRect();
	const scrollRect = scrollEl.getBoundingClientRect();
	const bubbleRect = bubbleEl.getBoundingClientRect();

	const scrollTopPx = (scrollRect.top - nodeRect.top) / safeZoom;
	const scrollBottomPx = (scrollRect.bottom - nodeRect.top) / safeZoom;

	if (bubbleRect.bottom <= scrollRect.top) {
		return scrollTopPx;
	}
	if (bubbleRect.top >= scrollRect.bottom) {
		return scrollBottomPx;
	}

	const bubbleCenterY = (bubbleRect.top + bubbleRect.bottom) / 2;
	const rawTopPx = (bubbleCenterY - nodeRect.top) / safeZoom;
	return Math.min(scrollBottomPx, Math.max(scrollTopPx, rawTopPx));
}

export function computeForkHandlePosition(
	bubbleEl: HTMLElement,
	scrollEl: HTMLElement,
	nodeEl: HTMLElement,
	zoom = 1,
): ForkHandlePosition {
	const clamp = clampBubbleToScrollport(bubbleEl, scrollEl);
	const topPx = computeForkHandleTopPx(bubbleEl, scrollEl, nodeEl, zoom);
	return { topPx, clamp };
}

/** @deprecated Prefer computeForkHandlePosition — kept for tests */
export function forkHandleTopPercent(clamp: BubbleClamp): string {
	switch (clamp) {
		case "visible":
			return "50%";
		case "above":
			return "0%";
		case "below":
			return "100%";
	}
}

export function forkHandlePositionStyle(position: ForkHandlePosition): {
	top: number;
	transform: string;
} {
	switch (position.clamp) {
		case "visible":
			return { top: position.topPx, transform: "translateY(-50%)" };
		case "above":
			return { top: position.topPx, transform: "translateY(0)" };
		case "below":
			return { top: position.topPx, transform: "translateY(-100%)" };
	}
}
