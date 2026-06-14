import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppShellLayout } from '#/features/canvas/app-shell.tsx'

function mockDesktopViewport() {
  const matchers: Record<string, boolean> = {
    '(min-width: 1024px)': true,
    '(min-width: 768px) and (max-width: 1023px)': false,
    '(min-height: 600px)': true,
  }

  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: matchers[query] ?? false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as typeof window.matchMedia
}

function renderDesktopShell() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <AppShellLayout
        history={<span>History slot</span>}
        canvas={<span>Canvas slot</span>}
      />
    </QueryClientProvider>,
  )
}

describe('AppShell layout', () => {
  beforeEach(() => {
    mockDesktopViewport()
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('exposes History and main canvas landmarks at desktop width', () => {
    renderDesktopShell()

    expect(screen.getByRole('navigation', { name: /history/i })).toBeTruthy()
    expect(screen.getByRole('main')).toBeTruthy()
    expect(screen.getByText('Canvas slot')).toBeTruthy()
    expect(screen.queryByRole('complementary', { name: /transcript/i })).toBeNull()
  })

  it('uses viewport-height shell classes', () => {
    const { container } = renderDesktopShell()

    const root = container.firstElementChild
    expect(root).toBeTruthy()
    expect(root?.className).toMatch(/h-dvh/)

    const main = container.querySelector('main')
    expect(main).toBeTruthy()
    expect(main?.className).toMatch(/min-h-0|flex-1/)

    const grid = root?.querySelector('.min-h-0.flex-1')
    expect(grid).toBeTruthy()
  })
})
