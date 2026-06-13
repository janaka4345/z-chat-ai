import { Graph, layout } from "@dagrejs/dagre";
import { Position, type Edge, type Node } from "@xyflow/react";

import { forkHandleId } from "#/features/new-ui/lib/branch-display.ts";
import { CHAT_NODE_H, CHAT_NODE_W } from "#/features/new-ui/constants.ts";
import type { MockBranch } from "#/features/new-ui/mock-data.ts";

export const CHAT_BRANCH_NODE_TYPE = "chatBranch" as const;

export type ChatBranchNodeData = {
  branchId: number;
  path: string;
  title: string;
};

export function buildChatFlowElements(branches: readonly MockBranch[]): {
  nodes: Node<ChatBranchNodeData>[];
  edges: Edge[];
} {
  const nodes: Node<ChatBranchNodeData>[] = branches.map((branch) => ({
    id: String(branch.id),
    type: CHAT_BRANCH_NODE_TYPE,
    position: { x: 0, y: 0 },
    data: {
      branchId: branch.id,
      path: branch.path,
      title: branch.title,
    },
  }));

  const visibleIds = new Set(branches.map((branch) => branch.id));
  const edges: Edge[] = [];

  for (const branch of branches) {
    const parentId = branch.parentBranchId;
    if (
      parentId === null ||
      branch.forkSourceMessageId === null ||
      !visibleIds.has(parentId)
    ) {
      continue;
    }

    edges.push({
      id: `${parentId}-${branch.id}-${branch.forkSourceMessageId}`,
      source: String(parentId),
      sourceHandle: forkHandleId(branch.forkSourceMessageId),
      target: String(branch.id),
      targetHandle: "target",
      type: "smoothstep",
      style: { stroke: "#94A3B8", strokeWidth: 2 },
    });
  }

  return { nodes, edges };
}

export function layoutChatBranchGraph(
  nodes: Node<ChatBranchNodeData>[],
  edges: Edge[],
  direction: "LR" | "TB" = "LR",
): { nodes: Node<ChatBranchNodeData>[]; edges: Edge[] } {
  const graph = new Graph();
  graph.setDefaultEdgeLabel(() => ({}));
  graph.setGraph({
    rankdir: direction,
    nodesep: 80,
    ranksep: 120,
    marginx: 48,
    marginy: 48,
  });

  for (const node of nodes) {
    graph.setNode(node.id, { width: CHAT_NODE_W, height: CHAT_NODE_H });
  }
  for (const edge of edges) {
    graph.setEdge(edge.source, edge.target);
  }

  layout(graph);

  const sourcePosition = direction === "LR" ? Position.Right : Position.Bottom;
  const targetPosition = direction === "LR" ? Position.Left : Position.Top;

  return {
    nodes: nodes.map((node) => {
      const position = graph.node(node.id);
      return {
        ...node,
        position: {
          x: position.x - CHAT_NODE_W / 2,
          y: position.y - CHAT_NODE_H / 2,
        },
        sourcePosition,
        targetPosition,
        draggable: false,
      };
    }),
    edges,
  };
}

export function layoutMockBranchGraph(branches: readonly MockBranch[]): {
  nodes: Node<ChatBranchNodeData>[];
  edges: Edge[];
} {
  const { nodes, edges } = buildChatFlowElements(branches);
  return layoutChatBranchGraph(nodes, edges);
}
