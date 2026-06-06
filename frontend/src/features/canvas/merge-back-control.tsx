import type { UseMutationResult, UseQueryResult } from '@tanstack/react-query'
import { GitMergeIcon, Loader2Icon } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { toast } from 'sonner'

import { Button } from '#/components/ui/button.tsx'
import { MergeProgress } from '#/features/canvas/merge-progress.tsx'
import type { MergeEventItem } from '#/lib/api-client.ts'
import { cn } from '#/lib/utils.ts'

export type MergeBackControlProps = {
  mergeEventId: number | null
  onMergeEventId: (id: number | null) => void
  isStreaming: boolean
  mergePoll: UseQueryResult<MergeEventItem, Error>
  mutation: UseMutationResult<
    import('#/lib/api-client.ts').MergeResponse,
    Error,
    string
  >
  onStartMerge: () => void
  onNavigateToParent?: () => void
}

export function MergeBackControl({
  mergeEventId,
  onMergeEventId,
  isStreaming,
  mergePoll,
  mutation,
  onStartMerge,
  onNavigateToParent,
}: MergeBackControlProps) {
  const previousStatusRef = useRef<string | undefined>(undefined)
  const pollStatus = mergePoll.data?.status
  const isPolling =
    mergeEventId !== null && pollStatus !== 'succeeded' && pollStatus !== 'dlq'
  const showProgress =
    isPolling && !(mergePoll.data?.last_error && mergePoll.data?.next_retry_at)

  useEffect(() => {
    if (pollStatus === undefined) {
      return
    }
    if (pollStatus === 'succeeded' && previousStatusRef.current !== 'succeeded') {
      toast.success('Merge complete', {
        description: 'Insights were added to the parent thread.',
      })
      onMergeEventId(null)
      onNavigateToParent?.()
    }
    previousStatusRef.current = pollStatus
  }, [pollStatus, onMergeEventId, onNavigateToParent])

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
        onClick={onStartMerge}
      >
        {mutation.isPending ? (
          <Loader2Icon className="size-4 animate-spin" aria-hidden />
        ) : (
          <GitMergeIcon className="size-4" aria-hidden />
        )}
        Merge back
      </Button>
      {showProgress ? <MergeProgress /> : null}
    </div>
  )
}
