import { renderHook, act } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

const updateNodeInternalsMock = vi.fn()

vi.mock('@xyflow/react', () => ({
  useUpdateNodeInternals: () => updateNodeInternalsMock,
}))

import { useForkHandleSync } from '#/features/canvas/chat/hooks/use-fork-handle-sync.ts'

describe('useForkHandleSync', () => {
  afterEach(() => {
    vi.clearAllMocks()
  })

  it('computes clamped handle positions for registered bubble refs and calls updateNodeInternals', () => {
    const scrollEl = document.createElement('div')
    const nodeEl = document.createElement('div')
    const bubbleEl = document.createElement('div')

    vi.spyOn(scrollEl, 'getBoundingClientRect').mockReturnValue({
      top: 100,
      bottom: 400,
      left: 0,
      right: 300,
      width: 300,
      height: 300,
      x: 0,
      y: 100,
      toJSON: () => ({}),
    })
    vi.spyOn(nodeEl, 'getBoundingClientRect').mockReturnValue({
      top: 50,
      bottom: 500,
      left: 0,
      right: 300,
      width: 300,
      height: 450,
      x: 0,
      y: 50,
      toJSON: () => ({}),
    })
    vi.spyOn(bubbleEl, 'getBoundingClientRect').mockReturnValue({
      top: 180,
      bottom: 240,
      left: 10,
      right: 290,
      width: 280,
      height: 60,
      x: 10,
      y: 180,
      toJSON: () => ({}),
    })

    const scrollRef = { current: scrollEl }
    const nodeRootRef = { current: nodeEl }

    const { result, rerender } = renderHook(
      ({ ids }: { ids: string[] }) =>
        useForkHandleSync({
          branchId: 7,
          scrollRef,
          nodeRootRef,
          forkSourceMessageIds: ids,
          syncDeps: [],
        }),
      { initialProps: { ids: [] as string[] } },
    )

    act(() => {
      result.current.registerForkBubbleRef('msg-1', bubbleEl)
    })

    rerender({ ids: ['msg-1'] })

    expect(result.current.forkHandlePositions.get('msg-1')).toEqual({
      topPx: 160,
      clamp: 'visible',
    })
    expect(updateNodeInternalsMock).toHaveBeenCalledWith('7')
  })
})
