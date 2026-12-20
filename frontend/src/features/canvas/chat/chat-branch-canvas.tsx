import "@xyflow/react/dist/style.css";

import { useQuery } from "@tanstack/react-query";
import {
	Background,
	Controls,
	type EdgeTypes,
	type Node,
	type NodeProps,
	type NodeTypes,
	ReactFlow,
	ReactFlowProvider,
	useReactFlow,
	useUpdateNodeInternals,
	type XYPosition,
} from "@xyflow/react";
import { LayoutGridIcon } from "lucide-react";
import { useTheme } from "next-themes";
import {
	type RefObject,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";

import { Button } from "#/components/ui/button.tsx";
import { TooltipProvider } from "#/components/ui/tooltip.tsx";
import { BranchBreadcrumbs } from "#/features/canvas/branch-breadcrumbs.tsx";
import { CanvasMinimap } from "#/features/canvas/canvas-minimap.tsx";
import {
	CHAT_BRANCH_EDGE_TYPE,
	ChatBranchEdge,
} from "#/features/canvas/chat/chat-branch-edge.tsx";
import { ChatBranchNode } from "#/features/canvas/chat/chat-branch-node.tsx";
import {
	ChatCanvasContext,
	type ChatCanvasContextValue,
	useChatCanvasContext,
} from "#/features/canvas/chat/chat-canvas-context.tsx";
import { useCanvasGraphLayout } from "#/features/canvas/chat/hooks/use-canvas-graph-layout.ts";
import { useDynamicChatEdges } from "#/features/canvas/chat/hooks/use-dynamic-chat-edges.ts";
import { useForkSpawnAndAutoArrange } from "#/features/canvas/chat/hooks/use-fork-spawn-and-auto-arrange.ts";
import { useSubtreeDragAndPersist } from "#/features/canvas/chat/hooks/use-subtree-drag-and-persist.ts";
import { getChildrenByForkMessage } from "#/features/canvas/chat/lib/branch-display.ts";
import {
	CHAT_BRANCH_NODE_TYPE,
	type ChatBranchNodeData,
} from "#/features/canvas/chat/lib/chat-graph-layout.ts";
import { prefersReducedMotion } from "#/features/canvas/chat/lib/motion.ts";
import {
	CHAT_NODE_W,
	FIT_VIEW_DURATION_MS,
	MAX_CANVAS_ZOOM,
	MIN_CANVAS_ZOOM,
} from "#/features/canvas/constants.ts";
import {
	useActiveBranchAncestorPrefetch,
	useBranchMessageSegments,
} from "#/features/canvas/hooks/use-branch-message-segments.ts";
import {
	IDLE_BRANCH_STREAM_STATE,
	useBranchStreamManager,
} from "#/features/canvas/hooks/use-branch-stream-manager.ts";
import {
	createInitialCollapseState,
	ensureBranchAncestorsExpanded,
	ensureBranchExpanded,
	type SubtreeCollapseState,
	toggleBranchCollapse,
} from "#/features/canvas/lib/depth-collapse.ts";
import { type BranchSummary, listThreadBranches } from "#/lib/api-client.ts";
import { queryKeys } from "#/lib/query-keys.ts";
import { cn } from "#/lib/utils.ts";

export type ChatBranchCanvasProps = {
	threadId?: string;
	activeBranchId?: number;
	onActiveBranchChange: (branchId: number) => void;
	branchesOverride?: readonly BranchSummary[];
	className?: string;
};

function scheduleFitView(fn: () => void): void {
	requestAnimationFrame(() => {
		requestAnimationFrame(fn);
	});
}

type CanvasBreadcrumbOverlayProps = {
	branches: readonly BranchSummary[];
	activeBranchId?: number;
	onSelectBranch: (branchId: number) => void;
	onAutoArrange: () => void;
};

function CanvasBreadcrumbOverlay({
	branches,
	activeBranchId,
	onSelectBranch,
	onAutoArrange,
}: CanvasBreadcrumbOverlayProps) {
	return (
		<div
			className="pointer-events-auto absolute inset-x-0 top-0 z-20 flex min-h-11 items-center justify-between gap-2 border-b border-[#E2E5EA] bg-[#FFFFFF] px-3 dark:border-[#2A3140] dark:bg-[#1A1F26]"
			data-testid="canvas-breadcrumb-overlay"
		>
			<BranchBreadcrumbs
				branches={branches}
				activeBranchId={activeBranchId}
				onSelectBranch={onSelectBranch}
			/>
			<Button
				type="button"
				variant="outline"
				size="xs"
				data-testid="auto-arrange-button"
				aria-label="Auto-arrange"
				onClick={onAutoArrange}
				className="h-6 shrink-0 gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
			>
				<LayoutGridIcon className="size-3 shrink-0" aria-hidden />
				<span>Auto-arrange</span>
			</Button>
		</div>
	);
}

function ChatBranchNodeWithContext(
	props: NodeProps & { data: ChatBranchNodeData },
) {
	const {
		threadId,
		activeBranchId,
		pendingFocusBranchId,
		nodeDimensionsByBranchId,
		branches,
		childrenByForkMessage,
		streamsByBranch,
		onSendMessage,
		onFocusBranch,
		onNavigateToBranch,
		onForkSuccess,
		onComposerFocused,
		onToggleCollapse,
		onNodeResize,
		onNodeResizeEnd,
		onForkClampsChange,
		registerMessageScrollHandler,
	} = useChatCanvasContext();

	const {
		segments,
		forkOrigin,
		isLoading,
		isError,
		hasOlderMessages,
		isFetchingOlderMessages,
		loadOlderMessages,
		refetch,
	} = useBranchMessageSegments({
		threadId,
		branchId: props.data.branchId,
		branches,
		activeBranchId,
		enabled: true,
	});

	const setActiveBranchId = useCallback(
		(id: number | undefined) => {
			if (id !== undefined) {
				onFocusBranch(id);
			}
		},
		[onFocusBranch],
	);

	const dims = nodeDimensionsByBranchId.get(props.data.branchId);
	const streamState =
		streamsByBranch.get(props.data.branchId) ?? IDLE_BRANCH_STREAM_STATE;

	return (
		<ChatBranchNode
			{...props}
			isActive={props.data.branchId === activeBranchId}
			nodeWidth={dims?.width ?? CHAT_NODE_W}
			nodeHeight={dims?.height}
			threadId={threadId}
			segments={segments}
			forkOrigin={forkOrigin}
			isLoadingMessages={isLoading}
			isMessagesError={isError}
			hasOlderMessages={hasOlderMessages}
			isFetchingOlderMessages={isFetchingOlderMessages}
			onLoadOlderMessages={loadOlderMessages}
			onRetryMessages={refetch}
			childrenByForkMessage={childrenByForkMessage}
			branches={branches}
			streamState={streamState}
			onSendMessage={onSendMessage}
			setActiveBranchId={setActiveBranchId}
			onFocusBranch={onFocusBranch}
			onNavigateToChild={onNavigateToBranch}
			onForkSuccess={onForkSuccess}
			shouldAutoFocusComposer={pendingFocusBranchId === props.data.branchId}
			onComposerFocused={onComposerFocused}
			onToggleCollapse={onToggleCollapse}
			onNodeResize={onNodeResize}
			onNodeResizeEnd={onNodeResizeEnd}
			onForkClampsChange={onForkClampsChange}
			registerMessageScrollHandler={registerMessageScrollHandler}
		/>
	);
}
ChatBranchNodeWithContext.displayName = "ChatBranchNodeWithContext";

export const CHAT_CANVAS_NODE_TYPES: NodeTypes = {
	[CHAT_BRANCH_NODE_TYPE]: ChatBranchNodeWithContext,
};

export const CHAT_CANVAS_EDGE_TYPES: EdgeTypes = {
	[CHAT_BRANCH_EDGE_TYPE]: ChatBranchEdge,
};

function ChatBranchCanvasViewport({
	threadId,
	activeBranchId,
	onActiveBranchChange,
	branchesOverride,
	canvasContainerRef,
}: ChatBranchCanvasProps & {
	canvasContainerRef: RefObject<HTMLDivElement | null>;
}) {
	const branchesQuery = useQuery({
		queryKey: queryKeys.branches(threadId ?? ""),
		queryFn: () => listThreadBranches(threadId!),
		enabled: threadId !== undefined && branchesOverride === undefined,
	});

	const allBranches = branchesOverride ?? branchesQuery.data ?? [];
	const allBranchesRef = useRef(allBranches);
	allBranchesRef.current = allBranches;

	const [collapseState, setCollapseState] = useState<SubtreeCollapseState>(
		createInitialCollapseState,
	);
	const prevCollapseThreadIdRef = useRef(threadId);
	useEffect(() => {
		if (prevCollapseThreadIdRef.current !== threadId) {
			prevCollapseThreadIdRef.current = threadId;
			setCollapseState(createInitialCollapseState());
		}
	}, [threadId]);

	const onToggleCollapse = useCallback((branchId: number) => {
		setCollapseState((prev) =>
			toggleBranchCollapse(branchId, allBranchesRef.current, prev),
		);
	}, []);

	const onEnsureBranchExpanded = useCallback((branchId: number) => {
		setCollapseState((prev) => ensureBranchExpanded(branchId, prev));
	}, []);

	const {
		nodes,
		edges,
		layoutKey,
		isMobileLayout,
		activeMobileNodeWidth,
		visibleBranches,
		allBranchFallbackPositions,
	} = useCanvasGraphLayout(allBranches, activeBranchId, collapseState);

	const { resolvedTheme } = useTheme();
	const isDark = resolvedTheme === "dark";
	const { fitView } = useReactFlow();
	const updateNodeInternals = useUpdateNodeInternals();
	const overviewFitThreadRef = useRef<string | undefined>(undefined);

	const fitViewDuration = prefersReducedMotion() ? 0 : FIT_VIEW_DURATION_MS;

	const fitViewToBranch = useCallback(
		(branchId: number) => {
			const nodeId = String(branchId);
			if (!nodes.some((node) => node.id === nodeId)) {
				return;
			}
			scheduleFitView(() => {
				void fitView({
					nodes: [{ id: nodeId }],
					padding: 0.25,
					duration: fitViewDuration,
				});
			});
		},
		[fitView, fitViewDuration, nodes],
	);

	const focusBranch = useCallback(
		(branchId: number) => {
			onActiveBranchChange(branchId);
		},
		[onActiveBranchChange],
	);

	const navigateToBranch = useCallback(
		(branchId: number) => {
			setCollapseState((prev) =>
				ensureBranchAncestorsExpanded(branchId, allBranchesRef.current, prev),
			);
			onActiveBranchChange(branchId);
			fitViewToBranch(branchId);
		},
		[fitViewToBranch, onActiveBranchChange],
	);

	useEffect(() => {
		if (
			activeBranchId === undefined ||
			allBranches.length === 0 ||
			branchesOverride !== undefined
		) {
			return;
		}
		const branchExists = allBranches.some(
			(branch) => branch.id === activeBranchId,
		);
		if (!branchExists) {
			onActiveBranchChange(allBranches[0]!.id);
		}
	}, [activeBranchId, allBranches, branchesOverride, onActiveBranchChange]);

	// biome-ignore lint/correctness/useExhaustiveDependencies: recompute node internals when layoutKey or mobile width changes
	useEffect(() => {
		if (!isMobileLayout || activeBranchId === undefined) {
			return;
		}
		updateNodeInternals(String(activeBranchId));
	}, [
		activeBranchId,
		activeMobileNodeWidth,
		isMobileLayout,
		layoutKey,
		updateNodeInternals,
	]);

	const childrenByForkMessage = useMemo(
		() => getChildrenByForkMessage(allBranches),
		[allBranches],
	);

	useActiveBranchAncestorPrefetch(activeBranchId, allBranches);

	const fallbackPositions = useMemo(() => {
		const map = new Map<number, XYPosition>(allBranchFallbackPositions);
		for (const node of nodes) {
			if (!map.has(node.data.branchId)) {
				map.set(node.data.branchId, node.position);
			}
		}
		return map;
	}, [allBranchFallbackPositions, nodes]);

	const mobileWidthOverride = useMemo(
		() => ({
			isMobileLayout,
			activeBranchId,
			activeMobileNodeWidth,
		}),
		[activeBranchId, activeMobileNodeWidth, isMobileLayout],
	);

	const { streamsByBranch, sendBranchMessage } =
		useBranchStreamManager(threadId);

	const {
		resolvedPositions,
		resolvedDimensions,
		onNodesChange,
		onNodeDragStart,
		onNodeDrag,
		onNodeDragStop,
		onNodeResize,
		onNodeResizeEnd,
		applyBatchPositions,
	} = useSubtreeDragAndPersist({
		threadId,
		allBranches,
		fallbackPositions,
		mobileWidthOverride,
	});

	const {
		pendingFocusBranchId,
		handleComposerFocused,
		handleForkSuccess,
		handleAutoArrange,
	} = useForkSpawnAndAutoArrange({
		threadId,
		visibleBranches,
		resolvedPositions,
		fallbackPositions,
		resolvedDimensions,
		canvasContainerRef,
		fitViewDuration,
		onFocusBranch: focusBranch,
		onEnsureBranchExpanded,
		applyBatchPositions,
	});

	const {
		displayEdges,
		handleForkClampsChange,
		registerMessageScrollHandler,
		handleScrollToForkSource,
	} = useDynamicChatEdges({
		edges,
		resolvedPositions,
		fallbackPositions,
		resolvedDimensions,
		canvasContainerRef,
		fitViewDuration,
	});

	const displayNodes = useMemo(
		() =>
			nodes.map((node) => {
				const dims = resolvedDimensions.get(node.data.branchId);
				return {
					...node,
					position: resolvedPositions.get(node.data.branchId) ?? node.position,
					width: dims?.width ?? CHAT_NODE_W,
					...(dims?.height !== undefined ? { height: dims.height } : {}),
					selected: node.data.branchId === activeBranchId,
				};
			}),
		[nodes, activeBranchId, resolvedDimensions, resolvedPositions],
	);

	const canvasContextValue = useMemo<ChatCanvasContextValue>(
		() => ({
			threadId,
			activeBranchId,
			pendingFocusBranchId,
			nodeDimensionsByBranchId: resolvedDimensions,
			branches: allBranches,
			childrenByForkMessage,
			streamsByBranch,
			onSendMessage: sendBranchMessage,
			onFocusBranch: focusBranch,
			onNavigateToBranch: navigateToBranch,
			onForkSuccess: handleForkSuccess,
			onComposerFocused: handleComposerFocused,
			onToggleCollapse,
			onNodeResize,
			onNodeResizeEnd,
			onForkClampsChange: handleForkClampsChange,
			registerMessageScrollHandler,
			onScrollToForkSource: handleScrollToForkSource,
		}),
		[
			activeBranchId,
			allBranches,
			childrenByForkMessage,
			focusBranch,
			handleComposerFocused,
			handleForkClampsChange,
			handleForkSuccess,
			handleScrollToForkSource,
			navigateToBranch,
			onNodeResize,
			onNodeResizeEnd,
			onToggleCollapse,
			pendingFocusBranchId,
			registerMessageScrollHandler,
			resolvedDimensions,
			sendBranchMessage,
			streamsByBranch,
			threadId,
		],
	);

	useEffect(() => {
		if (nodes.length === 0 || threadId === undefined) {
			return;
		}

		if (overviewFitThreadRef.current !== threadId) {
			overviewFitThreadRef.current = threadId;
			scheduleFitView(() => {
				void fitView({ padding: 0.2, duration: fitViewDuration });
			});
		}
	}, [fitView, fitViewDuration, nodes.length, threadId]);

	const handleNodeClick = useCallback(
		(_event: React.MouseEvent, node: Node<ChatBranchNodeData>) => {
			focusBranch(node.data.branchId);
		},
		[focusBranch],
	);

	const handleMinimapSelect = useCallback(
		(branchId: number) => {
			navigateToBranch(branchId);
		},
		[navigateToBranch],
	);

	if (branchesOverride === undefined && branchesQuery.isLoading) {
		return (
			<p className="text-[15px] font-normal leading-[1.5] text-[#5C6B7A]">
				Loading branch map…
			</p>
		);
	}

	if (branchesOverride === undefined && branchesQuery.isError) {
		return (
			<div className="flex flex-col gap-2">
				<p className="text-[15px] font-normal leading-[1.5] text-[#5C6B7A]">
					Couldn&apos;t load branch map
				</p>
				<button
					type="button"
					className="w-fit text-[15px] font-semibold text-[#0D9488] underline-offset-2 hover:underline dark:text-[#14B8A6]"
					onClick={() => void branchesQuery.refetch()}
				>
					Try again
				</button>
			</div>
		);
	}

	if (displayNodes.length === 0) {
		return (
			<div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
				<h2 className="font-serif text-[24px] font-semibold leading-[1.2] text-[#0F1419] dark:text-[#E8EAEF]">
					Your branch map
				</h2>
				<p className="max-w-md text-[15px] font-normal leading-[1.5] text-[#5C6B7A] dark:text-[#94A3B8]">
					Fork any assistant reply to explore a detour. Chat nodes appear here
					as you branch.
				</p>
			</div>
		);
	}

	return (
		<ChatCanvasContext.Provider value={canvasContextValue}>
			<div className="relative flex h-full min-h-0 flex-1 flex-col">
				<CanvasBreadcrumbOverlay
					branches={allBranches}
					activeBranchId={activeBranchId}
					onSelectBranch={navigateToBranch}
					onAutoArrange={handleAutoArrange}
				/>
				<ReactFlow
					nodes={displayNodes}
					edges={displayEdges}
					nodeTypes={CHAT_CANVAS_NODE_TYPES}
					edgeTypes={CHAT_CANVAS_EDGE_TYPES}
					minZoom={MIN_CANVAS_ZOOM}
					maxZoom={MAX_CANVAS_ZOOM}
					nodesDraggable
					nodesConnectable={false}
					elementsSelectable
					onlyRenderVisibleElements
					onNodesChange={onNodesChange}
					onNodeDragStart={onNodeDragStart}
					onNodeDrag={onNodeDrag}
					onNodeDragStop={onNodeDragStop}
					onNodeClick={handleNodeClick}
					proOptions={{ hideAttribution: true }}
					className="h-full min-h-0 flex-1 rounded-[10px] bg-[#F4F5F7] pt-11 dark:bg-[#12151A]"
				>
					<Background color={isDark ? "#2A3140" : "#E2E5EA"} gap={24} />
					<Controls showInteractive />
					<CanvasMinimap onBranchSelect={handleMinimapSelect} />
				</ReactFlow>
			</div>
		</ChatCanvasContext.Provider>
	);
}

export function ChatBranchCanvas(props: ChatBranchCanvasProps) {
	const canvasContainerRef = useRef<HTMLDivElement>(null);

	return (
		<div
			ref={canvasContainerRef}
			className={cn("h-full min-h-[320px] w-full", props.className)}
			data-testid="chat-branch-canvas"
		>
			<TooltipProvider>
				<ReactFlowProvider>
					<ChatBranchCanvasViewport
						{...props}
						canvasContainerRef={canvasContainerRef}
					/>
				</ReactFlowProvider>
			</TooltipProvider>
		</div>
	);
}
