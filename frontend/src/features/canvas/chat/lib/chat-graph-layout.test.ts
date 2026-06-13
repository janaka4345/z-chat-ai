import { describe, expect, it } from 'vitest'

import { forkHandleId } from '#/features/canvas/chat/lib/branch-display.ts'
import {
  buildChatFlowElements,
  layoutVisibleChatBranchGraph,
} from '#/features/canvas/chat/lib/chat-graph-layout.ts'
import {
  CHAT_TEST_BRANCHES,
  makeChatTestBranch,
} from '#/features/canvas/chat/lib/test-fixtures.ts'
import { CHAT_NODE_H, CHAT_NODE_W } from '#/features/canvas/constants.ts'

describe('buildChatFlowElements', () => {
  it('creates one node per branch with chat node type', () => {
    const { nodes } = buildChatFlowElements(CHAT_TEST_BRANCHES)

    expect(nodes).toHaveLength(5)
    expect(nodes.every((node) => node.type === 'chatBranch')).toBe(true)
    expect(nodes[0]?.data.path).toBe('root')
  })

  it('connects parent branches to children via fork message handles', () => {
    const { edges } = buildChatFlowElements(CHAT_TEST_BRANCHES)

    expect(
      edges.some(
        (edge) =>
          edge.source === '1' &&
          edge.target === '2' &&
          edge.sourceHandle === forkHandleId('1-2'),
      ),
    ).toBe(true)
    expect(
      edges.some(
        (edge) =>
          edge.source === '1' &&
          edge.target === '3' &&
          edge.sourceHandle === forkHandleId('1-2'),
      ),
    ).toBe(true)
    expect(
      edges.some(
        (edge) =>
          edge.source === '2' &&
          edge.target === '4' &&
          edge.sourceHandle === forkHandleId('2-2'),
      ),
    ).toBe(true)
  })

  it('produces no parent edge requiring fork handle for root branch', () => {
    const rootOnly = [makeChatTestBranch(1, null, 'root')]
    const { edges } = buildChatFlowElements(rootOnly)

    expect(edges).toHaveLength(0)
  })
})

describe('layoutVisibleChatBranchGraph', () => {
  it('positions nodes using 360×480 dagre dimensions', () => {
    const { nodes } = layoutVisibleChatBranchGraph(CHAT_TEST_BRANCHES)

    expect(nodes.length).toBeGreaterThan(0)
    expect(CHAT_NODE_W).toBe(360)
    expect(CHAT_NODE_H).toBe(480)

    for (const node of nodes) {
      expect(node.draggable).toBe(false)
      expect(typeof node.position.x).toBe('number')
      expect(typeof node.position.y).toBe('number')
    }
  })

  it('assigns distinct positions for each branch node', () => {
    const { nodes } = layoutVisibleChatBranchGraph(CHAT_TEST_BRANCHES)
    const keys = nodes.map(
      (node) => `${node.position.x.toFixed(1)},${node.position.y.toFixed(1)}`,
    )

    expect(new Set(keys).size).toBe(nodes.length)
  })
})
