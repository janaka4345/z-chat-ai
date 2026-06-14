import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ForkButton } from '#/features/canvas/fork-button.tsx'

function renderForkButton(isStreaming: boolean) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  })

  return render(
    <QueryClientProvider client={queryClient}>
      <div className="group/bubble">
        <ForkButton
          branchId={1}
          threadId="00000000-0000-4000-8000-000000000001"
          sourceMessageId="00000000-0000-4000-8000-000000000002"
          isStreaming={isStreaming}
          setActiveBranchId={vi.fn()}
        />
      </div>
    </QueryClientProvider>,
  )
}

describe('Fork affordance', () => {
  afterEach(() => {
    cleanup()
  })

  it('disables fork while streaming', () => {
    renderForkButton(true)
    const button = screen.getByRole('button', {
      name: 'Fork this reply into a new branch',
    })
    expect(button.hasAttribute('disabled')).toBe(true)
  })

  it('enables fork when not streaming', () => {
    renderForkButton(false)
    const button = screen.getByRole('button', {
      name: 'Fork this reply into a new branch',
    })
    expect(button.hasAttribute('disabled')).toBe(false)
  })

  it('uses bubble group hover selectors for visibility', () => {
    renderForkButton(false)
    const button = screen.getByRole('button', {
      name: 'Fork this reply into a new branch',
    })
    expect(button.className).toContain('opacity-0')
    expect(button.className).toContain('group-hover/bubble:opacity-100')
    expect(button.className).toContain('group-focus-within/bubble:opacity-100')
  })
})
