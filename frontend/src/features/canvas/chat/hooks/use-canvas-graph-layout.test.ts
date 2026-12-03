import { renderHook } from '@testing-library/react'
import { beforeAll, describe, expect, it, vi } from 'vitest'

import { useCanvasGraphLayout } from '#/features/canvas/chat/hooks/use-canvas-graph-layout.ts'
import type { BranchSummary } from '#/lib/api-client.ts'

beforeAll(() => {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  })
})

const branches: BranchSummary[] = [
  {
    id: 1,
    thread_id: '10',
    parent_branch_id: null,
    fork_source_message_id: null,
    depth: 0,
    path: '0',
    is_streaming: false,
    created_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 2,
    thread_id: '10',
    parent_branch_id: 1,
    fork_source_message_id: 'm1',
    depth: 1,
    path: '0.1',
    is_streaming: false,
    created_at: '2026-01-01T00:01:00Z',
  },
  {
    id: 3,
    thread_id: '10',
    parent_branch_id: 2,
    fork_source_message_id: 'm2',
    depth: 2,
    path: '0.1.2',
    is_streaming: false,
    created_at: '2026-01-01T00:02:00Z',
  },
  {
    id: 4,
    thread_id: '10',
    parent_branch_id: 3,
    fork_source_message_id: 'm3',
    depth: 3,
    path: '0.1.2.3',
    is_streaming: false,
    created_at: '2026-01-01T00:03:00Z',
  },
]

describe('useCanvasGraphLayout', () => {
  it('filters collapsed depth-2 branches and lays out visible nodes', () => {
    const { result, rerender } = renderHook(
      ({ expanded }: { expanded: ReadonlySet<number> }) =>
        useCanvasGraphLayout(branches, 1, expanded),
      { initialProps: { expanded: new Set<number>() as ReadonlySet<number> } },
    )

    expect(result.current.nodes.map((n) => n.id)).toEqual(['1', '2', '3'])
    expect(result.current.edges).toHaveLength(2)

    rerender({ expanded: new Set([3]) })

    expect(result.current.nodes.map((n) => n.id)).toEqual(['1', '2', '3', '4'])
    expect(result.current.edges).toHaveLength(3)
  })
})
