import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { MOCK_ASSISTANT_REPLY_DELAY_MS } from "#/features/new-ui/constants.ts";
import { useMockChatStore } from "#/features/new-ui/hooks/use-mock-chat-store.ts";

describe("useMockChatStore", () => {
  it("appends a user message and a delayed assistant reply", () => {
    vi.useFakeTimers();

    const { result } = renderHook(() => useMockChatStore());
    const initialCount = result.current.getMessagesForBranch(1).length;

    act(() => {
      result.current.sendMessage(1, "  Hello prototype  ");
    });

    const afterUser = result.current.getMessagesForBranch(1);
    expect(afterUser).toHaveLength(initialCount + 1);
    expect(afterUser[afterUser.length - 1]?.role).toBe("user");
    expect(afterUser[afterUser.length - 1]?.content).toBe("Hello prototype");

    act(() => {
      vi.advanceTimersByTime(MOCK_ASSISTANT_REPLY_DELAY_MS);
    });

    const afterAssistant = result.current.getMessagesForBranch(1);
    expect(afterAssistant).toHaveLength(initialCount + 2);
    expect(afterAssistant[afterAssistant.length - 1]?.role).toBe("assistant");
    expect(afterAssistant[afterAssistant.length - 1]?.content).toContain(
      "mock reply on branch root",
    );

    vi.useRealTimers();
  });

  it("ignores empty send payloads", () => {
    const { result } = renderHook(() => useMockChatStore());
    const initialCount = result.current.messages.length;

    act(() => {
      result.current.sendMessage(2, "   ");
    });

    expect(result.current.messages).toHaveLength(initialCount);
  });
});
