import { Handle, Position, type NodeProps } from "@xyflow/react";
import { GitForkIcon, PaperclipIcon, SendIcon, SmileIcon } from "lucide-react";
import {
  memo,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type MouseEvent,
} from "react";

import {
  forkHandleId,
  getBranchTitle,
  type DisplaySegment,
} from "#/features/new-ui/lib/branch-display.ts";
import type { ChatBranchNodeData } from "#/features/new-ui/lib/chat-graph-layout.ts";
import type { MockBranch, MockMessage } from "#/features/new-ui/mock-data.ts";
import { cn } from "#/lib/utils.ts";

export type ChatBranchNodeExtraProps = {
  isActive?: boolean;
  segments?: readonly DisplaySegment[];
  childrenByForkMessage?: ReadonlyMap<string, readonly number[]>;
  branches?: readonly MockBranch[];
  onSend?: (content: string) => void;
  onNavigateToChild?: (childBranchId: number) => void;
};

function ForkChildPicker({
  childBranchIds,
  branches,
  onSelect,
  onClose,
}: {
  childBranchIds: readonly number[];
  branches: readonly MockBranch[];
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
}: {
  message: MockMessage;
  isForkSource: boolean;
  childBranchIds: readonly number[];
  branches: readonly MockBranch[];
  onNavigateToChild?: (childBranchId: number) => void;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const isUser = message.role === "user";
  const showForkPort =
    isForkSource && message.role === "assistant" && childBranchIds.length > 0;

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
        "relative flex w-full",
        isUser ? "justify-end" : "justify-start",
      )}
    >
      <div
        className={cn(
          "relative max-w-[85%] rounded-[8px] border border-[#E2E5EA] bg-white px-3 py-2 text-[15px] leading-[1.5] text-[#0F1419]",
          isUser
            ? "border-r-[3px] border-r-[#5C6B7A]"
            : "border-l-[3px] border-l-[#0D9488]",
          showForkPort &&
            "border-[#0D9488] border-l-[3px] border-l-[#0D9488] pb-5",
        )}
      >
        {message.content}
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
            <Handle
              type="source"
              id={forkHandleId(message.id)}
              position={Position.Right}
              className="!-right-3 !top-1/2 !size-2 !-translate-y-1/2 !border-[#0D9488] !bg-[#0D9488] opacity-0"
            />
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
        Continued from fork
      </span>
      <div className="h-px flex-1 bg-[#E2E5EA]" />
    </div>
  );
}

function ChatBranchNodeComponent({
  data,
  isActive = false,
  segments = [],
  childrenByForkMessage = new Map(),
  branches = [],
  onSend,
  onNavigateToChild,
}: NodeProps & { data: ChatBranchNodeData } & ChatBranchNodeExtraProps) {
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isActive || scrollRef.current === null) {
      return;
    }
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [isActive, segments]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isActive || draft.trim().length === 0) {
      return;
    }
    onSend?.(draft);
    setDraft("");
  };

  return (
    <div
      data-testid="chat-branch-node"
      className={cn(
        "flex h-[480px] w-[360px] flex-col overflow-hidden rounded-[10px] border border-[#E2E5EA] bg-white shadow-sm transition-opacity",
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

      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col",
          !isActive && "pointer-events-none",
        )}
      >
        <header className="shrink-0 border-b border-[#E2E5EA] px-4 py-3">
          <p className="truncate font-serif text-[18px] font-semibold leading-[1.25] text-[#0F1419]">
            {data.title}
          </p>
          <p className="truncate font-mono text-[12px] font-normal tabular-nums leading-[1.4] text-[#5C6B7A]">
            {data.path}
          </p>
        </header>

        <div
          ref={scrollRef}
          className={cn(
            "nodrag nopan min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3",
            isActive && "nowheel",
          )}
        >
          {segments.map((segment, index) => {
            if (segment.kind === "fork-divider") {
              return <ForkDivider key={`divider-${index}`} />;
            }

            const childBranchIds =
              childrenByForkMessage.get(segment.message.id) ?? [];
            const isForkSource =
              !segment.inherited &&
              segment.message.branchId === data.branchId &&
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
                />
              </div>
            );
          })}
        </div>

        <form
          className="nodrag nopan shrink-0 border-t border-[#E2E5EA] px-3 py-3"
          onSubmit={handleSubmit}
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              placeholder="Type a new message here"
              disabled={!isActive}
              className="nodrag nopan min-w-0 flex-1 rounded-[6px] border border-[#E2E5EA] bg-[#F4F5F7] px-3 py-2 text-[15px] leading-[1.5] text-[#0F1419] placeholder:text-[#5C6B7A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] disabled:cursor-not-allowed disabled:opacity-60"
            />
            <button
              type="button"
              disabled
              aria-label="Attach file (prototype)"
              className="flex size-9 shrink-0 items-center justify-center rounded-[6px] text-[#5C6B7A] opacity-50"
            >
              <PaperclipIcon className="size-4" aria-hidden />
            </button>
            <button
              type="button"
              disabled
              aria-label="Insert emoji (prototype)"
              className="flex size-9 shrink-0 items-center justify-center rounded-[6px] text-[#5C6B7A] opacity-50"
            >
              <SmileIcon className="size-4" aria-hidden />
            </button>
            <button
              type="submit"
              disabled={!isActive || draft.trim().length === 0}
              aria-label="Send message"
              className="flex size-9 shrink-0 items-center justify-center rounded-[6px] bg-[#0D9488] text-white transition-colors hover:bg-[#0F766E] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <SendIcon className="size-4" aria-hidden />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export const ChatBranchNode = memo(ChatBranchNodeComponent);
ChatBranchNode.displayName = "ChatBranchNode";
