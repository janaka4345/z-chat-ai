import { useMutation } from '@tanstack/react-query'
import { GitMergeIcon, Loader2Icon } from 'lucide-react'
import { useCallback, useEffect, useRef } from 'react'
import { toast } from 'sonner'

import { Button } from '#/components/ui/button.tsx'
import { MergeProgress } from '#/features/canvas/merge-progress.tsx'
import { useMergePoll } from '#/features/canvas/hooks/use-merge-poll.ts'
import { ApiClientError, mergeBranch } from '#/lib/api-client.ts'
import { cn } from '#/lib/utils.ts'

export type MergeBackControlProps = {
  childBranchId: number
  parentBranchId: number
  mergeEventId: number | null
  onMergeEventId: (id: number | null) => void
  isStreaming: boolean
  onNavigateToParent?: () => void
}

export function MergeBackControl({
  childBranchId,
  parentBranchId,
  mergeEventId,
  onMergeEventId,
  isStreaming,
  onNavigateToParent,
}: MergeBackControlProps) {
  const poll = useMergePoll(mergeEventId, parentBranchId)
  const previousStatusRef = useRef<string | undefined>(undefined)
  const isPolling =
    mergeEventId !== null &&
    poll.data?.status !== 'succeeded' &&
    poll.data?.status !== 'dlq'

  const mutation = useMutation({
    mutationFn: (idempotencyKey: string) =>
      mergeBranch(childBranchId, { idempotency_key: idempotencyKey }),
    onSuccess: (result) => {
      onMergeEventId(result.merge_event_id)
    },
    onError: (error: Error) => {
      if (error instanceof ApiClientError) {
        toast.error(error.message || 'Could not start merge')
        return
      }
      toast.error(error.message || 'Could not start merge')
    },
  })

  const startMerge = useCallback(() => {
    mutation.mutate(crypto.randomUUID())
  }, [mutation])

  useEffect(() => {
    const status = poll.data?.status
    if (status === undefined) {
      return
    }
    if (status === 'succeeded' && previousStatusRef.current !== 'succeeded') {
      toast.success('Merge complete', {
        description: 'Insights were added to the parent thread.',
      })
      onMergeEventId(null)
      onNavigateToParent?.()
    }
    previousStatusRef.current = status
  }, [poll.data?.status, onMergeEventId, onNavigateToParent])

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
      {isPolling ? <MergeProgress /> : null}
    </div>
  )
}
