import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useRef } from 'react'

import { MERGE_POLL_INTERVAL_MS } from '#/features/canvas/constants.ts'
import { getMergeEvent } from '#/lib/api-client.ts'
import { queryKeys } from '#/lib/query-keys.ts'

export function mergePollRefetchInterval(
  status: string | undefined,
): number | false {
  if (status === 'succeeded' || status === 'dlq') {
    return false
  }
  return MERGE_POLL_INTERVAL_MS
}

export function useMergePoll(
  mergeEventId: number | null,
  parentBranchId: number | null,
) {
  const queryClient = useQueryClient()
  const invalidatedParentRef = useRef(false)

  const query = useQuery({
    queryKey: queryKeys.mergeEvent(mergeEventId ?? 'idle'),
    queryFn: () => getMergeEvent(mergeEventId!),
    enabled: mergeEventId !== null,
    refetchInterval: (q) =>
      mergePollRefetchInterval(q.state.data?.status),
  })

  useEffect(() => {
    if (
      query.data?.status !== 'succeeded' ||
      parentBranchId === null ||
      invalidatedParentRef.current
    ) {
      return
    }
    invalidatedParentRef.current = true
    void queryClient.invalidateQueries({
      queryKey: queryKeys.messages(parentBranchId),
    })
  }, [query.data?.status, parentBranchId, queryClient])

  useEffect(() => {
    if (mergeEventId === null) {
      invalidatedParentRef.current = false
    }
  }, [mergeEventId])

  return query
}
