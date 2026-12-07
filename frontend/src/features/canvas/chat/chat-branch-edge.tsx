import {
	BaseEdge,
	type Edge,
	type EdgeProps,
	getBezierPath,
} from "@xyflow/react";
import { type KeyboardEvent, type MouseEvent, memo } from "react";

import { useChatCanvasContext } from "#/features/canvas/chat/chat-canvas-context.tsx";
import type { EdgeSide } from "#/features/canvas/chat/lib/edge-routing.ts";
import type { BubbleClamp } from "#/features/canvas/chat/lib/fork-handle-clamp.ts";

export const CHAT_BRANCH_EDGE_TYPE = "chatBranchEdge" as const;

export type ChatBranchEdgeData = {
	parentBranchId: number;
	childBranchId: number;
	sourceMessageId: string;
	sourceSide: EdgeSide;
	targetSide: EdgeSide;
	clamp: BubbleClamp;
};

export type ChatBranchFlowEdge = Edge<
	ChatBranchEdgeData,
	typeof CHAT_BRANCH_EDGE_TYPE
>;

function ChatBranchEdgeComponent({
	id,
	sourceX,
	sourceY,
	targetX,
	targetY,
	sourcePosition,
	targetPosition,
	markerEnd,
	style,
	data,
}: EdgeProps<ChatBranchFlowEdge>) {
	const { onScrollToForkSource } = useChatCanvasContext();

	const [edgePath] = getBezierPath({
		sourceX,
		sourceY,
		sourcePosition,
		targetX,
		targetY,
		targetPosition,
	});

	const clamp = data?.clamp ?? "visible";
	const isClamped = clamp !== "visible";
	const parentBranchId = data?.parentBranchId;
	const sourceMessageId = data?.sourceMessageId;

	const triggerScrollBack = () => {
		if (parentBranchId === undefined || sourceMessageId === undefined) {
			return;
		}
		onScrollToForkSource(parentBranchId, sourceMessageId);
	};

	const handleClick = (event: MouseEvent<SVGElement>) => {
		if (!isClamped) {
			return;
		}
		event.stopPropagation();
		triggerScrollBack();
	};

	const handleKeyDown = (event: KeyboardEvent<SVGGElement>) => {
		if (!isClamped) {
			return;
		}
		if (event.key === "Enter" || event.key === " ") {
			event.preventDefault();
			event.stopPropagation();
			triggerScrollBack();
		}
	};

	return (
		<g
			data-testid="chat-branch-edge"
			data-edge-id={id}
			data-edge-clamped={isClamped ? clamp : "false"}
			data-source-side={data?.sourceSide ?? "right"}
			data-target-side={data?.targetSide ?? "left"}
		>
			<BaseEdge
				id={id}
				path={edgePath}
				markerEnd={markerEnd}
				interactionWidth={isClamped ? 0 : 20}
				style={{
					stroke: "#94A3B8",
					strokeWidth: 2,
					...style,
					...(isClamped
						? {
								strokeDasharray: "6 4",
								opacity: 0.65,
							}
						: undefined),
				}}
			/>

			{isClamped ? (
				<>
					{/* biome-ignore lint/a11y/noStaticElementInteractions: SVG hit-area path for clamped edge */}
					<path
						d={edgePath}
						fill="none"
						stroke="transparent"
						strokeWidth={20}
						data-testid="clamped-edge-hit-area"
						aria-label="Scroll parent window to forked message"
						className="react-flow__edge-interaction nodrag nopan cursor-pointer"
						style={{ pointerEvents: "stroke" }}
						onClick={handleClick}
					/>
					{/* biome-ignore lint/a11y/useSemanticElements: SVG <g> anchor dot inside <svg> edge */}
					<g
						role="button"
						tabIndex={0}
						aria-label="Scroll parent window to forked message"
						data-testid="clamped-edge-anchor-dot"
						data-clamp={clamp}
						className="nodrag nopan group cursor-pointer focus-visible:outline-none"
						style={{ pointerEvents: "all" }}
						onClick={handleClick}
						onKeyDown={handleKeyDown}
					>
						<circle
							cx={sourceX}
							cy={sourceY}
							r={11}
							fill="transparent"
							aria-hidden
						/>
						<circle
							cx={sourceX}
							cy={sourceY}
							r={8}
							fill="none"
							stroke="#0D9488"
							strokeWidth={2}
							className="opacity-0 group-focus-visible:opacity-100"
							aria-hidden
						/>
						<circle
							cx={sourceX}
							cy={sourceY}
							r={5}
							fill="#0D9488"
							stroke="#FFFFFF"
							strokeWidth={2}
						/>
					</g>
				</>
			) : null}
		</g>
	);
}

export const ChatBranchEdge = memo(ChatBranchEdgeComponent);
ChatBranchEdge.displayName = "ChatBranchEdge";
