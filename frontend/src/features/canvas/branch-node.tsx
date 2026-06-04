import { Handle, Position, type NodeProps } from '@xyflow/react'
import { ChevronRightIcon } from 'lucide-react'
import { memo, type MouseEvent } from 'react'

import type { BranchNodeData } from '#/features/canvas/lib/graph-layout.ts'
import { cn } from '#/lib/utils.ts'

export type BranchNodeExtraProps = {
  isActive?: boolean
  onToggleExpand?: (branchId: number) => void
}

function BranchNodeComponent({
  data,
  isActive = false,
  onToggleExpand,
}: NodeProps & { data: BranchNodeData } & BranchNodeExtraProps) {
  const handleExpandClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation()
    onToggleExpand?.(data.branchId)
  }

  return (
    <div
      data-testid="branch-node"
      tabIndex={isActive ? 0 : -1}
      className={cn(
        'relative flex w-[220px] flex-col gap-1 rounded-[10px] border border-[#E2E5EA] bg-white px-4 py-3 shadow-sm',
        isActive &&
          'ring-2 ring-[#0D9488] ring-offset-2 ring-offset-[#F4F5F7] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]',
      )}
    >
      <Handle type="target" position={Position.Left} className="!bg-[#94A3B8]" />
      <p className="truncate font-serif text-[24px] font-semibold leading-[1.2] text-[#0F1419]">
        {data.title}
      </p>
      <p className="truncate font-mono text-[15px] font-normal tabular-nums leading-[1.5] text-[#5C6B7A]">
        {data.path}
      </p>
      {data.hasCollapsedChildren ? (
        <button
          type="button"
          className="absolute right-2 top-2 flex min-h-11 min-w-11 items-center justify-center rounded-md text-[#5C6B7A] hover:bg-[#F4F5F7] hover:text-[#0F1419]"
          aria-label="Expand nested branches"
          onClick={handleExpandClick}
        >
          <ChevronRightIcon className="size-4" aria-hidden />
        </button>
      ) : null}
      <Handle type="source" position={Position.Right} className="!bg-[#94A3B8]" />
    </div>
  )
}

export const BranchNode = memo(BranchNodeComponent)
BranchNode.displayName = 'BranchNode'
