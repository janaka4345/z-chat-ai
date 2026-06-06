import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { BranchCanvas } from '#/features/canvas/branch-canvas.tsx'
import { buildSyntheticBranchTree } from '#/features/canvas/test-fixtures.ts'

function renderBranchCanvas(branches = buildSyntheticBranchTree(120)) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <div style={{ width: 800, height: 600 }}>
        <BranchCanvas
          activeBranchId={1}
          onActiveBranchChange={() => {}}
          branchesOverride={branches}
        />
      </div>
    </QueryClientProvider>,
  )
}

describe('BranchCanvas render-count scaffold', () => {
  beforeEach(() => {
    class ResizeObserverMock {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', ResizeObserverMock)

    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })) as typeof window.matchMedia
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('buildSyntheticBranchTree produces 120 branches for CAN-04', () => {
    const branches = buildSyntheticBranchTree(120)
    expect(branches).toHaveLength(120)
    expect(new Set(branches.map((branch) => branch.id)).size).toBe(120)
  })

  it('120 nodes should mount fewer than 30 branch-node elements after collapse', () => {
    renderBranchCanvas()
    const mounted = screen.getAllByTestId('branch-node')
    expect(mounted.length).toBeGreaterThan(0)
    expect(mounted.length).toBeLessThan(30)
  })
})
