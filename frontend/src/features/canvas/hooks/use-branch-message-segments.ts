import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo } from 'react'

import {
  buildBranchDisplaySegments,
  getChildrenByForkMessage,
  type DisplaySegment,
} from '#/features/canvas/chat/lib/branch-display.ts'
import {
  listBranchMessages,
  type BranchSummary,
  type MessageSummary,
} from '#/lib/api-client.ts'
import { queryKeys } from '#/lib/query-keys.ts'

export { getChildrenByForkMessage }

export function buildAncestorChain(
  branchId: number,
  branches: readonly BranchSummary[],
): number[] {
  const chain: number[] = []
  let currentId: number | null = branchId

  while (currentId !== null) {
    const branch = branches.find((item) => item.id === currentId)
    if (branch === undefined) {
      break
    }
    chain.unshift(currentId)
    currentId = branch.parent_branch_id
  }

  return chain
}

function isInActiveAncestorChain(
  branchId: number,
  activeBranchId: number | undefined,
  branches: readonly BranchSummary[],
): boolean {
  if (activeBranchId === undefined) {
    return false
  }
  return buildAncestorChain(activeBranchId, branches).includes(branchId)
}

function flattenChainMessages(
  chain: readonly number[],
  messagesByBranchId: ReadonlyMap<number, MessageSummary[]>,
): MessageSummary[] {
  const flat: MessageSummary[] = []
  for (const id of chain) {
    const messages = messagesByBranchId.get(id)
    if (messages !== undefined) {
      flat.push(...messages)
    }
  }
  return flat
}

/** Prefetch messages for the active branch ancestor chain (D-01). */
export function useActiveBranchAncestorPrefetch(
  activeBranchId: number | undefined,
  branches: readonly BranchSummary[],
): void {
  const queryClient = useQueryClient()

  useEffect(() => {
    if (activeBranchId === undefined) {
      return
    }

    const chain = buildAncestorChain(activeBranchId, branches)
    for (const id of chain) {
      void queryClient.prefetchQuery({
        queryKey: queryKeys.messages(id),
        queryFn: () => listBranchMessages(id),
      })
    }
  }, [activeBranchId, branches, queryClient])
}

export type UseBranchMessageSegmentsOptions = {
  threadId?: string
  branchId: number
  branches: readonly BranchSummary[]
  activeBranchId?: number
  enabled: boolean
}

export type UseBranchMessageSegmentsResult = {
  segments: DisplaySegment[]
  isLoading: boolean
  isError: boolean
  refetch: () => void
  childrenByForkMessage: Map<string, number[]>
}

export function useBranchMessageSegments({
  branchId,
  branches,
  activeBranchId,
  enabled,
}: UseBranchMessageSegmentsOptions): UseBranchMessageSegmentsResult {
  const segmentChain = useMemo(
    () => buildAncestorChain(branchId, branches),
    [branchId, branches],
  )
  const ancestorIds = useMemo(
    () => segmentChain.slice(0, -1),
    [segmentChain],
  )

  const queryEnabled =
    enabled ||
    isInActiveAncestorChain(branchId, activeBranchId, branches)

  const ownMessagesQuery = useQuery({
    queryKey: queryKeys.messages(branchId),
    queryFn: () => listBranchMessages(branchId),
    enabled: queryEnabled,
  })

  const ancestorQueries = useQueries({
    queries: ancestorIds.map((ancestorId) => ({
      queryKey: queryKeys.messages(ancestorId),
      queryFn: () => listBranchMessages(ancestorId),
      enabled: queryEnabled,
    })),
  })

  const messagesByBranchId = useMemo(() => {
    const map = new Map<number, MessageSummary[]>()
    if (ownMessagesQuery.data !== undefined) {
      map.set(branchId, ownMessagesQuery.data)
    }
    ancestorIds.forEach((ancestorId, index) => {
      const data = ancestorQueries[index]?.data
      if (data !== undefined) {
        map.set(ancestorId, data)
      }
    })
    return map
  }, [ancestorIds, ancestorQueries, branchId, ownMessagesQuery.data])

  const segments = useMemo(() => {
    const flatMessages = flattenChainMessages(segmentChain, messagesByBranchId)
    return buildBranchDisplaySegments(branchId, branches, flatMessages)
  }, [branchId, branches, messagesByBranchId, segmentChain])

  const childrenByForkMessage = useMemo(
    () => getChildrenByForkMessage(branches),
    [branches],
  )

  const isLoading =
    ownMessagesQuery.isLoading ||
    ancestorQueries.some((query) => query.isLoading)
  const isError =
    ownMessagesQuery.isError ||
    ancestorQueries.some((query) => query.isError)

  const refetch = () => {
    void ownMessagesQuery.refetch()
    for (const query of ancestorQueries) {
      void query.refetch()
    }
  }

  return {
    segments,
    isLoading,
    isError,
    refetch,
    childrenByForkMessage,
  }
}
