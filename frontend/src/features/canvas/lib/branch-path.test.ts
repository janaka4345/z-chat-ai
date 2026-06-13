import { describe, expect, it } from 'vitest'

import { buildBreadcrumbPath } from '#/features/canvas/lib/branch-path.ts'
import type { BranchSummary } from '#/lib/api-client.ts'

function branch(
  id: number,
  parent: number | null,
  path: string,
): BranchSummary {
  return {
    id,
    thread_id: '00000000-0000-4000-8000-000000000099',
    parent_branch_id: parent,
    path,
    created_at: '2026-06-03T00:00:00.000Z',
    is_streaming: false,
    stream_started_at: null,
    fork_source_message_id: null,
  }
}

describe('buildBreadcrumbPath', () => {
  it('returns root→active chain for a linear 3-branch tree', () => {
    const branches = [branch(1, null, '1'), branch(2, 1, '1.1'), branch(3, 2, '1.1.1')]

    const path = buildBreadcrumbPath(branches, 3)

    expect(path).toHaveLength(3)
    expect(path.map((segment) => segment.id)).toEqual([1, 2, 3])
  })
})
