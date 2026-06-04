import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mockNavigate = vi.fn()

let mockSearch: { thread?: string; branch?: number } = {}

vi.mock('#/routes/index.tsx', () => ({
  Route: {
    useSearch: () => mockSearch,
    useNavigate: () => mockNavigate,
  },
}))

import { useActiveBranch } from '#/features/canvas/hooks/use-active-branch.ts'

describe('useActiveBranch', () => {
  beforeEach(() => {
    mockNavigate.mockClear()
    mockSearch = {}
  })

  it('reads threadId and activeBranchId from search params', () => {
    mockSearch = {
      thread: '11111111-1111-4111-8111-111111111111',
      branch: 7,
    }

    const { result } = renderHook(() => useActiveBranch())

    expect(result.current.threadId).toBe('11111111-1111-4111-8111-111111111111')
    expect(result.current.activeBranchId).toBe(7)
  })

  it('setActiveBranchId merges branch without dropping thread', () => {
    mockSearch = {
      thread: '11111111-1111-4111-8111-111111111111',
      branch: 1,
    }

    const { result } = renderHook(() => useActiveBranch())

    act(() => {
      result.current.setActiveBranchId(42)
    })

    expect(mockNavigate).toHaveBeenCalledOnce()
    const navigateArg = mockNavigate.mock.calls[0]?.[0] as {
      search: (prev: typeof mockSearch) => typeof mockSearch
    }
    const next = navigateArg.search(mockSearch)
    expect(next.branch).toBe(42)
    expect(next.thread).toBe('11111111-1111-4111-8111-111111111111')
  })
})
