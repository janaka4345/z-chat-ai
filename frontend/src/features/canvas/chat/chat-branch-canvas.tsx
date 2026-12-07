import "@xyflow/react/dist/style.css";

import { useQuery } from "@tanstack/react-query";
import {
	Background,
	type EdgeTypes,
	MarkerType,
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
	type ChatBranchFlowEdge,
} from "#/features/canvas/chat/chat-branch-edge.tsx";
import { ChatBranchNode } from "#/features/canvas/chat/chat-branch-node.tsx";
import {
	ChatCanvasContext,
	type ChatCanvasContextValue,
	type MessageScrollHandler,
	useChatCanvasContext,
} from "#/features/canvas/chat/chat-canvas-context.tsx";
import { useCanvasGraphLayout } from "#/features/canvas/chat/hooks/use-canvas-graph-layout.ts";
import { useForkSpawnAndAutoArrange } from "#/features/canvas/chat/hooks/use-fork-spawn-and-auto-arrange.ts";
import { useSubtreeDragAndPersist } from "#/features/canvas/chat/hooks/use-subtree-drag-and-persist.ts";
import { getChildrenByForkMessage } from "#/features/canvas/chat/lib/branch-display.ts";
import {
	CHAT_BRANCH_NODE_TYPE,
	type ChatBranchNodeData,
} from "#/features/canvas/chat/lib/chat-graph-layout.ts";
import {
	forkClampKey,
	isNodeOffscreen,
	resolveEdgeHandles,
} from "#/features/canvas/chat/lib/edge-routing.ts";
import type { BubbleClamp } from "#/features/canvas/chat/lib/fork-handle-clamp.ts";
import {
	CHAT_NODE_H,
	CHAT_NODE_W,
	FIT_VIEW_DURATION_MS,
	MAX_CANVAS_ZOOM,
	MIN_CANVAS_ZOOM,
} from "#/features/canvas/constants.ts";
import {
	useActiveBranchAncestorPrefetch,
	useBranchMessageSegments,
} from "#/features/canvas/hooks/use-branch-message-segments.ts";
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

function prefersReducedMotion(): boolean {
	if (
		typeof window === "undefined" ||
		typeof window.matchMedia !== "function"
	) {
		return false;
	}
	return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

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
			className="pointer-events-auto absolute inset-x-0 top-0 z-20 flex h-8 items-center justify-between gap-2 border-b border-[#E2E5EA] bg-[#FFFFFF] px-3"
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
		onFocusBranch,
		onNavigateToBranch,
		onForkSuccess,
		onComposerFocused,
		onToggleExpand,
		onNodeResize,
		onNodeResizeEnd,
		onForkClampsChange,
		registerMessageScrollHandler,
	} = useChatCanvasContext();

	const { segments, forkOrigin, isLoading, isError, refetch } =
		useBranchMessageSegments({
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
			onRetryMessages={refetch}
			childrenByForkMessage={childrenByForkMessage}
			branches={branches}
			setActiveBranchId={setActiveBranchId}
			onFocusBranch={onFocusBranch}
			onNavigateToChild={onNavigateToBranch}
			onForkSuccess={onForkSuccess}
			shouldAutoFocusComposer={pendingFocusBranchId === props.data.branchId}
			onComposerFocused={onComposerFocused}
			onToggleExpand={onToggleExpand}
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
	expandedBranchIds,
	onToggleExpand,
	onEnsureBranchExpanded,
	canvasContainerRef,
}: ChatBranchCanvasProps & {
	expandedBranchIds: ReadonlySet<number>;
	onToggleExpand: (branchId: number) => void;
	onEnsureBranchExpanded: (branchId: number) => void;
	canvasContainerRef: RefObject<HTMLDivElement | null>;
}) {
	const branchesQuery = useQuery({
		queryKey: queryKeys.branches(threadId ?? ""),
		queryFn: () => listThreadBranches(threadId!),
		enabled: threadId !== undefined && branchesOverride === undefined,
	});

	const allBranches = branchesOverride ?? branchesQuery.data ?? [];
	const {
		nodes,
		edges,
		layoutKey,
		isMobileLayout,
		activeMobileNodeWidth,
		visibleBranches,
	} = useCanvasGraphLayout(allBranches, activeBranchId, expandedBranchIds);

	const { fitView, getViewport, setCenter } = useReactFlow();
	const updateNodeInternals = useUpdateNodeInternals();
	const overviewFitThreadRef = useRef<string | undefined>(undefined);
	const messageScrollHandlersRef = useRef<Map<number, MessageScrollHandler>>(
		new Map(),
	);
	const [forkClampsByKey, setForkClampsByKey] = useState<
		Map<string, BubbleClamp>
	>(() => new Map());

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
		const map = new Map<number, XYPosition>();
		for (const node of nodes) {
			map.set(node.data.branchId, node.position);
		}
		return map;
	}, [nodes]);

	const mobileWidthOverride = useMemo(
		() => ({
			isMobileLayout,
			activeBranchId,
			activeMobileNodeWidth,
		}),
		[activeBranchId, activeMobileNodeWidth, isMobileLayout],
	);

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

	const handleForkClampsChange = useCallback(
		(branchId: number, clamps: ReadonlyMap<string, BubbleClamp>) => {
			setForkClampsByKey((prev) => {
				const prefix = `${branchId}:`;
				let changed = false;
				const next = new Map<string, BubbleClamp>();

				for (const [key, value] of prev) {
					if (key.startsWith(prefix)) {
						const msgId = key.slice(prefix.length);
						if (!clamps.has(msgId)) {
							changed = true;
						}
					} else {
						next.set(key, value);
					}
				}

				for (const [messageId, clamp] of clamps) {
					const key = forkClampKey(branchId, messageId);
					if (prev.get(key) !== clamp) {
						changed = true;
					}
					next.set(key, clamp);
				}

				return changed ? next : prev;
			});
		},
		[],
	);

	const registerMessageScrollHandler = useCallback(
		(branchId: number, handler: MessageScrollHandler | null) => {
			if (handler === null) {
				messageScrollHandlersRef.current.delete(branchId);
			} else {
				messageScrollHandlersRef.current.set(branchId, handler);
			}
		},
		[],
	);

	const handleScrollToForkSource = useCallback(
		(parentBranchId: number, sourceMessageId: string) => {
			messageScrollHandlersRef.current.get(parentBranchId)?.(sourceMessageId);

			const parentPos =
				resolvedPositions.get(parentBranchId) ??
				fallbackPositions.get(parentBranchId);
			const containerEl = canvasContainerRef.current;
			if (parentPos === undefined || containerEl === null) {
				return;
			}

			const containerRect = containerEl.getBoundingClientRect();
			const viewport = getViewport();
			const dims = resolvedDimensions.get(parentBranchId);
			const parentWidth = dims?.width ?? CHAT_NODE_W;
			const parentHeight = dims?.height ?? CHAT_NODE_H;

			if (
				isNodeOffscreen(
					{
						x: parentPos.x,
						y: parentPos.y,
						width: parentWidth,
						height: parentHeight,
					},
					viewport,
					{ width: containerRect.width, height: containerRect.height },
				)
			) {
				void setCenter(
					parentPos.x + parentWidth / 2,
					parentPos.y + parentHeight / 2,
					{ zoom: viewport.zoom, duration: fitViewDuration },
				);
			}
		},
		[
			canvasContainerRef,
			fallbackPositions,
			fitViewDuration,
			getViewport,
			resolvedDimensions,
			resolvedPositions,
			setCenter,
		],
	);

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

	const displayEdges = useMemo<ChatBranchFlowEdge[]>(
		() =>
			edges.map((edge) => {
				const data = edge.data;
				if (data === undefined) {
					return edge;
				}
				const parentPos = resolvedPositions.get(data.parentBranchId) ??
					fallbackPositions.get(data.parentBranchId) ?? { x: 0, y: 0 };
				const childPos = resolvedPositions.get(data.childBranchId) ??
					fallbackPositions.get(data.childBranchId) ?? { x: 0, y: 0 };
				const parentWidth =
					resolvedDimensions.get(data.parentBranchId)?.width ?? CHAT_NODE_W;
				const childWidth =
					resolvedDimensions.get(data.childBranchId)?.width ?? CHAT_NODE_W;

				const assignment = resolveEdgeHandles(
					{ x: parentPos.x, width: parentWidth },
					{ x: childPos.x, width: childWidth },
					data.sourceMessageId,
				);
				const clamp =
					forkClampsByKey.get(
						forkClampKey(data.parentBranchId, data.sourceMessageId),
					) ?? "visible";

				return {
					...edge,
					type: CHAT_BRANCH_EDGE_TYPE,
					sourceHandle: assignment.sourceHandle,
					targetHandle: assignment.targetHandle,
					markerEnd: {
						type: MarkerType.ArrowClosed,
						width: 16,
						height: 16,
						color: "#94A3B8",
					},
					data: {
						...data,
						sourceSide: assignment.sourceSide,
						targetSide: assignment.targetSide,
						clamp,
					},
				};
			}),
		[
			edges,
			fallbackPositions,
			forkClampsByKey,
			resolvedDimensions,
			resolvedPositions,
		],
	);

	const canvasContextValue = useMemo<ChatCanvasContextValue>(
		() => ({
			threadId,
			activeBranchId,
			pendingFocusBranchId,
			nodeDimensionsByBranchId: resolvedDimensions,
			branches: allBranches,
			childrenByForkMessage,
			onFocusBranch: focusBranch,
			onNavigateToBranch: navigateToBranch,
			onForkSuccess: handleForkSuccess,
			onComposerFocused: handleComposerFocused,
			onToggleExpand,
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
			onToggleExpand,
			pendingFocusBranchId,
			registerMessageScrollHandler,
			resolvedDimensions,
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
					className="w-fit text-[15px] font-semibold text-[#0D9488] underline-offset-2 hover:underline"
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
				<h2 className="font-serif text-[24px] font-semibold leading-[1.2] text-[#0F1419]">
					Your branch map
				</h2>
				<p className="max-w-md text-[15px] font-normal leading-[1.5] text-[#5C6B7A]">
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
					className="h-full min-h-0 flex-1 rounded-[10px] bg-[#F4F5F7] pt-8"
				>
					<Background color="#E2E5EA" gap={24} />
					<CanvasMinimap onBranchSelect={handleMinimapSelect} />
				</ReactFlow>
			</div>
		</ChatCanvasContext.Provider>
	);
}

export function ChatBranchCanvas(props: ChatBranchCanvasProps) {
	const canvasContainerRef = useRef<HTMLDivElement>(null);
	const [expandedBranchIds, setExpandedBranchIds] = useState<Set<number>>(
		() => new Set(),
	);

	const onToggleExpand = useCallback((branchId: number) => {
		setExpandedBranchIds((prev) => {
			const next = new Set(prev);
			if (next.has(branchId)) {
				next.delete(branchId);
			} else {
				next.add(branchId);
			}
			return next;
		});
	}, []);

	const onEnsureBranchExpanded = useCallback((branchId: number) => {
		setExpandedBranchIds((prev) => {
			if (prev.has(branchId)) {
				return prev;
			}
			const next = new Set(prev);
			next.add(branchId);
			return next;
		});
	}, []);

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
						expandedBranchIds={expandedBranchIds}
						onToggleExpand={onToggleExpand}
						onEnsureBranchExpanded={onEnsureBranchExpanded}
						canvasContainerRef={canvasContainerRef}
					/>
				</ReactFlowProvider>
			</TooltipProvider>
		</div>
	);
}
