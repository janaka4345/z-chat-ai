import { Graph, layout } from '@dagrejs/dagre'
import type { Edge, Node } from '@xyflow/react'

import { NODE_H, NODE_W } from '#/features/canvas/constants.ts'
import {
  branchHasCollapsedDescendants,
  type filterBranchesForCollapse,
} from '#/features/canvas/lib/depth-collapse.ts'
import type { BranchSummary } from '#/lib/api-client.ts'

export const BRANCH_NODE_TYPE = 'branch' as const

export type BranchNodeData = {
  branchId: number
  path: string
  title: string
  hasCollapsedChildren: boolean
}

export function buildBranchFlowElements(
  branches: readonly BranchSummary[],
  options: {
    allBranches: readonly BranchSummary[]
    expandedBranchIds: ReadonlySet<number>
  },
): { nodes: Node<BranchNodeData>[]; edges: Edge[] } {
  const nodes: Node<BranchNodeData>[] = branches.map((branch) => {
    const segments = branch.path.split('.').filter(Boolean)
    const last = segments[segments.length - 1]
    const title =
      last !== undefined && last.length > 0 ? `Branch ${last}` : 'Root'

    return {
      id: String(branch.id),
      type: BRANCH_NODE_TYPE,
      position: { x: 0, y: 0 },
      data: {
        branchId: branch.id,
        path: branch.path,
        title,
        hasCollapsedChildren: branchHasCollapsedDescendants(
          branch,
          options.allBranches,
          options.expandedBranchIds,
        ),
      },
    }
  })

  const visibleIds = new Set(branches.map((branch) => branch.id))
  const edges: Edge[] = []

  for (const branch of branches) {
    const parentId = branch.parent_branch_id
    if (parentId !== null && visibleIds.has(parentId)) {
      edges.push({
        id: `${parentId}-${branch.id}`,
        source: String(parentId),
        target: String(branch.id),
        type: 'smoothstep',
      })
    }
  }

  return { nodes, edges }
}

export function layoutBranchGraph(
  nodes: Node<BranchNodeData>[],
  edges: Edge[],
  direction: 'LR' | 'TB' = 'LR',
): { nodes: Node<BranchNodeData>[]; edges: Edge[] } {
  const graph = new Graph()
  graph.setDefaultEdgeLabel(() => ({}))
  graph.setGraph({
    rankdir: direction,
    nodesep: 48,
    ranksep: 64,
    marginx: 32,
    marginy: 32,
  })

  for (const node of nodes) {
    graph.setNode(node.id, { width: NODE_W, height: NODE_H })
  }
  for (const edge of edges) {
    graph.setEdge(edge.source, edge.target)
  }

  layout(graph)

  const sourcePosition = direction === 'LR' ? ('right' as const) : ('bottom' as const)
  const targetPosition = direction === 'LR' ? ('left' as const) : ('top' as const)

  return {
    nodes: nodes.map((node) => {
      const position = graph.node(node.id)
      return {
        ...node,
        position: {
          x: position.x - NODE_W / 2,
          y: position.y - NODE_H / 2,
        },
        sourcePosition,
        targetPosition,
        draggable: false,
      }
    }),
    edges,
  }
}

/** Filter → flow elements → dagre layout. */
export function layoutVisibleBranchGraph(
  allBranches: readonly BranchSummary[],
  visibleBranches: readonly BranchSummary[],
  expandedBranchIds: ReadonlySet<number>,
): { nodes: Node<BranchNodeData>[]; edges: Edge[] } {
  const { nodes, edges } = buildBranchFlowElements(visibleBranches, {
    allBranches,
    expandedBranchIds,
  })
  return layoutBranchGraph(nodes, edges)
}
