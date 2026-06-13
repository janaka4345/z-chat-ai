import '@xyflow/react/dist/style.css'

import {
  Background,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Node,
  type NodeProps,
  type NodeTypes,
} from '@xyflow/react'
import { useQuery } from '@tanstack/react-query'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { ChatBranchNode } from '#/features/canvas/chat/chat-branch-node.tsx'
import { getChildrenByForkMessage } from '#/features/canvas/chat/lib/branch-display.ts'
import {
  CHAT_BRANCH_NODE_TYPE,
  layoutVisibleChatBranchGraph,
  type ChatBranchNodeData,
} from '#/features/canvas/chat/lib/chat-graph-layout.ts'
import { CanvasMinimap } from '#/features/canvas/canvas-minimap.tsx'
import { FIT_VIEW_DURATION_MS } from '#/features/canvas/constants.ts'
import {
  useActiveBranchAncestorPrefetch,
  useBranchMessageSegments,
} from '#/features/canvas/hooks/use-branch-message-segments.ts'
import { filterBranchesForCollapse } from '#/features/canvas/lib/depth-collapse.ts'
import { listThreadBranches, type BranchSummary } from '#/lib/api-client.ts'
import { queryKeys } from '#/lib/query-keys.ts'
import { cn } from '#/lib/utils.ts'

export type ChatBranchCanvasProps = {
  threadId?: string
  activeBranchId?: number
  onActiveBranchChange: (branchId: number) => void
  branchesOverride?: readonly BranchSummary[]
  className?: string
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

type ChatBranchNodeWithSegmentsProps = NodeProps & {
  data: ChatBranchNodeData
  threadId?: string
  activeBranchId?: number
  branches: readonly BranchSummary[]
  childrenByForkMessage: Map<string, number[]>
  onNavigateToChild: (branchId: number) => void
}

function ChatBranchNodeWithSegments({
  threadId,
  activeBranchId,
  branches,
  childrenByForkMessage,
  onNavigateToChild,
  ...props
}: ChatBranchNodeWithSegmentsProps) {
  const { segments, isLoading, isError, refetch } = useBranchMessageSegments({
    threadId,
    branchId: props.data.branchId,
    branches,
    activeBranchId,
    enabled: true,
  })

  return (
    <ChatBranchNode
      {...props}
      isActive={props.data.branchId === activeBranchId}
      segments={segments}
      isLoadingMessages={isLoading}
      isMessagesError={isError}
      onRetryMessages={refetch}
      childrenByForkMessage={childrenByForkMessage}
      branches={branches}
      onNavigateToChild={onNavigateToChild}
    />
  )
}
ChatBranchNodeWithSegments.displayName = 'ChatBranchNodeWithSegments'

function topologyKey(
  branches: readonly BranchSummary[],
  expandedBranchIds: ReadonlySet<number>,
): string {
  const ids = branches.map((branch) => branch.id).sort((a, b) => a - b).join(',')
  const expanded = [...expandedBranchIds].sort((a, b) => a - b).join(',')
  return `${ids}|${expanded}`
}

function ChatBranchCanvasViewport({
  threadId,
  activeBranchId,
  onActiveBranchChange,
  branchesOverride,
  expandedBranchIds,
  onToggleExpand: _onToggleExpand,
}: ChatBranchCanvasProps & {
  expandedBranchIds: ReadonlySet<number>
  onToggleExpand: (branchId: number) => void
}) {
  const branchesQuery = useQuery({
    queryKey: queryKeys.branches(threadId ?? ''),
    queryFn: () => listThreadBranches(threadId!),
    enabled: threadId !== undefined && branchesOverride === undefined,
  })

  const allBranches = branchesOverride ?? branchesQuery.data ?? []

  const layoutKey = useMemo(
    () => topologyKey(allBranches, expandedBranchIds),
    [allBranches, expandedBranchIds],
  )

  const visibleBranches = useMemo(
    () => filterBranchesForCollapse(allBranches, expandedBranchIds),
    [allBranches, expandedBranchIds],
  )

  const { nodes, edges } = useMemo(() => {
    if (visibleBranches.length === 0) {
      return { nodes: [], edges: [] }
    }
    return layoutVisibleChatBranchGraph(visibleBranches)
  }, [layoutKey, visibleBranches])

  const { fitView } = useReactFlow()
  const overviewFitThreadRef = useRef<string | undefined>(undefined)

  const childrenByForkMessage = useMemo(
    () => getChildrenByForkMessage(allBranches),
    [allBranches],
  )

  useActiveBranchAncestorPrefetch(activeBranchId, allBranches)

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
      props: NodeProps & { data: ChatBranchNodeData },
    ) => (
      <ChatBranchNodeWithSegments
        {...props}
        threadId={threadId}
        activeBranchId={activeBranchId}
        branches={allBranches}
        childrenByForkMessage={childrenByForkMessage}
        onNavigateToChild={onActiveBranchChange}
      />
    )
    ChatBranchNodeWithHandlers.displayName = 'ChatBranchNodeWithHandlers'
    return { [CHAT_BRANCH_NODE_TYPE]: ChatBranchNodeWithHandlers }
  }, [
    activeBranchId,
    allBranches,
    childrenByForkMessage,
    onActiveBranchChange,
    threadId,
  ])

  useEffect(() => {
    if (nodes.length === 0 || threadId === undefined) {
      return
    }

    const duration = prefersReducedMotion() ? 0 : FIT_VIEW_DURATION_MS

    if (overviewFitThreadRef.current !== threadId) {
      overviewFitThreadRef.current = threadId
      void fitView({ padding: 0.2, duration })
      return
    }

    if (activeBranchId === undefined) {
      return
    }

    const nodeId = String(activeBranchId)
    if (!nodes.some((node) => node.id === nodeId)) {
      return
    }

    void fitView({
      nodes: [{ id: nodeId }],
      padding: 0.25,
      duration,
    })
  }, [activeBranchId, fitView, nodes, threadId])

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

  if (branchesOverride === undefined && branchesQuery.isLoading) {
    return (
      <p className="text-[15px] font-normal leading-[1.5] text-[#5C6B7A]">
        Loading branch map…
      </p>
    )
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
    )
  }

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
  const [expandedBranchIds, setExpandedBranchIds] = useState<Set<number>>(
    () => new Set(),
  )

  const onToggleExpand = useCallback((branchId: number) => {
    setExpandedBranchIds((prev) => {
      const next = new Set(prev)
      if (next.has(branchId)) {
        next.delete(branchId)
      } else {
        next.add(branchId)
      }
      return next
    })
  }, [])

  return (
    <div
      className={cn('h-full min-h-[320px] w-full', props.className)}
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
  )
}
