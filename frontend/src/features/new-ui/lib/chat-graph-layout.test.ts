import { describe, expect, it } from "vitest";

import {
  buildBranchDisplaySegments,
  buildFullMessageList,
  forkHandleId,
  getChildrenByForkMessage,
} from "#/features/new-ui/lib/branch-display.ts";
import {
  buildChatFlowElements,
  layoutMockBranchGraph,
} from "#/features/new-ui/lib/chat-graph-layout.ts";
import { MOCK_BRANCHES, SEED_MESSAGES } from "#/features/new-ui/mock-data.ts";
import { CHAT_NODE_H, CHAT_NODE_W } from "#/features/new-ui/constants.ts";

describe("getChildrenByForkMessage", () => {
  it("maps fork source messages to child branch ids", () => {
    const map = getChildrenByForkMessage(MOCK_BRANCHES);

    expect(map.get("1-2")).toEqual(expect.arrayContaining([2, 3]));
    expect(map.get("2-2")).toEqual([4]);
    expect(map.get("1-4")).toEqual([5]);
  });
});

describe("buildBranchDisplaySegments", () => {
  it("includes inherited prefix, divider, and own messages for child branches", () => {
    const segments = buildBranchDisplaySegments(
      2,
      MOCK_BRANCHES,
      SEED_MESSAGES,
    );

    expect(segments[0]).toMatchObject({
      kind: "message",
      message: { id: "1-1" },
      inherited: true,
    });
    expect(segments.some((segment) => segment.kind === "fork-divider")).toBe(
      true,
    );
    expect(segments.at(-1)).toMatchObject({
      kind: "message",
      message: { id: "2-2" },
      inherited: false,
    });
  });

  it("shows only own messages on root", () => {
    const segments = buildBranchDisplaySegments(
      1,
      MOCK_BRANCHES,
      SEED_MESSAGES,
    );

    expect(segments.every((segment) => segment.kind === "message")).toBe(true);
    expect(
      segments.every(
        (segment) => segment.kind === "message" && segment.inherited === false,
      ),
    ).toBe(true);
  });
});

describe("buildChatFlowElements", () => {
  it("creates one node per mock branch with chat node type", () => {
    const { nodes } = buildChatFlowElements(MOCK_BRANCHES);

    expect(nodes).toHaveLength(5);
    expect(nodes.every((node) => node.type === "chatBranch")).toBe(true);
    expect(nodes[0]?.data.path).toBe("root");
  });

  it("connects parent branches to children via fork message handles", () => {
    const { edges } = buildChatFlowElements(MOCK_BRANCHES);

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

describe("buildFullMessageList", () => {
  it("flattens inherited and own messages for nested branches", () => {
    const full = buildFullMessageList(4, MOCK_BRANCHES, SEED_MESSAGES);
    const ids = full.map((message) => message.id);

    expect(ids).toContain("1-2");
    expect(ids).toContain("2-2");
    expect(ids).toContain("4-1");
  });
});
