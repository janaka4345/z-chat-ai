import {
  Handle,
  Position,
  useUpdateNodeInternals,
  type NodeProps,
} from "@xyflow/react";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronRightIcon, GitForkIcon } from "lucide-react";
import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type MouseEvent,
} from "react";

import { MessageResponse } from "#/components/ai-elements/message.tsx";
import { Composer } from "#/features/canvas/composer.tsx";
import { ForkButton } from "#/features/canvas/fork-button.tsx";
import { useMergeBackMutation } from "#/features/canvas/hooks/use-merge-back.ts";
import { useMergePoll } from "#/features/canvas/hooks/use-merge-poll.ts";
import { MergeBackControl } from "#/features/canvas/merge-back-control.tsx";
import { MergeDlqBanner } from "#/features/canvas/merge-dlq-banner.tsx";
import { MergeFailureInline } from "#/features/canvas/merge-failure-inline.tsx";
import {
  forkHandleId,
  FORK_DIVIDER_LABEL,
  getBranchTitle,
  type DisplaySegment,
} from "#/features/canvas/chat/lib/branch-display.ts";
import {
  computeForkHandlePosition,
  forkHandlePositionStyle,
  type ForkHandlePosition,
} from "#/features/canvas/chat/lib/fork-handle-clamp.ts";
import type { ChatBranchNodeData } from "#/features/canvas/chat/lib/chat-graph-layout.ts";
import type { useActiveBranch } from "#/features/canvas/hooks/use-active-branch.ts";
import { useMessageStream } from "#/features/canvas/hooks/use-message-stream.ts";
import { MergeBlockMessage } from "#/features/canvas/merge-block.tsx";
import { StreamLockStrip } from "#/features/canvas/stream-lock-strip.tsx";
import type { BranchSummary, MessageSummary } from "#/lib/api-client.ts";
import { queryKeys } from "#/lib/query-keys.ts";
import { cn } from "#/lib/utils.ts";

const SMART_SCROLL_THRESHOLD_PX = 100;

export type ChatBranchNodeExtraProps = {
  isActive?: boolean;
  nodeWidth?: number;
  threadId?: string;
  segments?: readonly DisplaySegment[];
  isLoadingMessages?: boolean;
  isMessagesError?: boolean;
  onRetryMessages?: () => void;
  childrenByForkMessage?: ReadonlyMap<string, readonly number[]>;
  branches?: readonly BranchSummary[];
  setActiveBranchId?: ReturnType<typeof useActiveBranch>["setActiveBranchId"];
  onNavigateToChild?: (childBranchId: number) => void;
  onForkSuccess?: (childBranchId: number) => void;
  onToggleExpand?: (branchId: number) => void;
};

function ForkChildPicker({
  childBranchIds,
  branches,
  onSelect,
  onClose,
}: {
  childBranchIds: readonly number[];
  branches: readonly BranchSummary[];
  onSelect: (branchId: number) => void;
  onClose: () => void;
}) {
  return (
    <div
      className="nodrag nopan absolute right-0 top-full z-20 mt-1 min-w-[160px] rounded-[8px] border border-[#E2E5EA] bg-white py-1 shadow-md"
      onClick={(event) => event.stopPropagation()}
    >
      <p className="px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wide text-[#5C6B7A]">
        Open branch
      </p>
      {childBranchIds.map((branchId) => (
        <button
          key={branchId}
          type="button"
          className="flex w-full items-center gap-2 px-3 py-2 text-left text-[14px] text-[#0F1419] hover:bg-[#F4F5F7]"
          onClick={() => {
            onSelect(branchId);
            onClose();
          }}
        >
          <GitForkIcon
            className="size-3.5 shrink-0 text-[#0D9488]"
            aria-hidden
          />
          {getBranchTitle(branchId, branches)}
        </button>
      ))}
    </div>
  );
}

function ChatMessageBubble({
  message,
  isForkSource,
  childBranchIds,
  branches,
  onNavigateToChild,
  readOnly = false,
  isActive = false,
  threadId,
  branchId,
  isStreaming = false,
  setActiveBranchId,
  onForkSuccess,
  registerForkBubbleRef,
}: {
  message: MessageSummary;
  isForkSource: boolean;
  childBranchIds: readonly number[];
  branches: readonly BranchSummary[];
  onNavigateToChild?: (childBranchId: number) => void;
  readOnly?: boolean;
  isActive?: boolean;
  threadId?: string;
  branchId?: number;
  isStreaming?: boolean;
  setActiveBranchId?: ReturnType<typeof useActiveBranch>["setActiveBranchId"];
  onForkSuccess?: (childBranchId: number) => void;
  registerForkBubbleRef?: (messageId: string, el: HTMLElement | null) => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const isUser = message.role === "user";

  if (message.kind === "merge_block") {
    return <MergeBlockMessage message={message} />;
  }

  const showForkPort =
    !readOnly &&
    isForkSource &&
    message.role === "assistant" &&
    childBranchIds.length > 0;

  const showForkButton =
    isActive &&
    !readOnly &&
    message.role === "assistant" &&
    threadId !== undefined &&
    branchId !== undefined &&
    setActiveBranchId !== undefined;

  const handleForkNavigate = (event: MouseEvent<HTMLElement>) => {
    event.stopPropagation();
    if (childBranchIds.length === 0) {
      return;
    }
    if (childBranchIds.length === 1) {
      onNavigateToChild?.(childBranchIds[0]!);
      return;
    }
    setPickerOpen((open) => !open);
  };

  return (
    <div
      className={cn(
        "group/bubble relative flex w-full",
        isUser ? "justify-end" : "justify-start",
      )}
    >
      <div
        ref={(el) => {
          if (showForkPort) {
            registerForkBubbleRef?.(message.id, el);
          }
        }}
        className={cn(
          "relative max-w-[85%] rounded-[8px] border border-[#E2E5EA] bg-white px-3 py-2 text-[15px] leading-[1.5] text-[#0F1419]",
          isUser
            ? "border-r-[3px] border-r-[#5C6B7A]"
            : "border-l-[3px] border-l-[#0D9488]",
          showForkPort &&
            "border-[#0D9488] border-l-[3px] border-l-[#0D9488] pb-5",
        )}
      >
        {isUser ? (
          <p className="whitespace-pre-wrap">{message.content}</p>
        ) : (
          <MessageResponse>{message.content ?? ""}</MessageResponse>
        )}
        {showForkPort ? (
          <>
            <span className="pointer-events-none absolute bottom-1 right-2 font-mono text-[9px] font-semibold uppercase tracking-wide text-[#0D9488]">
              ⤳ branched
            </span>
            <button
              type="button"
              className="nodrag nopan pointer-events-auto absolute -right-3 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full border border-[#0D9488] bg-white text-[#0D9488] shadow-sm hover:bg-[#F0FDFA]"
              aria-label={`Open branch from this reply (${childBranchIds.length})`}
              onClick={handleForkNavigate}
            >
              <GitForkIcon className="size-3" aria-hidden />
            </button>
            {pickerOpen ? (
              <ForkChildPicker
                childBranchIds={childBranchIds}
                branches={branches}
                onSelect={(id) => onNavigateToChild?.(id)}
                onClose={() => setPickerOpen(false)}
              />
            ) : null}
          </>
        ) : null}
      </div>
      {showForkButton ? (
        <ForkButton
          branchId={branchId}
          threadId={threadId}
          sourceMessageId={message.id}
          isStreaming={isStreaming}
          setActiveBranchId={setActiveBranchId}
          onSuccess={onForkSuccess}
        />
      ) : null}
    </div>
  );
}

function MessageListSkeleton() {
  return (
    <div className="space-y-3" aria-hidden>
      {Array.from({ length: 3 }, (_, index) => (
        <div
          key={index}
          className={cn(
            "h-12 animate-pulse rounded-[8px] bg-[#E2E5EA]",
            index % 2 === 0 ? "ml-0 w-[75%]" : "ml-auto w-[65%]",
          )}
        />
      ))}
    </div>
  );
}

function ForkDivider() {
  return (
    <div
      className="flex items-center gap-2 py-1"
      aria-label="Continued from fork"
    >
      <div className="h-px flex-1 bg-[#E2E5EA]" />
      <span className="shrink-0 font-mono text-[10px] font-semibold uppercase tracking-wide text-[#5C6B7A]">
        {FORK_DIVIDER_LABEL}
      </span>
      <div className="h-px flex-1 bg-[#E2E5EA]" />
    </div>
  );
}

function ChatBranchNodeComponent({
  data,
  isActive = false,
  nodeWidth = 360,
  threadId,
  segments = [],
  isLoadingMessages = false,
  isMessagesError = false,
  onRetryMessages,
  childrenByForkMessage = new Map(),
  branches = [],
  setActiveBranchId,
  onNavigateToChild,
  onForkSuccess,
  onToggleExpand,
}: NodeProps & { data: ChatBranchNodeData } & ChatBranchNodeExtraProps) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const nodeRootRef = useRef<HTMLDivElement>(null);
  const forkBubbleRefs = useRef<Map<string, HTMLElement>>(new Map());
  const prevActiveRef = useRef(isActive);
  const isNearBottomRef = useRef(true);
  const updateNodeInternals = useUpdateNodeInternals();
  const queryClient = useQueryClient();
  const [mergeEventId, setMergeEventId] = useState<number | null>(null);
  const [dlqDismissed, setDlqDismissed] = useState(false);
  const [forkHandlePositions, setForkHandlePositions] = useState<
    Map<string, ForkHandlePosition>
  >(new Map());
  const forkHandlePositionsRef = useRef(forkHandlePositions);
  forkHandlePositionsRef.current = forkHandlePositions;

  const stream = useMessageStream(
    isActive ? data.branchId : undefined,
    isActive ? threadId : undefined,
  );

  const activeBranch = branches.find((branch) => branch.id === data.branchId);
  const parentBranchId = activeBranch?.parent_branch_id ?? null;
  const streamLocked =
    stream.isStreaming || (activeBranch?.is_streaming ?? false);

  const mergePoll = useMergePoll(mergeEventId, parentBranchId);
  const mergeMutation = useMergeBackMutation(
    isActive ? data.branchId : undefined,
    (id) => {
      setMergeEventId(id);
      if (id !== null) {
        setDlqDismissed(false);
      }
    },
  );

  useEffect(() => {
    setMergeEventId(null);
    setDlqDismissed(false);
  }, [data.branchId]);

  useEffect(() => {
    if (mergePoll.data?.status !== "succeeded") {
      return;
    }
    void queryClient.invalidateQueries({
      queryKey: queryKeys.messages(data.branchId),
    });
    if (threadId !== undefined) {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.branches(threadId),
      });
    }
  }, [data.branchId, mergePoll.data?.status, queryClient, threadId]);

  const showMergeBack =
    isActive && parentBranchId !== null && setActiveBranchId !== undefined;
  const pollData = mergePoll.data;
  const showDlqBanner =
    showMergeBack &&
    pollData?.status === "dlq" &&
    !dlqDismissed &&
    mergeEventId !== null;
  const showRetryableFailure =
    showMergeBack &&
    pollData?.status === "pending" &&
    pollData.last_error !== null &&
    pollData.next_retry_at !== null;
  const showTerminalTryAgain = pollData?.status === "dlq" && !dlqDismissed;

  const scrollToBottom = useCallback(() => {
    const element = scrollRef.current;
    if (element === null) {
      return;
    }
    element.scrollTop = element.scrollHeight;
  }, []);

  const checkNearBottom = useCallback(() => {
    const element = scrollRef.current;
    if (element === null) {
      return true;
    }
    return (
      element.scrollHeight - element.scrollTop - element.clientHeight <=
      SMART_SCROLL_THRESHOLD_PX
    );
  }, []);

  const registerForkBubbleRef = useCallback(
    (messageId: string, el: HTMLElement | null) => {
      if (el === null) {
        forkBubbleRefs.current.delete(messageId);
      } else {
        forkBubbleRefs.current.set(messageId, el);
      }
    },
    [],
  );

  const recomputeForkHandlePositions = useCallback((): boolean => {
    const scrollEl = scrollRef.current;
    const nodeEl = nodeRootRef.current;
    if (scrollEl === null || nodeEl === null) {
      return false;
    }

    const next = new Map<string, ForkHandlePosition>();
    for (const [messageId, bubbleEl] of forkBubbleRefs.current) {
      next.set(
        messageId,
        computeForkHandlePosition(bubbleEl, scrollEl, nodeEl),
      );
    }

    const prev = forkHandlePositionsRef.current;
    let changed = prev.size !== next.size;
    if (!changed) {
      for (const [messageId, position] of next) {
        const prior = prev.get(messageId);
        if (
          prior === undefined ||
          prior.clamp !== position.clamp ||
          Math.abs(prior.topPx - position.topPx) > 0.5
        ) {
          changed = true;
          break;
        }
      }
    }

    if (changed) {
      setForkHandlePositions(next);
    }
    return changed;
  }, []);

  const syncForkHandlePositions = useCallback(() => {
    if (recomputeForkHandlePositions()) {
      updateNodeInternals(String(data.branchId));
    }
  }, [data.branchId, recomputeForkHandlePositions, updateNodeInternals]);

  const forkSourceMessageIds = useMemo(() => {
    const ids = new Set<string>();
    for (const branch of branches) {
      if (
        branch.parent_branch_id === data.branchId &&
        branch.fork_source_message_id !== null
      ) {
        ids.add(branch.fork_source_message_id);
      }
    }
    return [...ids];
  }, [branches, data.branchId]);

  useLayoutEffect(() => {
    syncForkHandlePositions();
  }, [forkSourceMessageIds, syncForkHandlePositions]);

  useEffect(() => {
    isNearBottomRef.current = checkNearBottom();
  }, [checkNearBottom, segments, stream.streamingText]);

  useEffect(() => {
    if (!isActive || scrollRef.current === null) {
      prevActiveRef.current = isActive;
      return;
    }

    if (!prevActiveRef.current && isActive) {
      scrollToBottom();
    } else if (isActive && isNearBottomRef.current) {
      scrollToBottom();
    }

    prevActiveRef.current = isActive;
  }, [isActive, scrollToBottom, segments, stream.streamingText]);

  useEffect(() => {
    updateNodeInternals(String(data.branchId));
  }, [
    childrenByForkMessage,
    data.branchId,
    isActive,
    segments,
    updateNodeInternals,
  ]);

  useEffect(() => {
    syncForkHandlePositions();
  }, [
    childrenByForkMessage,
    data.branchId,
    isActive,
    segments,
    syncForkHandlePositions,
  ]);

  useEffect(() => {
    const element = scrollRef.current;
    if (element === null) {
      return;
    }

    let rafId: number | null = null;
    const onScroll = () => {
      if (isActive) {
        isNearBottomRef.current = checkNearBottom();
      }
      const positionsChanged = recomputeForkHandlePositions();
      if (!positionsChanged) {
        return;
      }
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
      rafId = requestAnimationFrame(() => {
        updateNodeInternals(String(data.branchId));
        rafId = null;
      });
    };

    element.addEventListener("scroll", onScroll);
    return () => {
      element.removeEventListener("scroll", onScroll);
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
      }
    };
  }, [
    checkNearBottom,
    data.branchId,
    isActive,
    recomputeForkHandlePositions,
    updateNodeInternals,
  ]);

  useEffect(() => {
    const onResize = () => {
      if (recomputeForkHandlePositions()) {
        updateNodeInternals(String(data.branchId));
      }
    };

    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
    };
  }, [data.branchId, recomputeForkHandlePositions, updateNodeInternals]);

  const handleSend = useCallback(
    async (content: string) => {
      scrollToBottom();
      await stream.send(content);
    },
    [scrollToBottom, stream],
  );

  const handleForkSuccess = useCallback(
    (childBranchId: number) => {
      updateNodeInternals(String(data.branchId));
      onForkSuccess?.(childBranchId);
    },
    [data.branchId, onForkSuccess, updateNodeInternals],
  );

  const handleExpandClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onToggleExpand?.(data.branchId);
  };

  return (
    <div
      ref={nodeRootRef}
      data-testid="chat-branch-node"
      style={{ width: nodeWidth }}
      className={cn(
        "relative flex h-[480px] max-h-[480px] flex-col overflow-hidden rounded-[10px] border border-[#E2E5EA] bg-white shadow-sm transition-opacity",
        isActive
          ? "ring-2 ring-[#0D9488] ring-offset-2 ring-offset-[#F4F5F7]"
          : "opacity-[0.85]",
      )}
    >
      <Handle
        type="target"
        id="target"
        position={Position.Left}
        className="!bg-[#94A3B8]"
      />

      {[...forkSourceMessageIds].map((messageId) => {
        const position =
          forkHandlePositions.get(messageId) ??
          ({ topPx: 240, clamp: "visible" } satisfies ForkHandlePosition);
        const handleStyle = forkHandlePositionStyle(position);
        return (
          <Handle
            key={messageId}
            type="source"
            id={forkHandleId(messageId)}
            position={Position.Right}
            style={{
              top: handleStyle.top,
              transform: handleStyle.transform,
            }}
            className="!-right-3 !size-2 !border-[#0D9488] !bg-[#0D9488] opacity-0"
          />
        );
      })}

      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col",
          !isActive && "pointer-events-none",
        )}
      >
        <header className="relative shrink-0 border-b border-[#E2E5EA] px-4 py-3">
          <p className="truncate pr-10 font-serif text-[18px] font-semibold leading-[1.25] text-[#0F1419]">
            {data.title}
          </p>
          <p className="truncate font-mono text-[12px] font-normal tabular-nums leading-[1.4] text-[#5C6B7A]">
            {data.path}
          </p>
          {data.hasCollapsedChildren ? (
            <button
              type="button"
              className="nodrag nopan absolute right-2 top-2 flex min-h-11 min-w-11 items-center justify-center rounded-md text-[#5C6B7A] hover:bg-[#F4F5F7] hover:text-[#0F1419]"
              aria-label="Expand nested branches"
              onClick={handleExpandClick}
            >
              <ChevronRightIcon className="size-4" aria-hidden />
            </button>
          ) : null}
          {showMergeBack && parentBranchId !== null ? (
            <div
              className="nodrag nopan mt-2"
              onClick={(e) => e.stopPropagation()}
            >
              <MergeBackControl
                mergeEventId={mergeEventId}
                onMergeEventId={(id) => {
                  setMergeEventId(id);
                  if (id !== null) {
                    setDlqDismissed(false);
                  }
                }}
                isStreaming={streamLocked}
                mergePoll={mergePoll}
                mutation={mergeMutation.mutation}
                onStartMerge={mergeMutation.startMerge}
                onNavigateToParent={() => setActiveBranchId(parentBranchId)}
              />
            </div>
          ) : null}
          {showDlqBanner ? (
            <div
              className="nodrag nopan mt-2"
              onClick={(e) => e.stopPropagation()}
            >
              <MergeDlqBanner
                onDismiss={() => {
                  setDlqDismissed(true);
                  setMergeEventId(null);
                }}
                onTryAgain={
                  showTerminalTryAgain ? mergeMutation.startMerge : undefined
                }
              />
            </div>
          ) : null}
          {showRetryableFailure && pollData !== undefined ? (
            <div
              className="nodrag nopan mt-2"
              onClick={(e) => e.stopPropagation()}
            >
              <MergeFailureInline event={pollData} showTryAgain={false} />
            </div>
          ) : null}
        </header>

        <div
          ref={scrollRef}
          className={cn(
            "nodrag nopan min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3",
            isActive && "nowheel",
          )}
          aria-live={isActive && stream.isStreaming ? "polite" : undefined}
          aria-relevant={
            isActive && stream.isStreaming ? "additions text" : undefined
          }
        >
          {isLoadingMessages ? (
            <div className="space-y-2">
              <p className="text-[15px] font-normal leading-[1.5] text-[#5C6B7A]">
                Loading messages…
              </p>
              <MessageListSkeleton />
            </div>
          ) : null}
          {!isLoadingMessages && isMessagesError ? (
            <div className="flex flex-col gap-2 py-2">
              <p className="text-[15px] font-normal leading-[1.5] text-[#5C6B7A]">
                Couldn&apos;t load messages
              </p>
              <button
                type="button"
                className="nodrag nopan w-fit text-[15px] font-semibold text-[#0D9488] underline-offset-2 hover:underline"
                onClick={(event) => {
                  event.stopPropagation();
                  onRetryMessages?.();
                }}
              >
                Try again
              </button>
            </div>
          ) : null}
          {!isLoadingMessages && !isMessagesError
            ? segments.map((segment, index) => {
                if (segment.kind === "fork-divider") {
                  return <ForkDivider key={`divider-${index}`} />;
                }

                const childBranchIds =
                  childrenByForkMessage.get(segment.message.id) ?? [];
                const isForkSource =
                  !segment.inherited &&
                  segment.message.branch_id === data.branchId &&
                  segment.message.role === "assistant" &&
                  childBranchIds.length > 0;

                return (
                  <div
                    key={segment.message.id}
                    className={cn(
                      isForkSource && !isActive && "pointer-events-auto",
                    )}
                  >
                    <ChatMessageBubble
                      message={segment.message}
                      isForkSource={isForkSource}
                      childBranchIds={childBranchIds}
                      branches={branches}
                      onNavigateToChild={onNavigateToChild}
                      readOnly={segment.inherited}
                      isActive={isActive}
                      threadId={threadId}
                      branchId={data.branchId}
                      isStreaming={streamLocked}
                      setActiveBranchId={setActiveBranchId}
                      onForkSuccess={handleForkSuccess}
                      registerForkBubbleRef={registerForkBubbleRef}
                    />
                  </div>
                );
              })
            : null}

          {isActive && stream.isStreaming && stream.streamingText.length > 0 ? (
            <div className="flex w-full justify-start">
              <div className="max-w-[85%] rounded-[8px] border border-[#E2E5EA] border-l-[3px] border-l-[#0D9488] bg-white px-3 py-2 text-[15px] leading-[1.5] text-[#0F1419]">
                <MessageResponse isAnimating>
                  {stream.streamingText}
                </MessageResponse>
              </div>
            </div>
          ) : null}

          {isActive &&
          stream.isStreaming &&
          stream.streamingText.length === 0 ? (
            <p className="text-[15px] text-[#5C6B7A]" aria-busy="true">
              Assistant is responding…
            </p>
          ) : null}
        </div>

        {isActive ? (
          <div
            className="nodrag nopan shrink-0 border-t border-[#E2E5EA] px-3 py-3"
            onClick={(event) => event.stopPropagation()}
          >
            {stream.streamError !== null ? (
              <p
                className="mb-2 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[13px] leading-[1.4] text-[#B91C1C]"
                role="alert"
              >
                {stream.streamError}
              </p>
            ) : null}
            {stream.streamWarning !== null ? (
              <p
                className="mb-2 rounded-md border border-[#E2E5EA] bg-[#F4F5F7] px-3 py-2 text-[13px] leading-[1.4] text-[#5C6B7A]"
                role="status"
              >
                {stream.streamWarning}
              </p>
            ) : null}
            <StreamLockStrip visible={streamLocked} />
            <Composer
              onSend={handleSend}
              disabled={streamLocked}
              isStreaming={stream.isStreaming}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export const ChatBranchNode = memo(ChatBranchNodeComponent);
ChatBranchNode.displayName = "ChatBranchNode";
