import { useCallback, useRef, useState } from "react";

import { MOCK_ASSISTANT_REPLY_DELAY_MS } from "#/features/new-ui/constants.ts";
import {
  MOCK_BRANCHES,
  SEED_MESSAGES,
  type MockMessage,
} from "#/features/new-ui/mock-data.ts";

let messageSequence = 0;

function createMessageId(branchId: number): string {
  messageSequence += 1;
  return `${branchId}-msg-${messageSequence}`;
}

function buildAssistantReply(branchPath: string): string {
  return `Got it — this is a mock reply on branch ${branchPath}.`;
}

export function useMockChatStore() {
  const [messages, setMessages] = useState<MockMessage[]>(() => [
    ...SEED_MESSAGES,
  ]);
  const replyTimeouts = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map(),
  );

  const sendMessage = useCallback((branchId: number, content: string) => {
    const trimmed = content.trim();
    if (trimmed.length === 0) {
      return;
    }

    const branch = MOCK_BRANCHES.find((item) => item.id === branchId);
    const path = branch?.path ?? String(branchId);
    const userMessageId = createMessageId(branchId);

    setMessages((prev) => [
      ...prev,
      {
        id: userMessageId,
        branchId,
        role: "user",
        content: trimmed,
      },
    ]);

    const timeoutId = setTimeout(() => {
      replyTimeouts.current.delete(userMessageId);
      setMessages((prev) => [
        ...prev,
        {
          id: createMessageId(branchId),
          branchId,
          role: "assistant",
          content: buildAssistantReply(path),
        },
      ]);
    }, MOCK_ASSISTANT_REPLY_DELAY_MS);

    replyTimeouts.current.set(userMessageId, timeoutId);
  }, []);

  const getMessagesForBranch = useCallback(
    (branchId: number) =>
      messages.filter((message) => message.branchId === branchId),
    [messages],
  );

  return {
    branches: MOCK_BRANCHES,
    messages,
    getMessagesForBranch,
    sendMessage,
  };
}
