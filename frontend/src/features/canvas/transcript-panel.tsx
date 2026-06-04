import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'

import { BranchBreadcrumbs } from '#/features/canvas/branch-breadcrumbs.tsx'
import { ForkButton } from '#/features/canvas/fork-button.tsx'
import type { useActiveBranch } from '#/features/canvas/hooks/use-active-branch.ts'
import { useMergeBackMutation } from '#/features/canvas/hooks/use-merge-back.ts'
import { useMergePoll } from '#/features/canvas/hooks/use-merge-poll.ts'
import { MergeBackControl } from '#/features/canvas/merge-back-control.tsx'
import { MergeBlockMessage } from '#/features/canvas/merge-block.tsx'
import { MergeDlqBanner } from '#/features/canvas/merge-dlq-banner.tsx'
import { MergeFailureInline } from '#/features/canvas/merge-failure-inline.tsx'
import {
  Message,
  MessageContent,
  MessageResponse,
} from '#/components/ai-elements/message.tsx'
import { listThreadBranches, type BranchSummary, type MessageSummary } from '#/lib/api-client.ts'
import { queryKeys } from '#/lib/query-keys.ts'

const FORKABLE_ROLES = new Set(['assistant', 'system'])

export type TranscriptPanelProps = {
  threadId: string | undefined
  branchId: number | undefined
  parentBranchId: number | null
  messages: readonly MessageSummary[]
  streamingText: string
  isStreaming: boolean
  isLoading: boolean
  streamWarning: string | null
  streamError: string | null
  onSelectBranch: (branchId: number) => void
  setActiveBranchId: ReturnType<typeof useActiveBranch>['setActiveBranchId']
}

export function TranscriptPanel({
  threadId,
  branchId,
  parentBranchId,
  messages,
  streamingText,
  isStreaming,
  isLoading,
  streamWarning,
  streamError,
  onSelectBranch,
  setActiveBranchId,
}: TranscriptPanelProps) {
  const [mergeEventId, setMergeEventId] = useState<number | null>(null)
  const [dlqDismissed, setDlqDismissed] = useState(false)

  const mergePoll = useMergePoll(mergeEventId, parentBranchId)
  const mergeMutation = useMergeBackMutation(branchId, (id) => {
    setMergeEventId(id)
    if (id !== null) {
      setDlqDismissed(false)
    }
  })

  useEffect(() => {
    setMergeEventId(null)
    setDlqDismissed(false)
  }, [branchId])

  const branchesQuery = useQuery({
    queryKey: queryKeys.branches(threadId ?? ''),
    queryFn: () => listThreadBranches(threadId!),
    enabled: threadId !== undefined,
  })

  const branches = branchesQuery.data ?? []
  const showEmpty = !isLoading && messages.length === 0 && !isStreaming
  const showMergeBack = branchId !== undefined && parentBranchId !== null
  const pollData = mergePoll.data
  const showDlqBanner =
    pollData?.status === 'dlq' && !dlqDismissed && mergeEventId !== null
  const showRetryableFailure =
    pollData?.status === 'pending' &&
    pollData.last_error !== null &&
    pollData.next_retry_at !== null
  const showTerminalTryAgain = pollData?.status === 'dlq' && !dlqDismissed

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <TranscriptHeader
        branches={branches}
        activeBranchId={branchId}
        showMergeBack={showMergeBack}
        parentBranchId={parentBranchId}
        mergeEventId={mergeEventId}
        onMergeEventId={(id) => {
          setMergeEventId(id)
          if (id !== null) {
            setDlqDismissed(false)
          }
        }}
        isStreaming={isStreaming}
        mergePoll={mergePoll}
        mergeMutation={mergeMutation.mutation}
        onStartMerge={mergeMutation.startMerge}
        onSelectBranch={onSelectBranch}
        setActiveBranchId={setActiveBranchId}
      />

      {showDlqBanner ? (
        <MergeDlqBanner
          onDismiss={() => {
            setDlqDismissed(true)
            setMergeEventId(null)
          }}
          onTryAgain={
            showTerminalTryAgain ? mergeMutation.startMerge : undefined
          }
        />
      ) : null}

      {showRetryableFailure && pollData !== undefined ? (
        <MergeFailureInline event={pollData} showTryAgain={false} />
      ) : null}

      {streamError !== null ? (
        <p
          className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[13px] leading-[1.4] text-[#B91C1C]"
          role="alert"
        >
          {streamError}
        </p>
      ) : null}

      {streamWarning !== null ? (
        <p
          className="rounded-md border border-[#E2E5EA] bg-[#F4F5F7] px-3 py-2 text-[13px] leading-[1.4] text-[#5C6B7A]"
          role="status"
        >
          {streamWarning}
        </p>
      ) : null}

      <div
        className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto pr-1"
        aria-live="polite"
        aria-relevant="additions text"
      >
        {isLoading ? (
          <p className="text-[15px] text-[#5C6B7A]">Loading messages…</p>
        ) : null}

        {showEmpty ? (
          <div className="flex flex-col gap-2 py-4">
            <p className="text-[18px] font-semibold leading-[1.25] text-[#0F1419]">
              No messages yet
            </p>
            <p className="text-[15px] leading-[1.5] text-[#5C6B7A]">
              Send a message below to start this branch.
            </p>
          </div>
        ) : null}

        {messages.map((message) => (
          <TranscriptMessageRow
            key={message.id}
            message={message}
            branchId={branchId}
            threadId={threadId}
            isStreaming={isStreaming}
            setActiveBranchId={setActiveBranchId}
          />
        ))}

        {isStreaming && streamingText.length > 0 ? (
          <TranscriptMessageRow
            message={{
              id: '__streaming__',
              branch_id: branchId ?? 0,
              role: 'assistant',
              content: streamingText,
              kind: 'chat',
              metadata_json: null,
              created_at: new Date().toISOString(),
            }}
            branchId={branchId}
            threadId={threadId}
            isStreaming={isStreaming}
            isInFlight
            setActiveBranchId={setActiveBranchId}
          />
        ) : null}

        {isStreaming && streamingText.length === 0 ? (
          <p className="text-[15px] text-[#5C6B7A]" aria-busy="true">
            Assistant is responding…
          </p>
        ) : null}
      </div>
    </div>
  )
}

function TranscriptHeader({
  branches,
  activeBranchId,
  showMergeBack,
  parentBranchId,
  mergeEventId,
  onMergeEventId,
  isStreaming,
  mergePoll,
  mergeMutation,
  onStartMerge,
  onSelectBranch,
  setActiveBranchId,
}: {
  branches: readonly BranchSummary[]
  activeBranchId: number | undefined
  showMergeBack: boolean
  parentBranchId: number | null
  mergeEventId: number | null
  onMergeEventId: (id: number | null) => void
  isStreaming: boolean
  mergePoll: ReturnType<typeof useMergePoll>
  mergeMutation: ReturnType<typeof useMergeBackMutation>['mutation']
  onStartMerge: () => void
  onSelectBranch: (branchId: number) => void
  setActiveBranchId: ReturnType<typeof useActiveBranch>['setActiveBranchId']
}) {
  return (
    <header className="flex flex-col gap-2 border-b border-[#E2E5EA] pb-3">
      <h3 className="text-[18px] font-semibold leading-[1.25] text-[#0F1419]">
        Branch transcript
      </h3>
      {branches.length > 0 ? (
        <BranchBreadcrumbs
          branches={branches}
          activeBranchId={activeBranchId}
          onSelectBranch={onSelectBranch}
        />
      ) : null}
      {showMergeBack && parentBranchId !== null ? (
        <MergeBackControl
          mergeEventId={mergeEventId}
          onMergeEventId={onMergeEventId}
          isStreaming={isStreaming}
          mergePoll={mergePoll}
          mutation={mergeMutation}
          onStartMerge={onStartMerge}
          onNavigateToParent={() => setActiveBranchId(parentBranchId)}
        />
      ) : null}
    </header>
  )
}

type TranscriptMessageRowProps = {
  message: MessageSummary
  branchId: number | undefined
  threadId: string | undefined
  isStreaming: boolean
  isInFlight?: boolean
  setActiveBranchId: ReturnType<typeof useActiveBranch>['setActiveBranchId']
}

function TranscriptMessageRow({
  message,
  branchId,
  threadId,
  isStreaming,
  isInFlight = false,
  setActiveBranchId,
}: TranscriptMessageRowProps) {
  if (message.kind === 'merge_block') {
    return <MergeBlockMessage message={message} />
  }

  const role = message.role === 'user' ? 'user' : 'assistant'
  const showFork =
    branchId !== undefined &&
    threadId !== undefined &&
    FORKABLE_ROLES.has(message.role) &&
    !isInFlight

  return (
    <Message from={role} className="group/message relative max-w-full">
      <div className="flex items-start gap-2">
        <MessageContent className="min-w-0 flex-1">
          {role === 'user' ? (
            <p className="whitespace-pre-wrap text-[15px] leading-[1.5]">
              {message.content ?? ''}
            </p>
          ) : (
            <MessageResponse isAnimating={isInFlight}>
              {message.content ?? ''}
            </MessageResponse>
          )}
        </MessageContent>
        {showFork ? (
          <ForkButton
            branchId={branchId}
            threadId={threadId}
            sourceMessageId={message.id}
            isStreaming={isStreaming}
            setActiveBranchId={setActiveBranchId}
          />
        ) : null}
      </div>
    </Message>
  )
}
