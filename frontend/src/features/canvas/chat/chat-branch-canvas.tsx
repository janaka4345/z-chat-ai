import "@xyflow/react/dist/style.css";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
	Background,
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
import {
	type RefObject,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { toast } from "sonner";

import { TooltipProvider } from "#/components/ui/tooltip.tsx";
import { BranchBreadcrumbs } from "#/features/canvas/branch-breadcrumbs.tsx";
import { CanvasMinimap } from "#/features/canvas/canvas-minimap.tsx";
import { ChatBranchNode } from "#/features/canvas/chat/chat-branch-node.tsx";
import {
	ChatCanvasContext,
	type ChatCanvasContextValue,
	type ForkSpawnEvent,
	useChatCanvasContext,
} from "#/features/canvas/chat/chat-canvas-context.tsx";
import { useCanvasGraphLayout } from "#/features/canvas/chat/hooks/use-canvas-graph-layout.ts";
import { useSubtreeDragAndPersist } from "#/features/canvas/chat/hooks/use-subtree-drag-and-persist.ts";
import { getChildrenByForkMessage } from "#/features/canvas/chat/lib/branch-display.ts";
import {
	CHAT_BRANCH_NODE_TYPE,
	type ChatBranchNodeData,
} from "#/features/canvas/chat/lib/chat-graph-layout.ts";
import {
	computeForkSpawnPosition,
	computeTreeAutoArrangeLayout,
	isRectInsideViewport,
	type SpatialRect,
	type SpatialSize,
} from "#/features/canvas/chat/lib/spatial-layout.ts";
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
import {
	type BranchSummary,
	listThreadBranches,
	type MessageSummary,
} from "#/lib/api-client.ts";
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
			<button
				type="button"
				data-testid="auto-arrange-button"
				aria-label="Auto-arrange"
				onClick={onAutoArrange}
				className="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-[6px] border border-[#E2E5EA] bg-white px-2 text-[11px] font-semibold tracking-[0.02em] text-[#5C6B7A] transition-colors hover:border-[#0D9488]/40 hover:bg-[#F4F5F7] hover:text-[#0F1419]"
			>
				<LayoutGridIcon className="size-3 shrink-0" aria-hidden />
				<span>Auto-arrange</span>
			</button>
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
		/>
	);
}
ChatBranchNodeWithContext.displayName = "ChatBranchNodeWithContext";

export const CHAT_CANVAS_NODE_TYPES: NodeTypes = {
	[CHAT_BRANCH_NODE_TYPE]: ChatBranchNodeWithContext,
};

export const CHAT_CANVAS_EDGE_TYPES: EdgeTypes = {};

function ChatBranchCanvasViewport({
	threadId,
	activeBranchId,
	onActiveBranchChange,
	branchesOverride,
	expandedBranchIds,
	onToggleExpand,
	canvasContainerRef,
}: ChatBranchCanvasProps & {
	expandedBranchIds: ReadonlySet<number>;
	onToggleExpand: (branchId: number) => void;
	canvasContainerRef: RefObject<HTMLDivElement | null>;
}) {
	const queryClient = useQueryClient();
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
	const [pendingFocusBranchId, setPendingFocusBranchId] = useState<
		number | null
	>(null);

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

	const handleComposerFocused = useCallback((branchId: number) => {
		setPendingFocusBranchId((current) =>
			current === branchId ? null : current,
		);
	}, []);

	const handleForkSuccess = useCallback(
		({ branch, parentBranchId, sourceMessageOffsetY }: ForkSpawnEvent) => {
			const parentPos = resolvedPositions.get(parentBranchId) ??
				fallbackPositions.get(parentBranchId) ?? { x: 0, y: 0 };
			const parentDims = resolvedDimensions.get(parentBranchId);
			const parentRect: SpatialRect = {
				x: parentPos.x,
				y: parentPos.y,
				width: parentDims?.width ?? CHAT_NODE_W,
				height: parentDims?.height ?? CHAT_NODE_H,
			};

			const existingRects: SpatialRect[] = visibleBranches.map((visible) => {
				const pos = resolvedPositions.get(visible.id) ??
					fallbackPositions.get(visible.id) ?? { x: 0, y: 0 };
				const dims = resolvedDimensions.get(visible.id);
				return {
					x: pos.x,
					y: pos.y,
					width: dims?.width ?? CHAT_NODE_W,
					height: dims?.height ?? CHAT_NODE_H,
				};
			});

			const spawnPos = computeForkSpawnPosition({
				parentRect,
				childSize: { width: CHAT_NODE_W, height: CHAT_NODE_H },
				sourceMessageOffsetY,
				existingRects,
			});

			applyBatchPositions(new Map([[branch.id, spawnPos]]), {
				immediate: true,
				upsertBranch: branch,
			});
			setPendingFocusBranchId(branch.id);
			focusBranch(branch.id);

			const containerEl = canvasContainerRef.current;
			if (containerEl !== null) {
				const containerRect = containerEl.getBoundingClientRect();
				if (containerRect.width > 0 && containerRect.height > 0) {
					const viewport = getViewport();
					const spawnedRect: SpatialRect = {
						x: spawnPos.x,
						y: spawnPos.y,
						width: CHAT_NODE_W,
						height: CHAT_NODE_H,
					};
					if (
						!isRectInsideViewport(spawnedRect, viewport, {
							width: containerRect.width,
							height: containerRect.height,
						})
					) {
						void setCenter(
							spawnPos.x + CHAT_NODE_W / 2,
							spawnPos.y + CHAT_NODE_H / 2,
							{
								zoom: viewport.zoom,
								duration: fitViewDuration,
							},
						);
					}
				}
			}
		},
		[
			applyBatchPositions,
			canvasContainerRef,
			fallbackPositions,
			fitViewDuration,
			focusBranch,
			getViewport,
			resolvedDimensions,
			resolvedPositions,
			setCenter,
			visibleBranches,
		],
	);

	const handleAutoArrange = useCallback(() => {
		if (visibleBranches.length === 0) {
			return;
		}

		const previousPositions = new Map<number, XYPosition>();
		const dimensionsByBranchId = new Map<number, SpatialSize>();
		const sourceMessageOrderByParent = new Map<
			number,
			ReadonlyMap<string, number>
		>();

		for (const branch of visibleBranches) {
			const currentPos = resolvedPositions.get(branch.id) ??
				fallbackPositions.get(branch.id) ?? { x: 0, y: 0 };
			previousPositions.set(branch.id, { ...currentPos });

			const dims = resolvedDimensions.get(branch.id);
			dimensionsByBranchId.set(branch.id, {
				width: dims?.width ?? CHAT_NODE_W,
				height: dims?.height ?? CHAT_NODE_H,
			});

			const cachedMessages = queryClient.getQueryData<MessageSummary[]>(
				queryKeys.messages(branch.id),
			);
			if (cachedMessages !== undefined && cachedMessages.length > 0) {
				const orderMap = new Map<string, number>();
				cachedMessages.forEach((msg, index) => {
					orderMap.set(msg.id, index);
				});
				sourceMessageOrderByParent.set(branch.id, orderMap);
			}
		}

		const arrangedPositions = computeTreeAutoArrangeLayout(visibleBranches, {
			dimensionsByBranchId,
			sourceMessageOrderByParent,
		});

		applyBatchPositions(arrangedPositions, { immediate: true });

		toast.success("Canvas auto-arranged", {
			action: {
				label: "Undo",
				onClick: () => {
					applyBatchPositions(previousPositions, { immediate: true });
				},
			},
		});
	}, [
		applyBatchPositions,
		fallbackPositions,
		queryClient,
		resolvedDimensions,
		resolvedPositions,
		visibleBranches,
	]);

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
			onFocusBranch: focusBranch,
			onNavigateToBranch: navigateToBranch,
			onForkSuccess: handleForkSuccess,
			onComposerFocused: handleComposerFocused,
			onToggleExpand,
			onNodeResize,
			onNodeResizeEnd,
		}),
		[
			activeBranchId,
			allBranches,
			childrenByForkMessage,
			focusBranch,
			handleComposerFocused,
			handleForkSuccess,
			navigateToBranch,
			onNodeResize,
			onNodeResizeEnd,
			onToggleExpand,
			pendingFocusBranchId,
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
					edges={edges}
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
						canvasContainerRef={canvasContainerRef}
					/>
				</ReactFlowProvider>
			</TooltipProvider>
		</div>
	);
}
