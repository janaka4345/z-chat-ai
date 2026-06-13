import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { Button } from '#/components/ui/button.tsx'
import {
  ApiClientError,
  createThread,
  listThreadBranches,
  listThreads,
} from '#/lib/api-client.ts'
import { queryKeys } from '#/lib/query-keys.ts'
import { cn } from '#/lib/utils.ts'

import type { useActiveBranch } from '#/features/canvas/hooks/use-active-branch.ts'
import { navigateToBranch } from '#/features/canvas/lib/branch-navigation.ts'

type HistoryRailProps = ReturnType<typeof useActiveBranch>

export function HistoryRail({
  threadId,
  activeBranchId,
  setThreadId,
  setActiveBranchId,
  setActiveBranch,
}: HistoryRailProps) {
  const queryClient = useQueryClient()
  const threadsQuery = useQuery({
    queryKey: queryKeys.threads,
    queryFn: listThreads,
    retry: (_failureCount, error) => {
      if (error instanceof ApiClientError && (error.status === 403 || error.status === 404)) {
        return false
      }
      return false
    },
  })

  const branchesQuery = useQuery({
    queryKey: queryKeys.branches(threadId ?? ''),
    queryFn: () => listThreadBranches(threadId!),
    enabled: threadId !== undefined,
  })

  const createThreadMutation = useMutation({
    mutationFn: createThread,
    onSuccess: async (data) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.threads })
      setActiveBranch(data.thread.id, data.root_branch.id)
    },
  })

  useEffect(() => {
    if (threadId !== undefined || threadsQuery.data === undefined) {
      return
    }
    const latest = threadsQuery.data[0]
    if (latest !== undefined) {
      setThreadId(latest.id)
    }
  }, [threadId, threadsQuery.data, setThreadId])

  useEffect(() => {
    if (
      activeBranchId === undefined ||
      branchesQuery.data === undefined ||
      branchesQuery.data.length === 0
    ) {
      return
    }
    const branchExists = branchesQuery.data.some((b) => b.id === activeBranchId)
    if (!branchExists) {
      setActiveBranchId(branchesQuery.data[0]?.id)
    }
  }, [activeBranchId, branchesQuery.data, setActiveBranchId])

  useEffect(() => {
    if (
      threadId === undefined ||
      activeBranchId !== undefined ||
      branchesQuery.data === undefined ||
      branchesQuery.data.length === 0
    ) {
      return
    }
    setActiveBranchId(branchesQuery.data[0]?.id)
  }, [threadId, activeBranchId, branchesQuery.data, setActiveBranchId])

  useEffect(() => {
    if (!(threadsQuery.error instanceof ApiClientError)) {
      return
    }
    if (threadsQuery.error.status === 403) {
      setThreadId(undefined)
      setActiveBranchId(undefined)
    }
  }, [threadsQuery.error, setThreadId, setActiveBranchId])

  if (threadsQuery.isPending) {
    return <HistorySkeleton />
  }

  if (threadsQuery.isError) {
    if (
      threadsQuery.error instanceof ApiClientError &&
      threadsQuery.error.status === 404
    ) {
      return null
    }

    const isForbidden =
      threadsQuery.error instanceof ApiClientError &&
      threadsQuery.error.status === 403

    return (
      <div className="flex flex-col gap-3">
        <p className="text-[15px] font-semibold text-[#0F1419]">
          {isForbidden ? 'Access denied' : "Couldn't load threads"}
        </p>
        {!isForbidden && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void threadsQuery.refetch()}
          >
            Try again
          </Button>
        )}
      </div>
    )
  }

  const threads = threadsQuery.data

  if (threads.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5C6B7A]">
          History
        </p>
        <p className="font-serif text-[24px] font-semibold leading-[1.2] text-[#0F1419]">
          No threads yet
        </p>
        <p className="text-[15px] leading-[1.5] text-[#5C6B7A]">
          Create a thread to map your first branch on the canvas.
        </p>
        <Button
          type="button"
          className="min-h-11 bg-[#0D9488] text-white hover:bg-[#0F766E]"
          disabled={createThreadMutation.isPending}
          onClick={() => createThreadMutation.mutate()}
        >
          New thread
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs font-semibold uppercase tracking-[0.06em] text-[#5C6B7A]">
        History
      </p>
      <ul className="flex flex-col gap-1" role="list">
        {threads.map((thread) => {
          const isActiveThread = thread.id === threadId
          return (
            <li key={thread.id}>
              <button
                type="button"
                className={cn(
                  'w-full rounded-lg px-2 py-2 text-left text-[15px] transition-colors',
                  isActiveThread
                    ? 'font-semibold text-[#0F1419]'
                    : 'font-normal text-[#5C6B7A] hover:bg-[#F4F5F7]',
                )}
                onClick={() => {
                  setThreadId(thread.id)
                  setActiveBranchId(undefined)
                }}
              >
                <span className="font-mono text-[15px] tabular-nums">
                  {thread.id.slice(0, 8)}
                </span>
              </button>
              {isActiveThread && (
                <BranchList
                  branchesQuery={branchesQuery}
                  activeBranchId={activeBranchId}
                  onSelectBranch={(branchId) =>
                    navigateToBranch(setActiveBranchId, branchId)
                  }
                />
              )}
            </li>
          )
        })}
      </ul>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="min-h-11"
        disabled={createThreadMutation.isPending}
        onClick={() => createThreadMutation.mutate()}
      >
        New thread
      </Button>
    </div>
  )
}

function BranchList({
  branchesQuery,
  activeBranchId,
  onSelectBranch,
}: {
  branchesQuery: ReturnType<typeof useQuery<Awaited<ReturnType<typeof listThreadBranches>>>>
  activeBranchId: number | undefined
  onSelectBranch: (id: number) => void
}) {
  if (branchesQuery.isPending) {
    return (
      <ul className="mt-1 flex flex-col gap-1 pl-2" aria-label="Branches loading">
        {[0, 1].map((key) => (
          <li
            key={key}
            className="h-8 animate-pulse rounded-md bg-[#E2E5EA]"
            aria-hidden
          />
        ))}
      </ul>
    )
  }

  if (branchesQuery.isError) {
    return (
      <div className="mt-1 flex flex-col gap-2 pl-2">
        <p className="text-[15px] font-semibold text-[#0F1419]">
          Couldn&apos;t load branches
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void branchesQuery.refetch()}
        >
          Try again
        </Button>
      </div>
    )
  }

  if (branchesQuery.data === undefined) {
    return null
  }

  return (
    <ul className="mt-1 flex flex-col gap-1 pl-2" role="list">
      {branchesQuery.data.map((branch) => {
        const isActive = branch.id === activeBranchId
        return (
          <li key={branch.id}>
            <button
              type="button"
              className={cn(
                'w-full rounded-lg border px-2 py-2 text-left font-mono text-[15px] tabular-nums transition-colors',
                isActive
                  ? 'border-[#0D9488] bg-[#0D9488]/[0.08] font-semibold text-[#0F1419]'
                  : 'border-transparent text-[#5C6B7A] hover:border-[#E2E5EA] hover:bg-[#F4F5F7]',
              )}
              onClick={() => onSelectBranch(branch.id)}
            >
              {branch.path}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function HistorySkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading history">
      {[0, 1, 2].map((key) => (
        <div
          key={key}
          className="h-10 animate-pulse rounded-lg bg-[#E2E5EA]"
          aria-hidden
        />
      ))}
    </div>
  )
}
