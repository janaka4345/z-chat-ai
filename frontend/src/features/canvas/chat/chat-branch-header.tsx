import { Handle, Position } from "@xyflow/react";
import {
	ChevronDownIcon,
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
			className="inline-flex max-w-full items-center gap-1.5 rounded-[6px] border border-[#E2E5EA] bg-[#F4F5F7] px-2 py-0.5 text-[11px] leading-[1.4] text-[#5C6B7A] dark:border-[#2A3140] dark:bg-[#12151A] dark:text-[#94A3B8]"
		>
			<GitForkIcon
				className="size-3 shrink-0 text-[#0D9488] dark:text-[#14B8A6]"
				aria-hidden
			/>
			<span className="shrink-0 font-mono font-semibold text-[#0F1419] dark:text-[#E8EAEF]">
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
	hasChildren: boolean;
	hasCollapsedChildren: boolean;
	collapsedDescendantCount: number;
	showMergeBack: boolean;
	parentBranchId: number | null;
	threadId?: string;
	streamLocked: boolean;
	onToggleCollapseClick: (event: MouseEvent<HTMLButtonElement>) => void;
	onMerged: (parentBranchId: number) => void;
};

export function ChatBranchHeader({
	branchId,
	title,
	path,
	forkOrigin,
	hasChildren,
	hasCollapsedChildren,
	collapsedDescendantCount,
	showMergeBack,
	parentBranchId,
	threadId,
	streamLocked,
	onToggleCollapseClick,
	onMerged,
}: ChatBranchHeaderProps) {
	const toggleLabel = hasCollapsedChildren
		? "Expand nested branches"
		: "Collapse nested branches";
	const collapsedCountLabel = `${collapsedDescendantCount} ${collapsedDescendantCount === 1 ? "branch" : "branches"}`;
	const showMetadataRow =
		forkOrigin !== null ||
		(hasCollapsedChildren && collapsedDescendantCount > 0);
	return (
		<header
			data-testid="chat-branch-header"
			className={cn(
				CHAT_WINDOW_DRAG_HANDLE_CLASS,
				"relative shrink-0 cursor-grab select-none border-b border-[#E2E5EA] px-4 py-3 active:cursor-grabbing dark:border-[#2A3140]",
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
							className={cn(
								CHAT_WINDOW_DRAG_HANDLE_CLASS,
								"flex items-start gap-2 rounded-sm pr-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488]",
							)}
						>
							<GripHorizontalIcon
								className="mt-1 size-4 shrink-0 text-[#5C6B7A] dark:text-[#94A3B8]"
								aria-hidden
							/>
							<div className="min-w-0 flex-1">
								<p className="truncate font-serif text-[18px] font-semibold leading-[1.25] text-[#0F1419] dark:text-[#E8EAEF]">
									{title}
								</p>
								<p className="truncate font-mono text-[12px] font-normal tabular-nums leading-[1.4] text-[#5C6B7A] dark:text-[#94A3B8]">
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

			{showMetadataRow ? (
				<div className="mt-1.5 flex flex-wrap items-center gap-1.5">
					{forkOrigin !== null ? (
						<ForkOriginChip forkOrigin={forkOrigin} />
					) : null}
					{hasCollapsedChildren && collapsedDescendantCount > 0 ? (
						<button
							type="button"
							data-testid="collapsed-branch-count-badge"
							aria-label={`Expand ${collapsedCountLabel}`}
							onClick={onToggleCollapseClick}
							className="nodrag nopan pointer-events-auto inline-flex items-center gap-1 rounded-full border border-[#0D9488]/30 bg-[#0D9488]/10 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums leading-[1.4] text-[#0F766E] transition-colors hover:border-[#0D9488] hover:bg-[#0D9488]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] dark:border-[#14B8A6]/30 dark:bg-[#14B8A6]/15 dark:text-[#14B8A6] dark:hover:border-[#14B8A6] dark:hover:bg-[#14B8A6]/25 dark:focus-visible:ring-[#14B8A6]"
						>
							<ChevronRightIcon className="size-3 shrink-0" aria-hidden />
							<span>{collapsedCountLabel}</span>
						</button>
					) : null}
				</div>
			) : null}

			{hasChildren ? (
				<button
					type="button"
					data-testid="branch-collapse-toggle"
					className="nodrag nopan pointer-events-auto absolute right-2 top-2 flex min-h-11 min-w-11 items-center justify-center rounded-md text-[#5C6B7A] transition-colors hover:bg-[#F4F5F7] hover:text-[#0F1419] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] dark:text-[#94A3B8] dark:hover:bg-[#12151A] dark:hover:text-[#E8EAEF] dark:focus-visible:ring-[#14B8A6]"
					aria-label={toggleLabel}
					aria-expanded={!hasCollapsedChildren}
					title={toggleLabel}
					onClick={onToggleCollapseClick}
				>
					{hasCollapsedChildren ? (
						<ChevronRightIcon className="size-4" aria-hidden />
					) : (
						<ChevronDownIcon className="size-4" aria-hidden />
					)}
				</button>
			) : null}

			{showMergeBack && parentBranchId !== null ? (
				// biome-ignore lint/a11y/noStaticElementInteractions: stop click propagation from merge-back controls to canvas node
				// biome-ignore lint/a11y/useKeyWithClickEvents: inner controls handle keyboard events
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
