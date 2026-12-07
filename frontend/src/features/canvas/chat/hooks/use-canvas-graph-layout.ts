import type { XYPosition } from "@xyflow/react";
import { useEffect, useMemo, useState } from "react";

import {
	type ChatBranchNodeDimensionMap,
	layoutVisibleChatBranchGraph,
} from "#/features/canvas/chat/lib/chat-graph-layout.ts";
import {
	computeTreeAutoArrangeLayout,
	type SpatialSize,
} from "#/features/canvas/chat/lib/spatial-layout.ts";
import { resolveBranchDimensions } from "#/features/canvas/chat/lib/window-dimensions.ts";
import { CHAT_NODE_H, CHAT_NODE_W } from "#/features/canvas/constants.ts";
import {
	computeActiveMobileNodeWidth,
	useMobileChatLayout,
} from "#/features/canvas/hooks/use-mobile-chat-layout.ts";
import {
	type CollapseStateInput,
	filterBranchesForCollapse,
} from "#/features/canvas/lib/depth-collapse.ts";
import type { BranchSummary } from "#/lib/api-client.ts";

function topologyKey(
	branches: readonly BranchSummary[],
	collapseState: CollapseStateInput,
): string {
	const ids = branches
		.map((branch) => branch.id)
		.sort((a, b) => a - b)
		.join(",");
	if (!("collapsedBranchIds" in collapseState)) {
		const expanded = [...collapseState].sort((a, b) => a - b).join(",");
		return `${ids}||${expanded}`;
	}
	const collapsed = [...collapseState.collapsedBranchIds]
		.sort((a, b) => a - b)
		.join(",");
	const expanded = [...collapseState.expandedBranchIds]
		.sort((a, b) => a - b)
		.join(",");
	return `${ids}|${collapsed}|${expanded}`;
}

/**
 * Deep module for canvas graph layout: owns depth-collapse filtering,
 * responsive mobile node sizing, spatial tree layout, full-tree fallback
 * positions, and layoutKey serialization.
 */
export function useCanvasGraphLayout(
	allBranches: readonly BranchSummary[],
	activeBranchId: number | undefined,
	collapseState: CollapseStateInput,
) {
	const isMobileLayout = useMobileChatLayout();
	const [viewportWidth, setViewportWidth] = useState(
		typeof window !== "undefined" ? window.innerWidth : 1024,
	);

	useEffect(() => {
		const update = () => {
			setViewportWidth(window.innerWidth);
		};
		update();
		window.addEventListener("resize", update);
		return () => window.removeEventListener("resize", update);
	}, []);

	const activeMobileNodeWidth = useMemo(
		() => computeActiveMobileNodeWidth(viewportWidth),
		[viewportWidth],
	);

	const layoutKey = useMemo(
		() =>
			`${topologyKey(allBranches, collapseState)}|${isMobileLayout ? (activeBranchId ?? "none") : "desktop"}|${isMobileLayout ? activeMobileNodeWidth : CHAT_NODE_W}`,
		[
			activeBranchId,
			activeMobileNodeWidth,
			allBranches,
			collapseState,
			isMobileLayout,
		],
	);

	const visibleBranches = useMemo(
		() => filterBranchesForCollapse(allBranches, collapseState),
		[allBranches, collapseState],
	);

	const nodeDimensions = useMemo((): ChatBranchNodeDimensionMap | undefined => {
		const hasCustomDimensions = visibleBranches.some(
			(branch) =>
				(typeof branch.width === "number" &&
					Number.isFinite(branch.width) &&
					branch.width > 0) ||
				(typeof branch.height === "number" &&
					Number.isFinite(branch.height) &&
					branch.height > 0),
		);
		if (!isMobileLayout && !hasCustomDimensions) {
			return undefined;
		}

		const resolved = resolveBranchDimensions(visibleBranches, new Map(), {
			isMobileLayout,
			activeBranchId,
			activeMobileNodeWidth,
		});
		const map = new Map<string, { width: number; height: number }>();
		for (const branch of visibleBranches) {
			const dims = resolved.get(branch.id);
			map.set(String(branch.id), {
				width: dims?.width ?? CHAT_NODE_W,
				height: dims?.height ?? CHAT_NODE_H,
			});
		}
		return map;
	}, [activeBranchId, activeMobileNodeWidth, isMobileLayout, visibleBranches]);

	const allBranchFallbackPositions = useMemo((): Map<number, XYPosition> => {
		if (allBranches.length === 0) {
			return new Map();
		}
		const resolved = resolveBranchDimensions(allBranches, new Map(), {
			isMobileLayout,
			activeBranchId,
			activeMobileNodeWidth,
		});
		const dimensionsByBranchId = new Map<number, SpatialSize>();
		for (const branch of allBranches) {
			const dims = resolved.get(branch.id);
			dimensionsByBranchId.set(branch.id, {
				width: dims?.width ?? CHAT_NODE_W,
				height: dims?.height ?? CHAT_NODE_H,
			});
		}
		return computeTreeAutoArrangeLayout(allBranches, { dimensionsByBranchId });
	}, [activeBranchId, activeMobileNodeWidth, allBranches, isMobileLayout]);

	const { nodes, edges } = useMemo(() => {
		if (visibleBranches.length === 0) {
			return { nodes: [], edges: [] };
		}
		return layoutVisibleChatBranchGraph(visibleBranches, nodeDimensions, {
			allBranches,
			collapseState,
		});
	}, [allBranches, collapseState, layoutKey, nodeDimensions, visibleBranches]);

	return {
		nodes,
		edges,
		layoutKey,
		isMobileLayout,
		activeMobileNodeWidth,
		visibleBranches,
		allBranchFallbackPositions,
	};
}
