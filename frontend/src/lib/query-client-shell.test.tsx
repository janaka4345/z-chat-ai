import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { Home } from '#/lib/home-shell.tsx'

describe('QueryClient shell', () => {
  it('wraps Home with the same QueryClient pattern as getContext()', () => {
    const queryClient = new QueryClient()
    render(
      <QueryClientProvider client={queryClient}>
        <Home />
      </QueryClientProvider>,
    )
    expect(screen.getByText('History')).toBeTruthy()
    expect(screen.getByText('Canvas preview')).toBeTruthy()
  })
})
