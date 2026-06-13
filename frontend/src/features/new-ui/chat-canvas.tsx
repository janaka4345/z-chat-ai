import "@xyflow/react/dist/style.css";

import {
  Background,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Node,
  type NodeTypes,
} from "@xyflow/react";
import { useCallback, useEffect, useMemo, useRef } from "react";

import { ChatBranchNode } from "#/features/new-ui/chat-branch-node.tsx";
import { ChatCanvasMinimap } from "#/features/new-ui/chat-canvas-minimap.tsx";
import { FIT_VIEW_DURATION_MS } from "#/features/new-ui/constants.ts";
import { useMockChatStore } from "#/features/new-ui/hooks/use-mock-chat-store.ts";
import { useNewUiBranch } from "#/features/new-ui/hooks/use-new-ui-branch.ts";
import {
  buildBranchDisplaySegments,
  getChildrenByForkMessage,
} from "#/features/new-ui/lib/branch-display.ts";
import {
  CHAT_BRANCH_NODE_TYPE,
  layoutMockBranchGraph,
  type ChatBranchNodeData,
} from "#/features/new-ui/lib/chat-graph-layout.ts";
import { cn } from "#/lib/utils.ts";

function prefersReducedMotion(): boolean {
  if (
    typeof window === "undefined" ||
    typeof window.matchMedia !== "function"
  ) {
    return false;
  }
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function ChatCanvasViewport() {
  const { activeBranchId, setActiveBranchId, hasExplicitBranchParam } =
    useNewUiBranch();
  const { branches, messages, sendMessage } = useMockChatStore();
  const { fitView } = useReactFlow();
  const hasFitOverview = useRef(false);

  const childrenByForkMessage = useMemo(
    () => getChildrenByForkMessage(branches),
    [branches],
  );

  const { nodes, edges } = useMemo(
    () => layoutMockBranchGraph(branches),
    [branches],
  );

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
      props: Parameters<typeof ChatBranchNode>[0],
    ) => (
      <ChatBranchNode
        {...props}
        isActive={props.data.branchId === activeBranchId}
        segments={buildBranchDisplaySegments(
          props.data.branchId,
          branches,
          messages,
        )}
        childrenByForkMessage={childrenByForkMessage}
        branches={branches}
        onSend={(content) => sendMessage(props.data.branchId, content)}
        onNavigateToChild={setActiveBranchId}
      />
    );
    ChatBranchNodeWithHandlers.displayName = "ChatBranchNodeWithHandlers";
    return { [CHAT_BRANCH_NODE_TYPE]: ChatBranchNodeWithHandlers };
  }, [
    activeBranchId,
    branches,
    childrenByForkMessage,
    messages,
    sendMessage,
    setActiveBranchId,
  ]);

  useEffect(() => {
    if (nodes.length === 0) {
      return;
    }

    const duration = prefersReducedMotion() ? 0 : FIT_VIEW_DURATION_MS;

    if (!hasExplicitBranchParam && !hasFitOverview.current) {
      hasFitOverview.current = true;
      void fitView({ padding: 0.15, duration });
      return;
    }

    const nodeId = String(activeBranchId);
    if (!nodes.some((node) => node.id === nodeId)) {
      return;
    }

    void fitView({
      nodes: [{ id: nodeId }],
      padding: 0.2,
      duration,
    });
  }, [activeBranchId, fitView, hasExplicitBranchParam, nodes]);

  const handleNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node<ChatBranchNodeData>) => {
      setActiveBranchId(node.data.branchId);
    },
    [setActiveBranchId],
  );

  const handleMinimapSelect = useCallback(
    (branchId: number) => {
      setActiveBranchId(branchId);
    },
    [setActiveBranchId],
  );

  return (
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
      className="bg-[#F4F5F7]"
    >
      <Background color="#E2E5EA" gap={24} />
      <Controls
        position="bottom-left"
        className="!m-8 rounded-[10px] border border-[#E2E5EA] bg-white shadow-sm"
      />
      <ChatCanvasMinimap onBranchSelect={handleMinimapSelect} />
    </ReactFlow>
  );
}

export function ChatCanvas({ className }: { className?: string }) {
  return (
    <div className={cn("h-full w-full", className)} data-testid="chat-canvas">
      <ReactFlowProvider>
        <ChatCanvasViewport />
      </ReactFlowProvider>
    </div>
  );
}
