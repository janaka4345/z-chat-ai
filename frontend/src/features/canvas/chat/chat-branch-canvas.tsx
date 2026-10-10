import "@xyflow/react/dist/style.css";

import {
  Background,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  useUpdateNodeInternals,
  type Node,
  type NodeProps,
  type NodeTypes,
} from "@xyflow/react";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { BranchBreadcrumbs } from "#/features/canvas/branch-breadcrumbs.tsx";
import { ChatBranchNode } from "#/features/canvas/chat/chat-branch-node.tsx";
import { getChildrenByForkMessage } from "#/features/canvas/chat/lib/branch-display.ts";
import {
  CHAT_BRANCH_NODE_TYPE,
  layoutVisibleChatBranchGraph,
  type ChatBranchNodeData,
  type ChatBranchNodeDimensionMap,
} from "#/features/canvas/chat/lib/chat-graph-layout.ts";
import { CanvasMinimap } from "#/features/canvas/canvas-minimap.tsx";
import {
  CHAT_NODE_H,
  CHAT_NODE_W,
  FIT_VIEW_DURATION_MS,
} from "#/features/canvas/constants.ts";
import {
  useActiveBranchAncestorPrefetch,
  useBranchMessageSegments,
} from "#/features/canvas/hooks/use-branch-message-segments.ts";
import {
  computeActiveMobileNodeWidth,
  useMobileChatLayout,
} from "#/features/canvas/hooks/use-mobile-chat-layout.ts";
import type { useActiveBranch } from "#/features/canvas/hooks/use-active-branch.ts";
import { filterBranchesForCollapse } from "#/features/canvas/lib/depth-collapse.ts";
import { registerCanvasFitView } from "#/features/canvas/lib/branch-navigation.ts";
import { listThreadBranches, type BranchSummary } from "#/lib/api-client.ts";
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
};

function CanvasBreadcrumbOverlay({
  branches,
  activeBranchId,
  onSelectBranch,
}: CanvasBreadcrumbOverlayProps) {
  return (
    <div
      className="pointer-events-auto absolute inset-x-0 top-0 z-20 flex h-8 items-center border-b border-[#E2E5EA] bg-[#FFFFFF] px-3"
      data-testid="canvas-breadcrumb-overlay"
    >
      <BranchBreadcrumbs
        branches={branches}
        activeBranchId={activeBranchId}
        onSelectBranch={onSelectBranch}
      />
    </div>
  );
}

type ChatBranchNodeWithSegmentsProps = NodeProps & {
  data: ChatBranchNodeData;
  threadId?: string;
  activeBranchId?: number;
  nodeWidth?: number;
  branches: readonly BranchSummary[];
  childrenByForkMessage: Map<string, number[]>;
  onNavigateToChild: (branchId: number) => void;
  setActiveBranchId: ReturnType<typeof useActiveBranch>["setActiveBranchId"];
  onForkSuccess: (childBranchId: number) => void;
  onToggleExpand: (branchId: number) => void;
};

function ChatBranchNodeWithSegments({
  threadId,
  activeBranchId,
  nodeWidth,
  branches,
  childrenByForkMessage,
  onNavigateToChild,
  setActiveBranchId,
  onForkSuccess,
  onToggleExpand,
  ...props
}: ChatBranchNodeWithSegmentsProps) {
  const { segments, isLoading, isError, refetch } = useBranchMessageSegments({
    threadId,
    branchId: props.data.branchId,
    branches,
    activeBranchId,
    enabled: true,
  });

  return (
    <ChatBranchNode
      {...props}
      isActive={props.data.branchId === activeBranchId}
      nodeWidth={nodeWidth}
      threadId={threadId}
      segments={segments}
      isLoadingMessages={isLoading}
      isMessagesError={isError}
      onRetryMessages={refetch}
      childrenByForkMessage={childrenByForkMessage}
      branches={branches}
      setActiveBranchId={setActiveBranchId}
      onNavigateToChild={onNavigateToChild}
      onForkSuccess={onForkSuccess}
      onToggleExpand={onToggleExpand}
    />
  );
}
ChatBranchNodeWithSegments.displayName = "ChatBranchNodeWithSegments";

function topologyKey(
  branches: readonly BranchSummary[],
  expandedBranchIds: ReadonlySet<number>,
): string {
  const ids = branches
    .map((branch) => branch.id)
    .sort((a, b) => a - b)
    .join(",");
  const expanded = [...expandedBranchIds].sort((a, b) => a - b).join(",");
  return `${ids}|${expanded}`;
}

function ChatBranchCanvasViewport({
  threadId,
  activeBranchId,
  onActiveBranchChange,
  branchesOverride,
  expandedBranchIds,
  onToggleExpand,
}: ChatBranchCanvasProps & {
  expandedBranchIds: ReadonlySet<number>;
  onToggleExpand: (branchId: number) => void;
}) {
  const branchesQuery = useQuery({
    queryKey: queryKeys.branches(threadId ?? ""),
    queryFn: () => listThreadBranches(threadId!),
    enabled: threadId !== undefined && branchesOverride === undefined,
  });

  const allBranches = branchesOverride ?? branchesQuery.data ?? [];
  const isMobileLayout = useMobileChatLayout();
  const [viewportWidth, setViewportWidth] = useState(
    typeof window !== "undefined" ? window.innerWidth : 1024,
  );

  useEffect(() => {
    const update = () => {
      setViewportWidth(window.innerWidth);
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  const activeMobileNodeWidth = useMemo(
    () => computeActiveMobileNodeWidth(viewportWidth),
    [viewportWidth],
  );

  const layoutKey = useMemo(
    () =>
      `${topologyKey(allBranches, expandedBranchIds)}|${isMobileLayout ? (activeBranchId ?? "none") : "desktop"}|${isMobileLayout ? activeMobileNodeWidth : CHAT_NODE_W}`,
    [
      activeBranchId,
      activeMobileNodeWidth,
      allBranches,
      expandedBranchIds,
      isMobileLayout,
    ],
  );

  const visibleBranches = useMemo(
    () => filterBranchesForCollapse(allBranches, expandedBranchIds),
    [allBranches, expandedBranchIds],
  );

  const nodeDimensions = useMemo((): ChatBranchNodeDimensionMap | undefined => {
    if (!isMobileLayout || activeBranchId === undefined) {
      return undefined;
    }

    const map = new Map<string, { width: number; height: number }>();
    for (const branch of visibleBranches) {
      const width =
        branch.id === activeBranchId ? activeMobileNodeWidth : CHAT_NODE_W;
      map.set(String(branch.id), { width, height: CHAT_NODE_H });
    }
    return map;
  }, [activeBranchId, activeMobileNodeWidth, isMobileLayout, visibleBranches]);

  const { nodes, edges } = useMemo(() => {
    if (visibleBranches.length === 0) {
      return { nodes: [], edges: [] };
    }
    return layoutVisibleChatBranchGraph(visibleBranches, nodeDimensions, {
      allBranches,
      expandedBranchIds,
    });
  }, [
    allBranches,
    expandedBranchIds,
    layoutKey,
    nodeDimensions,
    visibleBranches,
  ]);

  const { fitView } = useReactFlow();
  const updateNodeInternals = useUpdateNodeInternals();
  const overviewFitThreadRef = useRef<string | undefined>(undefined);
  const prevActiveBranchIdRef = useRef<number | undefined>(undefined);
  const prevLayoutKeyRef = useRef<string | undefined>(undefined);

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

  const navigateToBranch = useCallback(
    (branchId: number) => {
      onActiveBranchChange(branchId);
    },
    [onActiveBranchChange],
  );

  useEffect(() => {
    return registerCanvasFitView(fitViewToBranch);
  }, [fitViewToBranch]);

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

  const nodeWidthsByBranchId = useMemo(() => {
    const widths = new Map<number, number>();
    for (const branch of visibleBranches) {
      const width =
        isMobileLayout && branch.id === activeBranchId
          ? activeMobileNodeWidth
          : CHAT_NODE_W;
      widths.set(branch.id, width);
    }
    return widths;
  }, [activeBranchId, activeMobileNodeWidth, isMobileLayout, visibleBranches]);

  const displayNodes = useMemo(
    () =>
      nodes.map((node) => ({
        ...node,
        selected: node.data.branchId === activeBranchId,
      })),
    [nodes, activeBranchId],
  );

  const nodeTypes = useMemo<NodeTypes>(() => {
    const ChatBranchNodeWithHandlers = (
      props: NodeProps & { data: ChatBranchNodeData },
    ) => (
      <ChatBranchNodeWithSegments
        {...props}
        threadId={threadId}
        activeBranchId={activeBranchId}
        nodeWidth={nodeWidthsByBranchId.get(props.data.branchId) ?? CHAT_NODE_W}
        branches={allBranches}
        childrenByForkMessage={childrenByForkMessage}
        onNavigateToChild={navigateToBranch}
        setActiveBranchId={(id) => {
          if (id !== undefined) {
            navigateToBranch(id);
          }
        }}
        onForkSuccess={navigateToBranch}
        onToggleExpand={onToggleExpand}
      />
    );
    ChatBranchNodeWithHandlers.displayName = "ChatBranchNodeWithHandlers";
    return { [CHAT_BRANCH_NODE_TYPE]: ChatBranchNodeWithHandlers };
  }, [
    activeBranchId,
    allBranches,
    childrenByForkMessage,
    fitViewToBranch,
    navigateToBranch,
    nodeWidthsByBranchId,
    onToggleExpand,
    threadId,
  ]);

  useEffect(() => {
    if (nodes.length === 0 || threadId === undefined) {
      return;
    }

    if (overviewFitThreadRef.current !== threadId) {
      overviewFitThreadRef.current = threadId;
      prevActiveBranchIdRef.current = undefined;
      prevLayoutKeyRef.current = undefined;
      scheduleFitView(() => {
        void fitView({ padding: 0.2, duration: fitViewDuration });
      });
    }
  }, [fitView, fitViewDuration, nodes.length, threadId]);

  useEffect(() => {
    if (
      nodes.length === 0 ||
      threadId === undefined ||
      activeBranchId === undefined ||
      overviewFitThreadRef.current !== threadId
    ) {
      return;
    }

    if (prevActiveBranchIdRef.current === undefined) {
      prevActiveBranchIdRef.current = activeBranchId;
      prevLayoutKeyRef.current = layoutKey;
      return;
    }

    const branchChanged = prevActiveBranchIdRef.current !== activeBranchId;
    const layoutChanged = prevLayoutKeyRef.current !== layoutKey;
    prevActiveBranchIdRef.current = activeBranchId;
    prevLayoutKeyRef.current = layoutKey;

    if (!branchChanged && !layoutChanged) {
      return;
    }

    fitViewToBranch(activeBranchId);
  }, [activeBranchId, fitViewToBranch, layoutKey, nodes.length, threadId]);

  const handleNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node<ChatBranchNodeData>) => {
      navigateToBranch(node.data.branchId);
    },
    [navigateToBranch],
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
    <div className="relative flex h-full min-h-0 flex-1 flex-col">
      <CanvasBreadcrumbOverlay
        branches={allBranches}
        activeBranchId={activeBranchId}
        onSelectBranch={navigateToBranch}
      />
      <ReactFlow
        nodes={displayNodes}
        edges={edges}
        nodeTypes={nodeTypes}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable
        onlyRenderVisibleElements
        onNodeClick={handleNodeClick}
        proOptions={{ hideAttribution: true }}
        className="h-full min-h-0 flex-1 rounded-[10px] bg-[#F4F5F7] pt-8"
      >
        <Background color="#E2E5EA" gap={24} />
        <CanvasMinimap onBranchSelect={handleMinimapSelect} />
      </ReactFlow>
    </div>
  );
}

export function ChatBranchCanvas(props: ChatBranchCanvasProps) {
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
      className={cn("h-full min-h-[320px] w-full", props.className)}
      data-testid="chat-branch-canvas"
    >
      <ReactFlowProvider>
        <ChatBranchCanvasViewport
          {...props}
          expandedBranchIds={expandedBranchIds}
          onToggleExpand={onToggleExpand}
        />
      </ReactFlowProvider>
    </div>
  );
}
