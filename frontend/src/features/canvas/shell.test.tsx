import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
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
        transcript={<span>Transcript slot</span>}
      />
    </QueryClientProvider>,
  )
}

describe('AppShell layout', () => {
  beforeEach(() => {
    mockDesktopViewport()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('exposes History, main canvas, and Transcript landmarks at desktop width', () => {
    renderDesktopShell()

    expect(screen.getByRole('navigation', { name: /history/i })).toBeTruthy()
    expect(screen.getByRole('main')).toBeTruthy()
    expect(screen.getByRole('complementary', { name: /transcript/i })).toBeTruthy()
    expect(screen.getByText('Canvas slot')).toBeTruthy()
    expect(screen.getByText('Transcript slot')).toBeTruthy()
  })
})
