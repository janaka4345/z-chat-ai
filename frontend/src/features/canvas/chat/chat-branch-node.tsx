import {
	Handle,
	type NodeProps,
	NodeResizer,
	Position,
	type ResizeDragEvent,
	type ResizeParams,
	useReactFlow,
} from "@xyflow/react";
import { GitForkIcon } from "lucide-react";
import {
	type MouseEvent,
	memo,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";

import { MessageResponse } from "#/components/ai-elements/message.tsx";
import { ChatBranchHeader } from "#/features/canvas/chat/chat-branch-header.tsx";
import type {
	ForkSpawnEvent,
	MessageScrollHandler,
} from "#/features/canvas/chat/chat-canvas-context.tsx";
import { useCtrlWheelCanvasZoom } from "#/features/canvas/chat/hooks/use-ctrl-wheel-canvas-zoom.ts";
import { useForkHandleSync } from "#/features/canvas/chat/hooks/use-fork-handle-sync.ts";
import {
	type DisplaySegment,
	type ForkOriginInfo,
	forkHandleId,
	getBranchTitle,
} from "#/features/canvas/chat/lib/branch-display.ts";
import type { ChatBranchNodeData } from "#/features/canvas/chat/lib/chat-graph-layout.ts";
import {
	type BubbleClamp,
	type ForkHandlePosition,
	forkHandlePositionStyle,
} from "#/features/canvas/chat/lib/fork-handle-clamp.ts";
import { Composer } from "#/features/canvas/composer.tsx";
import {
	CHAT_NODE_H,
	CHAT_NODE_MAX_H,
	CHAT_NODE_MAX_W,
	CHAT_NODE_MIN_H,
	CHAT_NODE_MIN_W,
	CHAT_NODE_W,
} from "#/features/canvas/constants.ts";
import {
	ForkButton,
	type ForkSuccessPayload,
} from "#/features/canvas/fork-button.tsx";
import type { useActiveBranch } from "#/features/canvas/hooks/use-active-branch.ts";
import {
	type BranchStreamState,
	IDLE_BRANCH_STREAM_STATE,
} from "#/features/canvas/hooks/use-branch-stream-manager.ts";
import { MergeBlockMessage } from "#/features/canvas/merge-block.tsx";
import { StreamLockStrip } from "#/features/canvas/stream-lock-strip.tsx";
import type { BranchSummary, MessageSummary } from "#/lib/api-client.ts";
import { cn } from "#/lib/utils.ts";

const SMART_SCROLL_THRESHOLD_PX = 100;

export type ChatBranchNodeExtraProps = {
	isActive?: boolean;
	nodeWidth?: number;
	nodeHeight?: number;
	threadId?: string;
	segments?: readonly DisplaySegment[];
	forkOrigin?: ForkOriginInfo | null;
	isLoadingMessages?: boolean;
	isMessagesError?: boolean;
	hasOlderMessages?: boolean;
	isFetchingOlderMessages?: boolean;
	onLoadOlderMessages?: () => void;
	onRetryMessages?: () => void;
	childrenByForkMessage?: ReadonlyMap<string, readonly number[]>;
	branches?: readonly BranchSummary[];
	streamState?: BranchStreamState;
	onSendMessage?: (branchId: number, content: string) => Promise<void>;
	setActiveBranchId?: ReturnType<typeof useActiveBranch>["setActiveBranchId"];
	onFocusBranch?: (branchId: number) => void;
	onNavigateToChild?: (childBranchId: number) => void;
	onForkSuccess?: (event: ForkSpawnEvent) => void;
	shouldAutoFocusComposer?: boolean;
	onComposerFocused?: (branchId: number) => void;
	onToggleCollapse?: (branchId: number) => void;
	onNodeResize?: (branchId: number, params: ResizeParams) => void;
	onNodeResizeEnd?: (branchId: number, params: ResizeParams) => void;
	onForkClampsChange?: (
		branchId: number,
		clamps: ReadonlyMap<string, BubbleClamp>,
	) => void;
	registerMessageScrollHandler?: (
		branchId: number,
		handler: MessageScrollHandler | null,
	) => void;
};

function ForkChildPicker({
	childBranchIds,
	branches,
	onSelect,
	onClose,
}: {
	childBranchIds: readonly number[];
	branches: readonly BranchSummary[];
	onSelect: (branchId: number) => void;
	onClose: () => void;
}) {
	const menuRef = useRef<HTMLDivElement | null>(null);

	useEffect(() => {
		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") {
				event.stopPropagation();
				onClose();
			}
		};
		const handlePointerDown = (event: globalThis.MouseEvent) => {
			if (
				menuRef.current !== null &&
				!menuRef.current.contains(event.target as Node)
			) {
				onClose();
			}
		};
		document.addEventListener("keydown", handleKeyDown);
		document.addEventListener("mousedown", handlePointerDown);
		return () => {
			document.removeEventListener("keydown", handleKeyDown);
			document.removeEventListener("mousedown", handlePointerDown);
		};
	}, [onClose]);

	return (
		// biome-ignore lint/a11y/useKeyWithClickEvents: Escape is handled via document keydown listener and inner menuitems handle keyboard events
		<div
			ref={menuRef}
			role="menu"
			aria-label="Open branched replies"
			className="nodrag nopan absolute right-0 top-full z-20 mt-1 min-w-[160px] rounded-[8px] border border-[#E2E5EA] bg-white py-1 shadow-md dark:border-[#2A3140] dark:bg-[#1A1F26]"
			onClick={(event) => event.stopPropagation()}
		>
			<p className="px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-wide text-[#5C6B7A] dark:text-[#94A3B8]">
				Open branch
			</p>
			{childBranchIds.map((branchId) => (
				<button
					key={branchId}
					type="button"
					role="menuitem"
					className="flex w-full items-center gap-2 px-3 py-2 text-left text-[14px] text-[#0F1419] hover:bg-[#F4F5F7] dark:text-[#E8EAEF] dark:hover:bg-[#12151A]"
					onClick={() => {
						onSelect(branchId);
						onClose();
					}}
				>
					<GitForkIcon
						className="size-3.5 shrink-0 text-[#0D9488] dark:text-[#14B8A6]"
						aria-hidden
					/>
					{getBranchTitle(branchId, branches)}
				</button>
			))}
		</div>
	);
}

function ChatMessageBubble({
	message,
	isForkSource,
	childBranchIds,
	branches,
	onNavigateToChild,
	readOnly = false,
	threadId,
	branchId,
	isStreaming = false,
	setActiveBranchId,
	onForkSuccess,
	registerForkBubbleRef,
	getNodeRootRect,
	getCanvasZoom,
}: {
	message: MessageSummary;
	isForkSource: boolean;
	childBranchIds: readonly number[];
	branches: readonly BranchSummary[];
	onNavigateToChild?: (childBranchId: number) => void;
	readOnly?: boolean;
	threadId?: string;
	branchId?: number;
	isStreaming?: boolean;
	setActiveBranchId?: ReturnType<typeof useActiveBranch>["setActiveBranchId"];
	onForkSuccess?: (event: ForkSpawnEvent) => void;
	registerForkBubbleRef?: (messageId: string, el: HTMLElement | null) => void;
	getNodeRootRect?: () => DOMRect | null;
	getCanvasZoom?: () => number;
}) {
	const [pickerOpen, setPickerOpen] = useState(false);
	const bubbleRef = useRef<HTMLDivElement | null>(null);
	const isUser = message.role === "user";

	if (message.kind === "merge_block") {
		return <MergeBlockMessage message={message} />;
	}

	const showForkPort =
		!readOnly &&
		isForkSource &&
		message.role === "assistant" &&
		childBranchIds.length > 0;

	const showForkButton =
		!readOnly &&
		message.role === "assistant" &&
		(message.kind === "chat" || message.kind === "message") &&
		threadId !== undefined &&
		branchId !== undefined &&
		setActiveBranchId !== undefined;

	const handleForkSuccess = (payload: ForkSuccessPayload) => {
		let sourceMessageOffsetY: number | undefined;
		const bubbleEl = bubbleRef.current;
		const rootRect = getNodeRootRect?.() ?? null;
		if (bubbleEl !== null && rootRect !== null) {
			const bubbleRect = bubbleEl.getBoundingClientRect();
			if (bubbleRect.height > 0 && rootRect.height > 0) {
				const rawZoom = getCanvasZoom?.() ?? 1;
				const zoom = Number.isFinite(rawZoom) && rawZoom > 0 ? rawZoom : 1;
				sourceMessageOffsetY = Math.max(
					0,
					(bubbleRect.top - rootRect.top) / zoom,
				);
			}
		}
		onForkSuccess?.({
			...payload,
			sourceMessageOffsetY,
		});
	};

	const handleForkNavigate = (event: MouseEvent<HTMLElement>) => {
		event.stopPropagation();
		if (childBranchIds.length === 0) {
			return;
		}
		if (childBranchIds.length === 1) {
			onNavigateToChild?.(childBranchIds[0]!);
			return;
		}
		setPickerOpen((open) => !open);
	};

	return (
		<div
			className={cn(
				"group/bubble relative flex w-full",
				isUser ? "justify-end" : "justify-start",
			)}
		>
			<div
				ref={(el) => {
					bubbleRef.current = el;
					if (showForkPort) {
						registerForkBubbleRef?.(message.id, el);
					}
				}}
				className={cn(
					"relative max-w-[85%] rounded-[8px] border border-[#E2E5EA] bg-white px-3 py-2 text-[15px] leading-[1.5] text-[#0F1419] dark:border-[#2A3140] dark:bg-[#12151A] dark:text-[#E8EAEF]",
					isUser
						? "border-r-[3px] border-r-[#5C6B7A] dark:border-r-[#94A3B8]"
						: "border-l-[3px] border-l-[#0D9488] dark:border-l-[#14B8A6]",
					showForkPort &&
						"border-[#0D9488] border-l-[3px] border-l-[#0D9488] pb-5 dark:border-[#14B8A6] dark:border-l-[#14B8A6]",
				)}
			>
				{isUser ? (
					<p className="whitespace-pre-wrap">{message.content}</p>
				) : (
					<MessageResponse>{message.content ?? ""}</MessageResponse>
				)}
				{showForkPort ? (
					<>
						<span className="pointer-events-none absolute bottom-1 right-2 font-mono text-[9px] font-semibold uppercase tracking-wide text-[#0D9488] dark:text-[#14B8A6]">
							⤳ branched
						</span>
						<button
							type="button"
							className="nodrag nopan pointer-events-auto absolute -right-3 top-1/2 flex size-6 -translate-y-1/2 items-center justify-center rounded-full border border-[#0D9488] bg-white text-[#0D9488] shadow-sm hover:bg-[#F0FDFA] dark:border-[#14B8A6] dark:bg-[#1A1F26] dark:text-[#14B8A6] dark:hover:bg-[#12151A]"
							aria-label={`Open branch from this reply (${childBranchIds.length})`}
							aria-haspopup={childBranchIds.length > 1 ? "menu" : undefined}
							aria-expanded={childBranchIds.length > 1 ? pickerOpen : undefined}
							onClick={handleForkNavigate}
						>
							<GitForkIcon className="size-3" aria-hidden />
						</button>
						{pickerOpen ? (
							<ForkChildPicker
								childBranchIds={childBranchIds}
								branches={branches}
								onSelect={(id) => onNavigateToChild?.(id)}
								onClose={() => setPickerOpen(false)}
							/>
						) : null}
					</>
				) : null}
			</div>
			{showForkButton ? (
				<ForkButton
					branchId={branchId}
					threadId={threadId}
					sourceMessageId={message.id}
					isStreaming={isStreaming}
					setActiveBranchId={setActiveBranchId}
					onSuccess={handleForkSuccess}
				/>
			) : null}
		</div>
	);
}

function MessageListSkeleton() {
	return (
		<div className="space-y-3" aria-hidden>
			{[0, 1, 2].map((slot) => (
				<div
					key={`skeleton-${slot}`}
					className={cn(
						"h-12 animate-pulse rounded-[8px] bg-[#E2E5EA] dark:bg-[#2A3140]",
						slot % 2 === 0 ? "ml-0 w-[75%]" : "ml-auto w-[65%]",
					)}
				/>
			))}
		</div>
	);
}

function ChatBranchNodeComponent({
	data,
	isActive = false,
	nodeWidth = CHAT_NODE_W,
	nodeHeight,
	threadId,
	segments = [],
	forkOrigin = null,
	isLoadingMessages = false,
	isMessagesError = false,
	hasOlderMessages = false,
	isFetchingOlderMessages = false,
	onLoadOlderMessages,
	onRetryMessages,
	childrenByForkMessage = new Map(),
	branches = [],
	streamState = IDLE_BRANCH_STREAM_STATE,
	onSendMessage,
	setActiveBranchId,
	onFocusBranch,
	onNavigateToChild,
	onForkSuccess,
	shouldAutoFocusComposer = false,
	onComposerFocused,
	onToggleCollapse,
	onNodeResize,
	onNodeResizeEnd,
	onForkClampsChange,
	registerMessageScrollHandler,
}: NodeProps & { data: ChatBranchNodeData } & ChatBranchNodeExtraProps) {
	const { getViewport } = useReactFlow();
	const scrollRef = useRef<HTMLDivElement>(null);
	const nodeRootRef = useRef<HTMLDivElement>(null);
	const composerTextareaRef = useRef<HTMLTextAreaElement>(null);
	const isNearBottomRef = useRef(true);

	const activeBranch = branches.find((branch) => branch.id === data.branchId);
	const parentBranchId = activeBranch?.parent_branch_id ?? null;
	const streamLocked =
		streamState.isStreaming || (activeBranch?.is_streaming ?? false);

	const showMergeBack =
		parentBranchId !== null && setActiveBranchId !== undefined;

	const scrollToBottom = useCallback(() => {
		const element = scrollRef.current;
		if (element === null) {
			return;
		}
		element.scrollTop = element.scrollHeight;
	}, []);

	const checkNearBottom = useCallback(() => {
		const element = scrollRef.current;
		if (element === null) {
			return true;
		}
		return (
			element.scrollHeight - element.scrollTop - element.clientHeight <=
			SMART_SCROLL_THRESHOLD_PX
		);
	}, []);

	const forkSourceMessageIds = useMemo(() => {
		const ids = new Set<string>();
		for (const branch of branches) {
			if (
				branch.parent_branch_id === data.branchId &&
				branch.fork_source_message_id !== null
			) {
				ids.add(branch.fork_source_message_id);
			}
		}
		return [...ids];
	}, [branches, data.branchId]);

	const handleScrollNearBottom = useCallback(() => {
		isNearBottomRef.current = checkNearBottom();
	}, [checkNearBottom]);

	const getCanvasZoom = useCallback(() => getViewport().zoom, [getViewport]);

	const handleClampsChange = useCallback(
		(clamps: ReadonlyMap<string, BubbleClamp>) => {
			onForkClampsChange?.(data.branchId, clamps);
		},
		[data.branchId, onForkClampsChange],
	);

	const {
		forkHandlePositions,
		registerForkBubbleRef,
		refreshNodeInternals,
		scrollToMessage,
	} = useForkHandleSync({
		branchId: data.branchId,
		scrollRef,
		nodeRootRef,
		forkSourceMessageIds,
		syncDeps: [
			childrenByForkMessage,
			isActive,
			segments,
			nodeWidth,
			nodeHeight,
		],
		getCanvasZoom,
		onClampsChange: handleClampsChange,
		onScroll: handleScrollNearBottom,
	});

	useEffect(() => {
		registerMessageScrollHandler?.(data.branchId, scrollToMessage);
		return () => {
			registerMessageScrollHandler?.(data.branchId, null);
		};
	}, [data.branchId, registerMessageScrollHandler, scrollToMessage]);

	useCtrlWheelCanvasZoom(scrollRef);

	// biome-ignore lint/correctness/useExhaustiveDependencies: recompute near-bottom state when messages or stream text change
	useEffect(() => {
		isNearBottomRef.current = checkNearBottom();
	}, [checkNearBottom, segments, streamState.streamingText]);

	// biome-ignore lint/correctness/useExhaustiveDependencies: auto-scroll when new messages or stream tokens arrive
	useEffect(() => {
		if (scrollRef.current === null) {
			return;
		}

		if (isNearBottomRef.current) {
			scrollToBottom();
		}
	}, [scrollToBottom, segments, streamState.streamingText]);

	const focusSelf = useCallback(() => {
		if (!isActive) {
			onFocusBranch?.(data.branchId);
		}
	}, [data.branchId, isActive, onFocusBranch]);

	const handleSend = useCallback(
		async (content: string) => {
			if (streamLocked) {
				return;
			}
			focusSelf();
			scrollToBottom();
			await onSendMessage?.(data.branchId, content);
		},
		[data.branchId, focusSelf, onSendMessage, scrollToBottom, streamLocked],
	);

	const handleForkSuccess = useCallback(
		(event: ForkSpawnEvent) => {
			refreshNodeInternals();
			onForkSuccess?.(event);
		},
		[onForkSuccess, refreshNodeInternals],
	);

	const getNodeRootRect = useCallback(
		() => nodeRootRef.current?.getBoundingClientRect() ?? null,
		[],
	);

	useEffect(() => {
		if (!shouldAutoFocusComposer) {
			return;
		}
		const textarea = composerTextareaRef.current;
		if (textarea === null || textarea.disabled) {
			return;
		}
		textarea.focus();
		onComposerFocused?.(data.branchId);
	}, [data.branchId, onComposerFocused, shouldAutoFocusComposer]);

	const handleResize = useCallback(
		(_event: ResizeDragEvent, params: ResizeParams) => {
			onNodeResize?.(data.branchId, params);
			refreshNodeInternals();
		},
		[data.branchId, onNodeResize, refreshNodeInternals],
	);

	const handleResizeEnd = useCallback(
		(_event: ResizeDragEvent, params: ResizeParams) => {
			onNodeResizeEnd?.(data.branchId, params);
			refreshNodeInternals();
		},
		[data.branchId, onNodeResizeEnd, refreshNodeInternals],
	);

	const handleToggleCollapseClick = (event: MouseEvent<HTMLButtonElement>) => {
		event.stopPropagation();
		onToggleCollapse?.(data.branchId);
	};

	return (
		<>
			<NodeResizer
				isVisible
				color="#0D9488"
				minWidth={CHAT_NODE_MIN_W}
				maxWidth={CHAT_NODE_MAX_W}
				minHeight={CHAT_NODE_MIN_H}
				maxHeight={CHAT_NODE_MAX_H}
				lineClassName="!border-transparent transition-colors hover:!border-[#0D9488]/60"
				handleClassName={cn(
					"!size-2.5 !rounded-[2px] !border-[#0D9488] !bg-white transition-opacity",
					isActive ? "opacity-80" : "opacity-0 hover:opacity-100",
				)}
				onResize={handleResize}
				onResizeEnd={handleResizeEnd}
			/>
			<div
				ref={nodeRootRef}
				data-testid="chat-branch-node"
				data-branch-id={data.branchId}
				data-active={isActive ? "true" : "false"}
				data-resized={nodeHeight !== undefined ? "true" : "false"}
				onFocusCapture={focusSelf}
				style={{
					width: nodeWidth,
					...(nodeHeight !== undefined
						? { height: nodeHeight }
						: { maxHeight: CHAT_NODE_H }),
				}}
				className={cn(
					"relative flex flex-col overflow-hidden rounded-[10px] border border-[#E2E5EA] bg-white shadow-sm dark:border-[#2A3140] dark:bg-[#1A1F26]",
					isActive &&
						"ring-2 ring-[#0D9488] ring-offset-2 ring-offset-[#F4F5F7] dark:ring-[#14B8A6] dark:ring-offset-[#12151A]",
				)}
			>
				{[...forkSourceMessageIds].flatMap((messageId) => {
					const position =
						forkHandlePositions.get(messageId) ??
						({ topPx: 240, clamp: "visible" } satisfies ForkHandlePosition);
					const handleStyle = forkHandlePositionStyle(position);
					return [
						<Handle
							key={`${messageId}-left`}
							type="source"
							id={forkHandleId(messageId, "left")}
							position={Position.Left}
							data-clamp={position.clamp}
							style={{
								top: handleStyle.top,
								transform: handleStyle.transform,
							}}
							className="!-left-1 !size-2 !border-[#0D9488] !bg-[#0D9488] opacity-0"
						/>,
						<Handle
							key={`${messageId}-right`}
							type="source"
							id={forkHandleId(messageId, "right")}
							position={Position.Right}
							data-clamp={position.clamp}
							style={{
								top: handleStyle.top,
								transform: handleStyle.transform,
							}}
							className="!-right-1 !size-2 !border-[#0D9488] !bg-[#0D9488] opacity-0"
						/>,
					];
				})}

				<div
					data-testid="chat-branch-node-content"
					className="flex min-h-0 flex-1 flex-col"
				>
					<ChatBranchHeader
						branchId={data.branchId}
						title={data.title}
						path={data.path}
						forkOrigin={forkOrigin}
						hasChildren={data.hasChildren}
						hasCollapsedChildren={data.hasCollapsedChildren}
						collapsedDescendantCount={data.collapsedDescendantCount}
						showMergeBack={showMergeBack}
						parentBranchId={parentBranchId}
						threadId={threadId}
						streamLocked={streamLocked}
						onToggleCollapseClick={handleToggleCollapseClick}
						onMerged={(parentId) => setActiveBranchId?.(parentId)}
					/>

					<div
						ref={scrollRef}
						data-testid="chat-message-scroll-area"
						className="nodrag nopan nowheel min-h-0 flex-1 space-y-3 overflow-y-auto px-3 py-3"
						aria-live={streamState.isStreaming ? "polite" : undefined}
						aria-relevant={
							streamState.isStreaming ? "additions text" : undefined
						}
					>
						{isLoadingMessages ? (
							<div className="space-y-2">
								<p className="text-[15px] font-normal leading-[1.5] text-[#5C6B7A] dark:text-[#94A3B8]">
									Loading messages…
								</p>
								<MessageListSkeleton />
							</div>
						) : null}
						{!isLoadingMessages && isMessagesError ? (
							<div className="flex flex-col gap-2 py-2">
								<p className="text-[15px] font-normal leading-[1.5] text-[#5C6B7A] dark:text-[#94A3B8]">
									Couldn&apos;t load messages
								</p>
								<button
									type="button"
									className="nodrag nopan w-fit text-[15px] font-semibold text-[#0D9488] underline-offset-2 hover:underline dark:text-[#14B8A6]"
									onClick={(event) => {
										event.stopPropagation();
										onRetryMessages?.();
									}}
								>
									Try again
								</button>
							</div>
						) : null}
						{!isLoadingMessages && !isMessagesError && hasOlderMessages ? (
							<div className="flex justify-center pb-1">
								<button
									type="button"
									data-testid="load-older-messages-button"
									disabled={isFetchingOlderMessages}
									className="nodrag nopan rounded-[6px] border border-[#E2E5EA] bg-[#F4F5F7] px-3 py-1 text-[13px] font-semibold text-[#0D9488] transition-colors hover:bg-[#E2E5EA]/60 disabled:opacity-60 dark:border-[#2A3140] dark:bg-[#12151A] dark:text-[#14B8A6] dark:hover:bg-[#2A3140]/60"
									onClick={(event) => {
										event.stopPropagation();
										onLoadOlderMessages?.();
									}}
								>
									{isFetchingOlderMessages
										? "Loading older messages…"
										: "Load older messages"}
								</button>
							</div>
						) : null}
						{!isLoadingMessages && !isMessagesError
							? segments.map((segment) => {
									const childBranchIds =
										childrenByForkMessage.get(segment.message.id) ?? [];
									const isForkSource =
										!segment.inherited &&
										segment.message.branch_id === data.branchId &&
										segment.message.role === "assistant" &&
										childBranchIds.length > 0;

									return (
										<div key={segment.message.id} draggable={false}>
											<ChatMessageBubble
												message={segment.message}
												isForkSource={isForkSource}
												childBranchIds={childBranchIds}
												branches={branches}
												onNavigateToChild={onNavigateToChild}
												readOnly={segment.inherited}
												threadId={threadId}
												branchId={data.branchId}
												isStreaming={streamLocked}
												setActiveBranchId={setActiveBranchId}
												onForkSuccess={handleForkSuccess}
												registerForkBubbleRef={registerForkBubbleRef}
												getNodeRootRect={getNodeRootRect}
												getCanvasZoom={getCanvasZoom}
											/>
										</div>
									);
								})
							: null}

						{streamState.isStreaming && streamState.streamingText.length > 0 ? (
							<div className="flex w-full justify-start">
								<div className="max-w-[85%] rounded-[8px] border border-[#E2E5EA] border-l-[3px] border-l-[#0D9488] bg-white px-3 py-2 text-[15px] leading-[1.5] text-[#0F1419] dark:border-[#2A3140] dark:border-l-[#14B8A6] dark:bg-[#12151A] dark:text-[#E8EAEF]">
									<MessageResponse isAnimating>
										{streamState.streamingText}
									</MessageResponse>
								</div>
							</div>
						) : null}

						{streamState.isStreaming &&
						streamState.streamingText.length === 0 ? (
							<p
								className="text-[15px] text-[#5C6B7A] dark:text-[#94A3B8]"
								aria-busy="true"
							>
								Assistant is responding…
							</p>
						) : null}
					</div>

					{/* biome-ignore lint/a11y/noStaticElementInteractions: stop click propagation and focus branch when clicking composer area */}
					{/* biome-ignore lint/a11y/useKeyWithClickEvents: inner textarea and buttons handle keyboard events */}
					<div
						className="nodrag nopan shrink-0 border-t border-[#E2E5EA] px-3 py-3 dark:border-[#2A3140]"
						onClick={(event) => {
							event.stopPropagation();
							focusSelf();
						}}
					>
						{streamState.streamError !== null ? (
							<p
								className="mb-2 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-[13px] leading-[1.4] text-[#B91C1C] dark:border-[#7F1D1D] dark:bg-[#2A1215] dark:text-[#FCA5A5]"
								role="alert"
							>
								{streamState.streamError}
							</p>
						) : null}
						{streamState.streamWarning !== null ? (
							<p
								className="mb-2 rounded-md border border-[#E2E5EA] bg-[#F4F5F7] px-3 py-2 text-[13px] leading-[1.4] text-[#5C6B7A] dark:border-[#2A3140] dark:bg-[#12151A] dark:text-[#94A3B8]"
								role="status"
							>
								{streamState.streamWarning}
							</p>
						) : null}
						<StreamLockStrip visible={streamLocked} />
						<Composer
							onSend={handleSend}
							disabled={streamLocked}
							isStreaming={streamState.isStreaming}
							textareaRef={composerTextareaRef}
						/>
					</div>
				</div>
			</div>
		</>
	);
}

export const ChatBranchNode = memo(ChatBranchNodeComponent);
ChatBranchNode.displayName = "ChatBranchNode";
