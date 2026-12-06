import { createContext, useContext } from "react";

import type { BranchSummary } from "#/lib/api-client.ts";

export type ChatCanvasContextValue = {
	threadId?: string;
	activeBranchId?: number;
	nodeWidthsByBranchId: ReadonlyMap<number, number>;
	branches: readonly BranchSummary[];
	childrenByForkMessage: ReadonlyMap<string, readonly number[]>;
	onFocusBranch: (branchId: number) => void;
	onNavigateToBranch: (branchId: number) => void;
	onForkSuccess: (childBranchId: number) => void;
	onToggleExpand: (branchId: number) => void;
};

export const ChatCanvasContext = createContext<ChatCanvasContextValue | null>(
	null,
);

export function useChatCanvasContext(): ChatCanvasContextValue {
	const value = useContext(ChatCanvasContext);
	if (value === null) {
		throw new Error(
			"useChatCanvasContext must be used within a ChatCanvasContext.Provider",
		);
	}
	return value;
}
