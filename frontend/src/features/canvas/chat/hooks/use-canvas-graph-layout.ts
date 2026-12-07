import { useEffect, useMemo, useState } from "react";

import {
	type ChatBranchNodeDimensionMap,
	layoutVisibleChatBranchGraph,
} from "#/features/canvas/chat/lib/chat-graph-layout.ts";
import { resolveBranchDimensions } from "#/features/canvas/chat/lib/window-dimensions.ts";
import { CHAT_NODE_H, CHAT_NODE_W } from "#/features/canvas/constants.ts";
import {
	computeActiveMobileNodeWidth,
	useMobileChatLayout,
} from "#/features/canvas/hooks/use-mobile-chat-layout.ts";
import { filterBranchesForCollapse } from "#/features/canvas/lib/depth-collapse.ts";
import type { BranchSummary } from "#/lib/api-client.ts";

function topologyKey(
	branches: readonly BranchSummary[],
	expandedBranchIds: ReadonlySet<number>,
): string {
	const ids = branches
		.map((branch) => branch.id)
		.sort((a, b) => a - b)
		.join(",");
	const expanded = [...expandedBranchIds].sort((a, b) => a - b).join(",");
	return `${ids}|${expanded}`;
}

/**
 * Deep module for canvas graph layout: owns depth-collapse filtering,
 * responsive mobile node sizing, spatial tree layout, and layoutKey serialization.
 */
export function useCanvasGraphLayout(
	allBranches: readonly BranchSummary[],
	activeBranchId: number | undefined,
	expandedBranchIds: ReadonlySet<number>,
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
			`${topologyKey(allBranches, expandedBranchIds)}|${isMobileLayout ? (activeBranchId ?? "none") : "desktop"}|${isMobileLayout ? activeMobileNodeWidth : CHAT_NODE_W}`,
		[
			activeBranchId,
			activeMobileNodeWidth,
			allBranches,
			expandedBranchIds,
			isMobileLayout,
		],
	);

	const visibleBranches = useMemo(
		() => filterBranchesForCollapse(allBranches, expandedBranchIds),
		[allBranches, expandedBranchIds],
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

	const { nodes, edges } = useMemo(() => {
		if (visibleBranches.length === 0) {
			return { nodes: [], edges: [] };
		}
		return layoutVisibleChatBranchGraph(visibleBranches, nodeDimensions, {
			allBranches,
			expandedBranchIds,
		});
	}, [
		allBranches,
		expandedBranchIds,
		layoutKey,
		nodeDimensions,
		visibleBranches,
	]);

	return {
		nodes,
		edges,
		layoutKey,
		isMobileLayout,
		activeMobileNodeWidth,
		visibleBranches,
	};
}
