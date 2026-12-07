import { Handle, Position } from "@xyflow/react";
import {
	ChevronRightIcon,
	GitForkIcon,
	GripHorizontalIcon,
} from "lucide-react";
import type { MouseEvent } from "react";

import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "#/components/ui/tooltip.tsx";
import type { ForkOriginInfo } from "#/features/canvas/chat/lib/branch-display.ts";
import { headerTargetHandleId } from "#/features/canvas/chat/lib/edge-routing.ts";
import { CHAT_WINDOW_DRAG_HANDLE_CLASS } from "#/features/canvas/constants.ts";
import { MergeBackSection } from "#/features/canvas/merge-back-section.tsx";
import { cn } from "#/lib/utils.ts";

function ForkOriginChip({ forkOrigin }: { forkOrigin: ForkOriginInfo }) {
	const fullTitle =
		forkOrigin.sourceSnippet !== null
			? `Forked from ${forkOrigin.parentTitle}: ${forkOrigin.sourceSnippet}`
			: `Forked from ${forkOrigin.parentTitle}`;

	return (
		<div
			data-testid="fork-origin-chip"
			title={fullTitle}
			className="mt-1.5 inline-flex max-w-full items-center gap-1.5 rounded-[6px] border border-[#E2E5EA] bg-[#F4F5F7] px-2 py-0.5 text-[11px] leading-[1.4] text-[#5C6B7A]"
		>
			<GitForkIcon className="size-3 shrink-0 text-[#0D9488]" aria-hidden />
			<span className="shrink-0 font-mono font-semibold text-[#0F1419]">
				{forkOrigin.parentTitle}
			</span>
			{forkOrigin.sourceSnippet !== null ? (
				<span className="truncate">· {forkOrigin.sourceSnippet}</span>
			) : null}
		</div>
	);
}

export type ChatBranchHeaderProps = {
	branchId: number;
	title: string;
	path: string;
	forkOrigin: ForkOriginInfo | null;
	hasCollapsedChildren: boolean;
	showMergeBack: boolean;
	parentBranchId: number | null;
	threadId?: string;
	streamLocked: boolean;
	onExpandClick: (event: MouseEvent<HTMLButtonElement>) => void;
	onMerged: (parentBranchId: number) => void;
};

export function ChatBranchHeader({
	branchId,
	title,
	path,
	forkOrigin,
	hasCollapsedChildren,
	showMergeBack,
	parentBranchId,
	threadId,
	streamLocked,
	onExpandClick,
	onMerged,
}: ChatBranchHeaderProps) {
	return (
		<header
			data-testid="chat-branch-header"
			className={cn(
				CHAT_WINDOW_DRAG_HANDLE_CLASS,
				"relative shrink-0 cursor-grab select-none border-b border-[#E2E5EA] px-4 py-3 active:cursor-grabbing",
			)}
		>
			<Handle
				type="target"
				id={headerTargetHandleId("left")}
				position={Position.Left}
				className="!-left-1 !size-2 !border-[#94A3B8] !bg-[#94A3B8] opacity-0"
			/>
			<Handle
				type="target"
				id={headerTargetHandleId("right")}
				position={Position.Right}
				className="!-right-1 !size-2 !border-[#94A3B8] !bg-[#94A3B8] opacity-0"
			/>
			<Tooltip>
				<TooltipTrigger
					render={
						<div
							data-testid="chat-window-drag-handle"
							tabIndex={0}
							className={cn(
								CHAT_WINDOW_DRAG_HANDLE_CLASS,
								"flex items-start gap-2 rounded-sm pr-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]",
							)}
						>
							<GripHorizontalIcon
								className="mt-1 size-4 shrink-0 text-[#5C6B7A]"
								aria-hidden
							/>
							<div className="min-w-0 flex-1">
								<p className="truncate font-serif text-[18px] font-semibold leading-[1.25] text-[#0F1419]">
									{title}
								</p>
								<p className="truncate font-mono text-[12px] font-normal tabular-nums leading-[1.4] text-[#5C6B7A]">
									{path}
								</p>
							</div>
						</div>
					}
				/>
				<TooltipContent side="top" role="tooltip">
					Drag to move window and sub-branches · Hold Alt to move only this
					window
				</TooltipContent>
			</Tooltip>

			{forkOrigin !== null ? <ForkOriginChip forkOrigin={forkOrigin} /> : null}

			{hasCollapsedChildren ? (
				<button
					type="button"
					className="nodrag nopan absolute right-2 top-2 flex min-h-11 min-w-11 items-center justify-center rounded-md text-[#5C6B7A] hover:bg-[#F4F5F7] hover:text-[#0F1419]"
					aria-label="Expand nested branches"
					onClick={onExpandClick}
				>
					<ChevronRightIcon className="size-4" aria-hidden />
				</button>
			) : null}

			{showMergeBack && parentBranchId !== null ? (
				<div className="nodrag nopan mt-2" onClick={(e) => e.stopPropagation()}>
					<MergeBackSection
						branchId={branchId}
						parentBranchId={parentBranchId}
						threadId={threadId}
						isStreaming={streamLocked}
						onMerged={() => onMerged(parentBranchId)}
					/>
				</div>
			) : null}
		</header>
	);
}
