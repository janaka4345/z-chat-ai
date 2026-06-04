import { describe, expect, it } from 'vitest'

import {
  branchDepth,
  CANVAS_COLLAPSE_DEPTH,
  filterBranchesForCollapse,
} from '#/features/canvas/lib/depth-collapse.ts'
import { buildSyntheticBranchTree } from '#/features/canvas/test-fixtures.ts'

describe('branchDepth', () => {
  it('counts dot-separated path segments', () => {
    expect(branchDepth('1')).toBe(1)
    expect(branchDepth('1.2.3')).toBe(3)
    expect(branchDepth('root.child1.child2')).toBe(3)
  })
})

describe('filterBranchesForCollapse', () => {
  it('excludes branches deeper than CANVAS_COLLAPSE_DEPTH by default', () => {
    const branches = [
      { id: 1, path: '1' },
      { id: 2, path: '1.1' },
      { id: 3, path: '1.1.1' },
      { id: 4, path: '1.1.1.1' },
    ]

    const visible = filterBranchesForCollapse(branches, new Set())

    expect(CANVAS_COLLAPSE_DEPTH).toBe(3)
    expect(visible.map((branch) => branch.id)).toEqual([1, 2, 3])
  })

  it('includes deep branches when an ancestor is expanded', () => {
    const branches = [
      { id: 1, path: '1' },
      { id: 2, path: '1.1' },
      { id: 3, path: '1.1.1' },
      { id: 4, path: '1.1.1.1' },
    ]

    const visible = filterBranchesForCollapse(branches, new Set([3]))

    expect(visible.map((branch) => branch.id)).toEqual([1, 2, 3, 4])
  })

  it('handles synthetic 120-node fixture without throwing', () => {
    const branches = buildSyntheticBranchTree(120)
    const visible = filterBranchesForCollapse(branches, new Set())

    expect(branches).toHaveLength(120)
    expect(visible.length).toBeGreaterThan(0)
    expect(visible.length).toBeLessThan(120)
  })
})
