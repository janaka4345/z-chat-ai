import { Handle, Position, type NodeProps } from "@xyflow/react";
import { PaperclipIcon, SendIcon, SmileIcon } from "lucide-react";
import { memo, useEffect, useRef, useState, type FormEvent } from "react";

import type { ChatBranchNodeData } from "#/features/new-ui/lib/chat-graph-layout.ts";
import type { MockMessage } from "#/features/new-ui/mock-data.ts";
import { cn } from "#/lib/utils.ts";

export type ChatBranchNodeExtraProps = {
  isActive?: boolean;
  messages?: readonly MockMessage[];
  onSend?: (content: string) => void;
};

function ChatMessageBubble({ message }: { message: MockMessage }) {
  const isUser = message.role === "user";

  return (
    <div
      className={cn("flex w-full", isUser ? "justify-end" : "justify-start")}
    >
      <div
        className={cn(
          "max-w-[85%] rounded-[8px] border border-[#E2E5EA] bg-white px-3 py-2 text-[15px] leading-[1.5] text-[#0F1419]",
          isUser
            ? "border-r-[3px] border-r-[#5C6B7A]"
            : "border-l-[3px] border-l-[#0D9488]",
        )}
      >
        {message.content}
      </div>
    </div>
  );
}

function ChatBranchNodeComponent({
  data,
  isActive = false,
  messages = [],
  onSend,
}: NodeProps & { data: ChatBranchNodeData } & ChatBranchNodeExtraProps) {
  const [draft, setDraft] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isActive || scrollRef.current === null) {
      return;
    }
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [isActive, messages]);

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
          {messages.map((message) => (
            <ChatMessageBubble key={message.id} message={message} />
          ))}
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

      <Handle
        type="source"
        position={Position.Right}
        className="!bg-[#94A3B8]"
      />
    </div>
  );
}

export const ChatBranchNode = memo(ChatBranchNodeComponent);
ChatBranchNode.displayName = "ChatBranchNode";
