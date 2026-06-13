import '@xyflow/react/dist/style.css'

import {
  Background,
  ReactFlow,
  ReactFlowProvider,
  type Node,
  type NodeTypes,
} from '@xyflow/react'
import { useCallback, useMemo } from 'react'

import { ChatBranchNode } from '#/features/canvas/chat/chat-branch-node.tsx'
import { getChildrenByForkMessage } from '#/features/canvas/chat/lib/branch-display.ts'
import {
  CHAT_BRANCH_NODE_TYPE,
  layoutVisibleChatBranchGraph,
  type ChatBranchNodeData,
} from '#/features/canvas/chat/lib/chat-graph-layout.ts'
import { CanvasMinimap } from '#/features/canvas/canvas-minimap.tsx'
import type { BranchSummary } from '#/lib/api-client.ts'
import { cn } from '#/lib/utils.ts'

export type ChatBranchCanvasProps = {
  threadId?: string
  activeBranchId?: number
  onActiveBranchChange: (branchId: number) => void
  branchesOverride?: readonly BranchSummary[]
  className?: string
}

function ChatBranchCanvasViewport({
  activeBranchId,
  onActiveBranchChange,
  branches,
  expandedBranchIds: _expandedBranchIds,
}: ChatBranchCanvasProps & {
  branches: readonly BranchSummary[]
  expandedBranchIds: ReadonlySet<number>
}) {
  const { nodes, edges } = useMemo(() => {
    if (branches.length === 0) {
      return { nodes: [], edges: [] }
    }
    return layoutVisibleChatBranchGraph(branches)
  }, [branches])

  const childrenByForkMessage = useMemo(
    () => getChildrenByForkMessage(branches),
    [branches],
  )

  const displayNodes = useMemo(
    () =>
      nodes.map((node) => ({
        ...node,
        selected: node.data.branchId === activeBranchId,
      })),
    [nodes, activeBranchId],
  )

  const nodeTypes = useMemo<NodeTypes>(() => {
    const ChatBranchNodeWithHandlers = (
      props: Parameters<typeof ChatBranchNode>[0],
    ) => (
      <ChatBranchNode
        {...props}
        isActive={props.data.branchId === activeBranchId}
        segments={[]}
        childrenByForkMessage={childrenByForkMessage}
        branches={branches}
        onNavigateToChild={onActiveBranchChange}
      />
    )
    ChatBranchNodeWithHandlers.displayName = 'ChatBranchNodeWithHandlers'
    return { [CHAT_BRANCH_NODE_TYPE]: ChatBranchNodeWithHandlers }
  }, [activeBranchId, branches, childrenByForkMessage, onActiveBranchChange])

  const handleNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node<ChatBranchNodeData>) => {
      onActiveBranchChange(node.data.branchId)
    },
    [onActiveBranchChange],
  )

  const handleMinimapSelect = useCallback(
    (branchId: number) => {
      onActiveBranchChange(branchId)
    },
    [onActiveBranchChange],
  )

  if (displayNodes.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 text-center">
        <h2 className="font-serif text-[24px] font-semibold leading-[1.2] text-[#0F1419]">
          Your branch map
        </h2>
        <p className="max-w-md text-[15px] font-normal leading-[1.5] text-[#5C6B7A]">
          Fork any assistant reply to explore a detour. Chat nodes appear here as
          you branch.
        </p>
      </div>
    )
  }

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
      className="rounded-[10px] bg-[#F4F5F7]"
    >
      <Background color="#E2E5EA" gap={24} />
      <CanvasMinimap onBranchSelect={handleMinimapSelect} />
    </ReactFlow>
  )
}

export function ChatBranchCanvas(props: ChatBranchCanvasProps) {
  const branches = props.branchesOverride ?? []

  return (
    <div
      className={cn('h-full min-h-[320px] w-full', props.className)}
      data-testid="chat-branch-canvas"
    >
      <ReactFlowProvider>
        <ChatBranchCanvasViewport
          {...props}
          branches={branches}
          expandedBranchIds={new Set()}
        />
      </ReactFlowProvider>
    </div>
  )
}
