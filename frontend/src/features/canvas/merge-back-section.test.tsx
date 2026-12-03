import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MergeBackSection } from '#/features/canvas/merge-back-section.tsx'
import * as apiClient from '#/lib/api-client.ts'

function renderWithQueryClient(ui: ReactNode, queryClient?: QueryClient) {
  const client =
    queryClient ??
    new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
  return {
    client,
    ...render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>),
  }
}

describe('MergeBackSection', () => {
  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
  })

  it('disables Merge back while streaming', () => {
    renderWithQueryClient(
      <MergeBackSection
        branchId={11}
        parentBranchId={10}
        threadId="1"
        isStreaming={true}
        onMerged={vi.fn()}
      />,
    )

    const button = screen.getByRole('button', {
      name: 'Merge back',
    }) as HTMLButtonElement
    expect(button.disabled).toBe(true)
  })

  it('runs idle -> starting -> polling -> succeeded, invalidates queries, and calls onMerged once', async () => {
    const mergeBranch = vi.spyOn(apiClient, 'mergeBranch').mockResolvedValue({
      merge_event_id: 42,
      status: 'pending',
      existing: false,
    })
    const getMergeEvent = vi.spyOn(apiClient, 'getMergeEvent').mockResolvedValue({
      id: 42,
      target_branch_id: 10,
      source_branch_id: 11,
      status: 'succeeded',
      attempt_count: 1,
      last_error: null,
      next_retry_at: null,
      dlq_at: null,
      created_at: new Date().toISOString(),
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')
    const onMerged = vi.fn()

    renderWithQueryClient(
      <MergeBackSection
        branchId={11}
        parentBranchId={10}
        threadId="1"
        isStreaming={false}
        onMerged={onMerged}
      />,
      queryClient,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Merge back' }))

    await waitFor(() => expect(mergeBranch).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(getMergeEvent).toHaveBeenCalledWith(42))
    await waitFor(() => expect(onMerged).toHaveBeenCalledTimes(1))

    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['branches', 10, 'messages'],
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['branches', 11, 'messages'],
    })
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['threads', '1', 'branches'],
    })
  })

  it('renders inline retryable failure when pending with last_error and next_retry_at', async () => {
    vi.spyOn(apiClient, 'mergeBranch').mockResolvedValue({
      merge_event_id: 43,
      status: 'pending',
      existing: false,
    })
    vi.spyOn(apiClient, 'getMergeEvent').mockResolvedValue({
      id: 43,
      target_branch_id: 10,
      source_branch_id: 11,
      status: 'pending',
      attempt_count: 1,
      last_error: 'Temporary LLM timeout',
      next_retry_at: new Date(Date.now() + 5000).toISOString(),
      dlq_at: null,
      created_at: new Date().toISOString(),
    })

    renderWithQueryClient(
      <MergeBackSection
        branchId={11}
        parentBranchId={10}
        threadId="1"
        isStreaming={false}
        onMerged={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Merge back' }))

    await waitFor(() =>
      expect(screen.getByText('Temporary LLM timeout')).toBeTruthy(),
    )
    expect(screen.getByRole('alert')).toBeTruthy()
  })

  it('renders DLQ banner and supports Dismiss and Try again', async () => {
    const mergeBranch = vi
      .spyOn(apiClient, 'mergeBranch')
      .mockResolvedValue({ merge_event_id: 44, status: 'pending', existing: false })
    vi.spyOn(apiClient, 'getMergeEvent').mockResolvedValue({
      id: 44,
      target_branch_id: 10,
      source_branch_id: 11,
      status: 'dlq',
      attempt_count: 3,
      last_error: 'Permanent failure',
      next_retry_at: null,
      dlq_at: new Date().toISOString(),
      created_at: new Date().toISOString(),
    })

    renderWithQueryClient(
      <MergeBackSection
        branchId={11}
        parentBranchId={10}
        threadId="1"
        isStreaming={false}
        onMerged={vi.fn()}
      />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Merge back' }))

    await waitFor(() =>
      expect(screen.getByText('Merge could not be completed')).toBeTruthy(),
    )

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(mergeBranch).toHaveBeenCalledTimes(2))

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))
    expect(
      screen.queryByText('Merge could not be completed'),
    ).toBeNull()
  })
})
