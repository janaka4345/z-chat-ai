import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useState } from 'react'

import {
  listBranchMessages,
  streamBranchMessage,
  type MessageSummary,
} from '#/lib/api-client.ts'
import { queryKeys } from '#/lib/query-keys.ts'

function formatStreamWarning(warning: Record<string, unknown> | null | undefined): string | null {
  if (warning === null || warning === undefined) {
    return null
  }
  if (typeof warning.message === 'string') {
    return warning.message
  }
  if (typeof warning.summary === 'string') {
    return warning.summary
  }
  return 'Context was summarized for this reply.'
}

export function useMessageStream(
  branchId: number | undefined,
  threadId: string | undefined,
) {
  const queryClient = useQueryClient()
  const [streamingText, setStreamingText] = useState('')
  const [isStreaming, setIsStreaming] = useState(false)
  const [streamWarning, setStreamWarning] = useState<string | null>(null)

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

      setIsStreaming(true)
      setStreamingText('')
      setStreamWarning(null)

      try {
        for await (const event of streamBranchMessage(branchId, trimmed)) {
          if (event.type === 'token') {
            setStreamingText((prev) => prev + event.delta)
          } else if (event.type === 'done') {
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
      } finally {
        setIsStreaming(false)
        setStreamingText('')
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
    send,
  }
}
