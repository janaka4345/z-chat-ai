import { useMutation } from '@tanstack/react-query'
import { useCallback } from 'react'
import { toast } from 'sonner'

import { ApiClientError, mergeBranch } from '#/lib/api-client.ts'

export function useMergeBackMutation(
  childBranchId: number | undefined,
  onMergeEventId: (id: number | null) => void,
) {
  const mutation = useMutation({
    mutationFn: (idempotencyKey: string) => {
      if (childBranchId === undefined) {
        throw new Error('No active branch for merge')
      }
      return mergeBranch(childBranchId, { idempotency_key: idempotencyKey })
    },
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

  return { mutation, startMerge }
}
