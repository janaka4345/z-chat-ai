import { describe, expect, it, vi } from 'vitest'

import { buildBreadcrumbPath } from '#/features/canvas/lib/branch-path.ts'
import {
  createBranchNavigationHandlers,
  navigateToBranch,
  registerCanvasFitView,
  requestFitViewToBranch,
} from '#/features/canvas/lib/branch-navigation.ts'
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

describe('canvas navigation primitives', () => {
  it('routes canvas, minimap, breadcrumb, and history clicks through setActiveBranchId', () => {
    const setActiveBranchId = vi.fn<(id: number) => void>()
    const handlers = createBranchNavigationHandlers(setActiveBranchId)

    handlers.onCanvasNodeClick(42)
    handlers.onMinimapClick(42)
    handlers.onBreadcrumbClick(42)
    handlers.onHistoryBranchClick(42)

    expect(setActiveBranchId).toHaveBeenCalledTimes(4)
    expect(setActiveBranchId).toHaveBeenNthCalledWith(1, 42)
    expect(setActiveBranchId).toHaveBeenNthCalledWith(4, 42)
  })

  it('minimap click alone re-enters a branch in one interaction (D-07)', () => {
    const setActiveBranchId = vi.fn<(id: number) => void>()
    const { onMinimapClick } = createBranchNavigationHandlers(setActiveBranchId)

    onMinimapClick(7)

    expect(setActiveBranchId).toHaveBeenCalledOnce()
    expect(setActiveBranchId).toHaveBeenCalledWith(7)
  })

  it('breadcrumb segment click selects that branch in the path', () => {
    const branches = [
      branch(1, null, '1'),
      branch(2, 1, '1.1'),
      branch(3, 2, '1.1.1'),
    ]
    const setActiveBranchId = vi.fn<(id: number) => void>()
    const path = buildBreadcrumbPath(branches, 3)

    path[1]!.id
    createBranchNavigationHandlers(setActiveBranchId).onBreadcrumbClick(
      path[1]!.id,
    )

    expect(setActiveBranchId).toHaveBeenCalledWith(2)
  })

  it('navigateToBranch invokes registered canvas fitView (CAN5B-09)', () => {
    const setActiveBranchId = vi.fn<(id: number) => void>()
    const fitView = vi.fn<(branchId: number) => void>()

    const unregister = registerCanvasFitView(fitView)
    navigateToBranch(setActiveBranchId, 9)

    expect(setActiveBranchId).toHaveBeenCalledWith(9)
    expect(fitView).toHaveBeenCalledWith(9)

    unregister()
    requestFitViewToBranch(9)
    expect(fitView).toHaveBeenCalledOnce()
  })
})
