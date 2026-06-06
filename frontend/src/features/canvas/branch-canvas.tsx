import '@xyflow/react/dist/style.css'

import {
  Background,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
  type Node,
  type NodeTypes,
} from '@xyflow/react'
import { useCallback, useEffect, useMemo, useState } from 'react'

import { BranchNode } from '#/features/canvas/branch-node.tsx'
import { CanvasMinimap } from '#/features/canvas/canvas-minimap.tsx'
import { FIT_VIEW_DURATION_MS } from '#/features/canvas/constants.ts'
import { useBranchGraph } from '#/features/canvas/hooks/use-branch-graph.ts'
import {
  BRANCH_NODE_TYPE,
  type BranchNodeData,
} from '#/features/canvas/lib/graph-layout.ts'
import type { BranchSummary } from '#/lib/api-client.ts'
import { cn } from '#/lib/utils.ts'

export type BranchCanvasProps = {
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

function BranchCanvasViewport({
  threadId,
  activeBranchId,
  onActiveBranchChange,
  branchesOverride,
  expandedBranchIds,
  onToggleExpand,
}: BranchCanvasProps & {
  expandedBranchIds: ReadonlySet<number>
  onToggleExpand: (branchId: number) => void
}) {
  const { nodes, edges, isLoading, isError, refetch } = useBranchGraph(
    threadId,
    expandedBranchIds,
    { branchesOverride },
  )
  const { fitView } = useReactFlow()

  const displayNodes = useMemo(
    () =>
      nodes.map((node) => ({
        ...node,
        selected: node.data.branchId === activeBranchId,
      })),
    [nodes, activeBranchId],
  )

  const nodeTypes = useMemo<NodeTypes>(() => {
    const BranchNodeWithHandlers = (
      props: Parameters<typeof BranchNode>[0],
    ) => (
      <BranchNode
        {...props}
        isActive={props.data.branchId === activeBranchId}
        onToggleExpand={onToggleExpand}
      />
    )
    BranchNodeWithHandlers.displayName = 'BranchNodeWithHandlers'
    return { [BRANCH_NODE_TYPE]: BranchNodeWithHandlers }
  }, [activeBranchId, onToggleExpand])

  useEffect(() => {
    if (activeBranchId === undefined) {
      return
    }
    const nodeId = String(activeBranchId)
    if (!nodes.some((node) => node.id === nodeId)) {
      return
    }
    void fitView({
      nodes: [{ id: nodeId }],
      duration: prefersReducedMotion() ? 0 : FIT_VIEW_DURATION_MS,
      padding: 0.2,
    })
  }, [activeBranchId, fitView, nodes])

  const handleNodeClick = useCallback(
    (_event: React.MouseEvent, node: Node<BranchNodeData>) => {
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

  if (isLoading) {
    return (
      <p className="text-[15px] font-normal leading-[1.5] text-[#5C6B7A]">
        Loading branch map…
      </p>
    )
  }

  if (isError) {
    return (
      <div className="flex flex-col gap-2">
        <p className="text-[15px] font-normal leading-[1.5] text-[#5C6B7A]">
          Couldn&apos;t load branch map
        </p>
        <button
          type="button"
          className="w-fit text-[15px] font-semibold text-[#0D9488] underline-offset-2 hover:underline"
          onClick={() => void refetch()}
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
          Fork any assistant reply to explore a detour. Nodes appear here as you
          branch.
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

export function BranchCanvas(props: BranchCanvasProps) {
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
      data-testid="branch-canvas"
    >
      <ReactFlowProvider>
        <BranchCanvasViewport
          {...props}
          expandedBranchIds={expandedBranchIds}
          onToggleExpand={onToggleExpand}
        />
      </ReactFlowProvider>
    </div>
  )
}
