import { describe, expect, it } from "vitest";

import { forkHandleId } from "#/features/canvas/chat/lib/branch-display.ts";
import {
	buildChatFlowElements,
	layoutVisibleChatBranchGraph,
} from "#/features/canvas/chat/lib/chat-graph-layout.ts";
import {
	CHAT_TEST_BRANCHES,
	makeChatTestBranch,
} from "#/features/canvas/chat/lib/test-fixtures.ts";
import { CHAT_NODE_H, CHAT_NODE_W } from "#/features/canvas/constants.ts";
import { createInitialCollapseState } from "#/features/canvas/lib/depth-collapse.ts";

const collapseOptions = {
	allBranches: CHAT_TEST_BRANCHES,
	collapseState: createInitialCollapseState(),
};

describe("buildChatFlowElements", () => {
	it("creates one node per branch with chat node type", () => {
		const { nodes } = buildChatFlowElements(
			CHAT_TEST_BRANCHES,
			collapseOptions,
		);

		expect(nodes).toHaveLength(5);
		expect(nodes.every((node) => node.type === "chatBranch")).toBe(true);
		expect(nodes[0]?.data.path).toBe("root");
	});

	it("connects parent branches to children via fork message handles", () => {
		const { edges } = buildChatFlowElements(
			CHAT_TEST_BRANCHES,
			collapseOptions,
		);

		expect(
			edges.some(
				(edge) =>
					edge.source === "1" &&
					edge.target === "2" &&
					edge.sourceHandle === forkHandleId("1-2"),
			),
		).toBe(true);
		expect(
			edges.some(
				(edge) =>
					edge.source === "1" &&
					edge.target === "3" &&
					edge.sourceHandle === forkHandleId("1-2"),
			),
		).toBe(true);
		expect(
			edges.some(
				(edge) =>
					edge.source === "2" &&
					edge.target === "4" &&
					edge.sourceHandle === forkHandleId("2-2"),
			),
		).toBe(true);
	});

	it("produces no parent edge requiring fork handle for root branch", () => {
		const rootOnly = [makeChatTestBranch(1, null, "root")];
		const { edges } = buildChatFlowElements(rootOnly, {
			allBranches: rootOnly,
			collapseState: createInitialCollapseState(),
		});

		expect(edges).toHaveLength(0);
	});
});

describe("layoutVisibleChatBranchGraph", () => {
	it("positions nodes using 360×480 default dimensions", () => {
		const { nodes } = layoutVisibleChatBranchGraph(
			CHAT_TEST_BRANCHES,
			undefined,
			{
				allBranches: CHAT_TEST_BRANCHES,
				collapseState: createInitialCollapseState(),
			},
		);

		expect(nodes.length).toBeGreaterThan(0);
		expect(CHAT_NODE_W).toBe(360);
		expect(CHAT_NODE_H).toBe(480);

		for (const node of nodes) {
			expect(node.draggable).toBe(true);
			expect(node.dragHandle).toBe(".chat-window-drag-handle");
			expect(typeof node.position.x).toBe("number");
			expect(typeof node.position.y).toBe("number");
		}
	});

	it("assigns distinct positions for each branch node", () => {
		const { nodes } = layoutVisibleChatBranchGraph(
			CHAT_TEST_BRANCHES,
			undefined,
			{
				allBranches: CHAT_TEST_BRANCHES,
				collapseState: createInitialCollapseState(),
			},
		);
		const keys = nodes.map(
			(node) => `${node.position.x.toFixed(1)},${node.position.y.toFixed(1)}`,
		);

		expect(new Set(keys).size).toBe(nodes.length);
	});

	it("uses per-node width map in spatial tree layout (D-19)", () => {
		const branches = CHAT_TEST_BRANCHES.filter((branch) =>
			[1, 2, 4].includes(branch.id),
		);
		const narrowActive = new Map(
			branches.map((branch) => [
				String(branch.id),
				{
					width: branch.id === 2 ? 200 : CHAT_NODE_W,
					height: CHAT_NODE_H,
				},
			]),
		);

		const layoutOpts = {
			allBranches: branches,
			collapseState: createInitialCollapseState(),
		};
		const desktop = layoutVisibleChatBranchGraph(
			branches,
			undefined,
			layoutOpts,
		);
		const mobile = layoutVisibleChatBranchGraph(
			branches,
			narrowActive,
			layoutOpts,
		);

		const desktopChild = desktop.nodes.find((node) => node.id === "4");
		const mobileChild = mobile.nodes.find((node) => node.id === "4");

		expect(desktopChild?.position.x).not.toBe(mobileChild?.position.x);
	});
});
