import { describe, expect, it } from "vitest";

import { CHAT_NODE_H, CHAT_NODE_W } from "#/features/new-ui/constants.ts";
import {
  buildChatFlowElements,
  layoutMockBranchGraph,
} from "#/features/new-ui/lib/chat-graph-layout.ts";
import { MOCK_BRANCHES } from "#/features/new-ui/mock-data.ts";

describe("buildChatFlowElements", () => {
  it("creates one node per mock branch with chat node type", () => {
    const { nodes } = buildChatFlowElements(MOCK_BRANCHES);

    expect(nodes).toHaveLength(5);
    expect(nodes.every((node) => node.type === "chatBranch")).toBe(true);
    expect(nodes[0]?.data.path).toBe("root");
  });

  it("connects parent branches to children", () => {
    const { edges } = buildChatFlowElements(MOCK_BRANCHES);

    expect(
      edges.some((edge) => edge.source === "1" && edge.target === "2"),
    ).toBe(true);
    expect(
      edges.some((edge) => edge.source === "2" && edge.target === "4"),
    ).toBe(true);
  });
});

describe("layoutMockBranchGraph", () => {
  it("uses fixed chat node dimensions for dagre", () => {
    const { nodes } = layoutMockBranchGraph(MOCK_BRANCHES);

    expect(nodes.length).toBeGreaterThan(0);
    for (const node of nodes) {
      expect(node.draggable).toBe(false);
      expect(typeof node.position.x).toBe("number");
      expect(typeof node.position.y).toBe("number");
    }

    expect(CHAT_NODE_W).toBe(360);
    expect(CHAT_NODE_H).toBe(480);
  });

  it("assigns distinct positions for each branch node", () => {
    const { nodes } = layoutMockBranchGraph(MOCK_BRANCHES);
    const keys = nodes.map(
      (node) => `${node.position.x.toFixed(1)},${node.position.y.toFixed(1)}`,
    );

    expect(new Set(keys).size).toBe(nodes.length);
  });
});
