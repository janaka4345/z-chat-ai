import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { GitMergeIcon, Loader2Icon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import { Button } from '#/components/ui/button.tsx'
import { MERGE_POLL_INTERVAL_MS } from '#/features/canvas/constants.ts'
import {
  getMergeEvent,
  mergeBranch,
  type MergeEventItem,
} from '#/lib/api-client.ts'
import { queryKeys } from '#/lib/query-keys.ts'
import { cn } from '#/lib/utils.ts'

function mergePollRefetchInterval(status: string | undefined): number | false {
  if (status === 'succeeded' || status === 'dlq') {
    return false
  }
  return MERGE_POLL_INTERVAL_MS
}

function secondsUntilRetry(nextRetryAt: string): number {
  const target = new Date(nextRetryAt).getTime()
  return Math.max(0, Math.ceil((target - Date.now()) / 1000))
}

function MergeProgress() {
  return (
    <p
      className="flex items-center gap-2 text-[15px] leading-[1.5] text-[#5C6B7A]"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <Loader2Icon
        className="size-4 shrink-0 animate-spin text-[#CA8A04]"
        aria-hidden
      />
      Merging insights…
    </p>
  )
}

function MergeFailureInline({ event }: { event: MergeEventItem }) {
  const [secondsLeft, setSecondsLeft] = useState<number | null>(() =>
    event.next_retry_at !== null
      ? secondsUntilRetry(event.next_retry_at)
      : null,
  )

  useEffect(() => {
    if (event.next_retry_at === null) {
      setSecondsLeft(null)
      return
    }
    const tick = () => setSecondsLeft(secondsUntilRetry(event.next_retry_at!))
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [event.next_retry_at])

  const errorMessage =
    event.last_error !== null && event.last_error.length > 0
      ? event.last_error
      : 'The merge worker could not finish this attempt.'

  return (
    <div
      role="alert"
      className="flex flex-col gap-2 rounded-md border border-[#DC2626]/30 bg-[#FEF2F2] px-3 py-3"
    >
      <p className="text-[18px] font-semibold leading-[1.25] text-[#0F1419]">
        Merge didn&apos;t complete
      </p>
      <p className="text-[15px] leading-[1.5] text-[#5C6B7A]">{errorMessage}</p>
      {secondsLeft !== null && secondsLeft > 0 ? (
        <p
          className="text-[15px] leading-[1.5] text-[#5C6B7A]"
          aria-live="polite"
        >
          Retrying in {secondsLeft}s…
        </p>
      ) : null}
    </div>
  )
}

export function MergeDlqBanner({
  onDismiss,
  onTryAgain,
}: {
  onDismiss: () => void
  onTryAgain?: () => void
}) {
  return (
    <div
      role="status"
      className="flex flex-col gap-2 rounded-md border border-[#CA8A04]/40 border-l-4 border-l-[#CA8A04] bg-[#FFFBEB] px-3 py-3"
    >
      <p className="text-[18px] font-semibold leading-[1.25] text-[#0F1419]">
        Merge could not be completed
      </p>
      <p className="text-[15px] leading-[1.5] text-[#5C6B7A]">
        Automatic retries have stopped. Use Try again to enqueue a new merge,
        or keep working on other branches.
      </p>
      <div className="flex flex-wrap gap-2">
        {onTryAgain !== undefined ? (
          <Button
            type="button"
            variant="outline"
            className="min-h-11"
            onClick={onTryAgain}
          >
            Try again
          </Button>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          className="min-h-11"
          onClick={onDismiss}
        >
          Dismiss
        </Button>
      </div>
    </div>
  )
}

export type MergeBackSectionProps = {
  branchId: number
  parentBranchId: number
  threadId?: string
  isStreaming: boolean
  onMerged: () => void
}

/**
 * Self-contained merge-back lifecycle module: owns mutation, polling,
 * query invalidation, toasts, and progress/retry/DLQ rendering.
 */
export function MergeBackSection({
  branchId,
  parentBranchId,
  threadId,
  isStreaming,
  onMerged,
}: MergeBackSectionProps) {
  const queryClient = useQueryClient()
  const [mergeEventId, setMergeEventId] = useState<number | null>(null)
  const [dlqDismissed, setDlqDismissed] = useState(false)
  const handledSuccessRef = useRef(false)

  useEffect(() => {
    setMergeEventId(null)
    setDlqDismissed(false)
    handledSuccessRef.current = false
  }, [branchId])

  const mutation = useMutation({
    mutationFn: (idempotencyKey: string) =>
      mergeBranch(branchId, { idempotency_key: idempotencyKey }),
    onSuccess: (result) => {
      handledSuccessRef.current = false
      setMergeEventId(result.merge_event_id)
      setDlqDismissed(false)
    },
    onError: (error: Error) => {
      toast.error(error.message || 'Could not start merge')
    },
  })

  const mergePoll = useQuery({
    queryKey: queryKeys.mergeEvent(mergeEventId ?? 'idle'),
    queryFn: () => getMergeEvent(mergeEventId!),
    enabled: mergeEventId !== null,
    refetchInterval: (q) => mergePollRefetchInterval(q.state.data?.status),
  })

  const pollData = mergePoll.data
  const pollStatus = pollData?.status

  useEffect(() => {
    if (pollStatus !== 'succeeded' || handledSuccessRef.current) {
      return
    }
    handledSuccessRef.current = true
    void queryClient.invalidateQueries({
      queryKey: queryKeys.messages(parentBranchId),
    })
    void queryClient.invalidateQueries({
      queryKey: queryKeys.messages(branchId),
    })
    if (threadId !== undefined) {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.branches(threadId),
      })
    }
    toast.success('Merge complete', {
      description: 'Insights were added to the parent thread.',
    })
    setMergeEventId(null)
    onMerged()
  }, [branchId, onMerged, parentBranchId, pollStatus, queryClient, threadId])

  const startMerge = useCallback(() => {
    mutation.mutate(crypto.randomUUID())
  }, [mutation])

  const isPolling =
    mergeEventId !== null && pollStatus !== 'succeeded' && pollStatus !== 'dlq'
  const showProgress =
    isPolling && !(pollData?.last_error && pollData?.next_retry_at)
  const showDlqBanner =
    pollStatus === 'dlq' && !dlqDismissed && mergeEventId !== null
  const showRetryableFailure =
    pollStatus === 'pending' &&
    pollData?.last_error !== null &&
    pollData?.next_retry_at !== null
  const mergeDisabled = isStreaming || mutation.isPending || isPolling

  return (
    <div className="flex flex-col gap-2">
      <Button
        type="button"
        variant="default"
        className={cn('min-h-11 w-fit')}
        disabled={mergeDisabled}
        aria-busy={mergeDisabled}
        aria-label="Merge back"
        onClick={startMerge}
      >
        {mutation.isPending ? (
          <Loader2Icon className="size-4 animate-spin" aria-hidden />
        ) : (
          <GitMergeIcon className="size-4" aria-hidden />
        )}
        Merge back
      </Button>
      {showProgress ? <MergeProgress /> : null}
      {showDlqBanner ? (
        <MergeDlqBanner
          onDismiss={() => {
            setDlqDismissed(true)
            setMergeEventId(null)
          }}
          onTryAgain={startMerge}
        />
      ) : null}
      {showRetryableFailure && pollData !== undefined ? (
        <MergeFailureInline event={pollData} />
      ) : null}
    </div>
  )
}
