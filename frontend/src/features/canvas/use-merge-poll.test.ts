import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook, waitFor } from '@testing-library/react'
import { createElement, type ReactNode } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { MERGE_POLL_INTERVAL_MS } from '#/features/canvas/constants.ts'
import {
  mergePollRefetchInterval,
  useMergePoll,
} from '#/features/canvas/hooks/use-merge-poll.ts'
import * as apiClient from '#/lib/api-client.ts'

describe('mergePollRefetchInterval', () => {
  it('polls every 2000ms while status is pending', () => {
    expect(mergePollRefetchInterval('pending')).toBe(MERGE_POLL_INTERVAL_MS)
    expect(mergePollRefetchInterval(undefined)).toBe(MERGE_POLL_INTERVAL_MS)
  })

  it('stops polling when status is succeeded', () => {
    expect(mergePollRefetchInterval('succeeded')).toBe(false)
  })

  it('stops polling when status is dlq', () => {
    expect(mergePollRefetchInterval('dlq')).toBe(false)
  })
})

describe('useMergePoll', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('invalidates parent messages when poll reaches succeeded', async () => {
    const getMergeEvent = vi.spyOn(apiClient, 'getMergeEvent')
    getMergeEvent.mockResolvedValue({
      id: 42,
      target_branch_id: 10,
      source_branch_id: 11,
      status: 'succeeded',
      attempt_count: 0,
      last_error: null,
      next_retry_at: null,
      dlq_at: null,
      created_at: new Date().toISOString(),
    })

    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    })
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries')

    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client: queryClient }, children)

    const { result } = renderHook(() => useMergePoll(42, 10), { wrapper })

    await waitFor(() => expect(result.current.data?.status).toBe('succeeded'))
    expect(invalidateSpy).toHaveBeenCalledWith({
      queryKey: ['branches', 10, 'messages'],
    })
  })
})
