import { useMutation, useQueryClient } from '@tanstack/react-query'
import { GitForkIcon, Loader2Icon } from 'lucide-react'
import { toast } from 'sonner'

import { Button } from '#/components/ui/button.tsx'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '#/components/ui/tooltip.tsx'
import {
  ApiClientError,
  forkBranch,
  type ForkRequestBody,
} from '#/lib/api-client.ts'
import { queryKeys } from '#/lib/query-keys.ts'
import { cn } from '#/lib/utils.ts'

import type { useActiveBranch } from '#/features/canvas/hooks/use-active-branch.ts'

type ForkButtonProps = {
  branchId: number
  threadId: string
  sourceMessageId: string
  isStreaming: boolean
  setActiveBranchId: ReturnType<typeof useActiveBranch>['setActiveBranchId']
  onSuccess?: (childBranchId: number) => void
}

export function ForkButton({
  branchId,
  threadId,
  sourceMessageId,
  isStreaming,
  setActiveBranchId,
  onSuccess,
}: ForkButtonProps) {
  const queryClient = useQueryClient()

  const mutation = useMutation({
    mutationFn: (body: ForkRequestBody) => forkBranch(branchId, body),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.branches(threadId),
      })
      await queryClient.invalidateQueries({
        queryKey: queryKeys.messages(branchId),
      })
      setActiveBranchId(result.branch.id)
      onSuccess?.(result.branch.id)
    },
    onError: (error: Error) => {
      if (!(error instanceof ApiClientError) || error.status !== 409) {
        toast.error(error.message || 'Could not fork branch')
        return
      }
      const body = error.body
      if (
        typeof body === 'object' &&
        body !== null &&
        'code' in body &&
        (body as { code: unknown }).code === 'STREAM_LOCK_ACTIVE'
      ) {
        const envelope = body as {
          message?: unknown
          details?: { hint?: unknown }
        }
        const message =
          typeof envelope.message === 'string'
            ? envelope.message
            : 'Cannot modify branch while stream is active'
        const hint =
          typeof envelope.details?.hint === 'string'
            ? envelope.details.hint
            : 'Wait for the assistant to finish, then try again.'
        toast.error(`${message} ${hint}`)
        return
      }
      toast.error(error.message)
    },
  })

  const disabled = isStreaming || mutation.isPending
  const tooltipText =
    disabled && isStreaming
      ? 'Finish the current response before forking'
      : 'Fork this reply into a new branch'

  const forkButton = (
    <Button
      type="button"
      size="icon-sm"
      variant="ghost"
      aria-label="Fork this reply into a new branch"
      disabled={disabled}
      className={cn(
        'opacity-0 transition-opacity group-hover/message:opacity-100 group-focus-within/message:opacity-100',
        mutation.isPending && 'opacity-100',
      )}
      onClick={() => {
        mutation.mutate({
          source_message_id: sourceMessageId,
          client_request_id: crypto.randomUUID(),
        })
      }}
    >
      {mutation.isPending ? (
        <Loader2Icon className="size-4 animate-spin" aria-hidden />
      ) : (
        <GitForkIcon className="size-4" aria-hidden />
      )}
      <span className="sr-only">Fork this reply into a new branch</span>
    </Button>
  )

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger render={forkButton} />
        <TooltipContent>
          <p>{tooltipText}</p>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}
