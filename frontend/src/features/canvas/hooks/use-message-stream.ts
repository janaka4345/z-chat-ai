import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'

import {
  ApiClientError,
  listBranchMessages,
  streamBranchMessage,
  type MessageSummary,
} from '#/lib/api-client.ts'
import { queryKeys } from '#/lib/query-keys.ts'

function formatStreamPayload(
  payload: Record<string, unknown> | null | undefined,
  fallback: string,
): string | null {
  if (payload === null || payload === undefined) {
    return null
  }
  if (typeof payload.message === 'string') {
    return payload.message
  }
  if (typeof payload.summary === 'string') {
    return payload.summary
  }
  return fallback
}

function formatStreamWarning(warning: Record<string, unknown> | null | undefined): string | null {
  return formatStreamPayload(warning, 'Context was summarized for this reply.')
}

function formatStreamError(error: Record<string, unknown> | null | undefined): string | null {
  return formatStreamPayload(error, 'The assistant reply could not be completed.')
}

export function useMessageStream(
  branchId: number | undefined,
  threadId: string | undefined,
) {
  const queryClient = useQueryClient()
  const [streamingText, setStreamingText] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [streamWarning, setStreamWarning] = useState<string | null>(null)
  const [streamError, setStreamError] = useState<string | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    abortControllerRef.current?.abort()
    abortControllerRef.current = null
    setIsStreaming(false)
    setStreamingText('')
    setStreamWarning(null)
    setStreamError(null)
    if (threadId !== undefined) {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.branches(threadId),
      })
    }
  }, [branchId, threadId, queryClient])

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [])

  const messagesQuery = useQuery({
    queryKey: queryKeys.messages(branchId ?? 0),
    queryFn: () => listBranchMessages(branchId!),
    enabled: branchId !== undefined,
  })

  const send = useCallback(
    async (content: string) => {
      if (branchId === undefined) {
        return
      }
      const trimmed = content.trim()
      if (trimmed.length === 0) {
        return
      }

      abortControllerRef.current?.abort()
      const abortController = new AbortController()
      abortControllerRef.current = abortController

      setIsStreaming(true)
      setStreamingText('')
      setStreamWarning(null)
      setStreamError(null)

      if (threadId !== undefined) {
        void queryClient.invalidateQueries({
          queryKey: queryKeys.branches(threadId),
        })
      }

      try {
        for await (const event of streamBranchMessage(branchId, trimmed, {
          signal: abortController.signal,
        })) {
          if (event.type === 'token') {
            setStreamingText((prev) => prev + event.delta)
          } else if (event.type === 'done') {
            const errorText = formatStreamError(event.error)
            if (errorText !== null) {
              setStreamError(errorText)
            }
            const warningText = formatStreamWarning(event.warning)
            if (warningText !== null) {
              setStreamWarning(warningText)
            }
            await queryClient.invalidateQueries({
              queryKey: queryKeys.messages(branchId),
            })
            if (threadId !== undefined) {
              await queryClient.invalidateQueries({
                queryKey: queryKeys.branches(threadId),
              })
            }
          }
        }
      } catch (error) {
        if (abortController.signal.aborted) {
          return
        }
        const message =
          error instanceof ApiClientError
            ? error.message
            : 'Could not send message'
        setStreamError(message)
        toast.error(message)
        if (threadId !== undefined) {
          void queryClient.invalidateQueries({
            queryKey: queryKeys.branches(threadId),
          })
        }
      } finally {
        if (abortControllerRef.current === abortController) {
          abortControllerRef.current = null
        }
        if (!abortController.signal.aborted) {
          setIsStreaming(false)
          setStreamingText('')
          if (threadId !== undefined) {
            void queryClient.invalidateQueries({
              queryKey: queryKeys.branches(threadId),
            })
          }
        }
      }
    },
    [branchId, threadId, queryClient],
  )

  const messages: MessageSummary[] = messagesQuery.data ?? []

  return {
    messages,
    isLoading: messagesQuery.isLoading,
    isError: messagesQuery.isError,
    refetchMessages: messagesQuery.refetch,
    isStreaming,
    streamingText,
    streamWarning,
    streamError,
    send,
  }
}
