import type { ResizeParams } from "@xyflow/react";
import { createContext, useContext } from "react";

import type { BubbleClamp } from "#/features/canvas/chat/lib/fork-handle-clamp.ts";
import type { WindowDimensions } from "#/features/canvas/chat/lib/window-dimensions.ts";
import type { ForkSuccessPayload } from "#/features/canvas/fork-button.tsx";
import type { BranchStreamState } from "#/features/canvas/hooks/use-branch-stream-manager.ts";
import type { BranchSummary } from "#/lib/api-client.ts";

export type ForkSpawnEvent = ForkSuccessPayload & {
	sourceMessageOffsetY?: number;
};

export type MessageScrollHandler = (messageId: string) => boolean;

export type ChatCanvasContextValue = {
	threadId?: string;
	activeBranchId?: number;
	pendingFocusBranchId: number | null;
	nodeDimensionsByBranchId: ReadonlyMap<number, WindowDimensions>;
	branches: readonly BranchSummary[];
	childrenByForkMessage: ReadonlyMap<string, readonly number[]>;
	streamsByBranch: ReadonlyMap<number, BranchStreamState>;
	onSendMessage: (branchId: number, content: string) => Promise<void>;
	onFocusBranch: (branchId: number) => void;
	onNavigateToBranch: (branchId: number) => void;
	onForkSuccess: (event: ForkSpawnEvent) => void;
	onComposerFocused: (branchId: number) => void;
	onToggleCollapse: (branchId: number) => void;
	onNodeResize: (branchId: number, params: ResizeParams) => void;
	onNodeResizeEnd: (branchId: number, params: ResizeParams) => void;
	onForkClampsChange: (
		branchId: number,
		clamps: ReadonlyMap<string, BubbleClamp>,
	) => void;
	registerMessageScrollHandler: (
		branchId: number,
		handler: MessageScrollHandler | null,
	) => void;
	onScrollToForkSource: (
		parentBranchId: number,
		sourceMessageId: string,
	) => void;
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
