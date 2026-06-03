import { describe, expect, it } from 'vitest'

import { buildSyntheticBranchTree } from '#/features/canvas/test-fixtures.ts'

describe('BranchCanvas render-count scaffold', () => {
  it('buildSyntheticBranchTree produces 120 branches for CAN-04', () => {
    const branches = buildSyntheticBranchTree(120)
    expect(branches).toHaveLength(120)
    expect(new Set(branches.map((branch) => branch.id)).size).toBe(120)
  })

  it.skip('120 nodes should mount fewer than 30 branch-node elements after collapse', () => {
    // TODO(05-03): render BranchCanvas inside ReactFlowProvider and assert:
    // screen.getAllByTestId('branch-node').length < 30
  })
})
