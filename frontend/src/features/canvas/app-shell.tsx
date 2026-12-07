import { GitBranch, HistoryIcon } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";

import { ThemeToggle } from "#/components/theme-toggle.tsx";

import { Button } from "#/components/ui/button.tsx";
import {
	Drawer,
	DrawerContent,
	DrawerHeader,
	DrawerTitle,
	DrawerTrigger,
} from "#/components/ui/drawer.tsx";
import { ChatBranchCanvas } from "#/features/canvas/chat/chat-branch-canvas.tsx";
import { HistoryRail } from "#/features/canvas/history-rail.tsx";
import { useActiveBranch } from "#/features/canvas/hooks/use-active-branch.ts";
import { useShellLayoutMode } from "#/features/canvas/hooks/use-shell-layout.ts";
import { cn } from "#/lib/utils.ts";

/** D-14 cutover: two-column canvas-primary shell on `/`. */
export const SHELL_LAYOUT = "two-column" as "three-column" | "two-column";

/** History · Canvas only (UI-SPEC ≥1024px). */
export const SHELL_GRID_TWO_COLUMN_DESKTOP =
	"lg:grid lg:grid-cols-[minmax(188px,220px)_minmax(0,1fr)] lg:gap-6";

/** Tablet without transcript third column. */
export const SHELL_GRID_TWO_COLUMN_TABLET =
	"md:grid md:grid-cols-[188px_minmax(0,1fr)] md:gap-4";

type AppShellSlots = {
	history?: ReactNode;
	canvas?: ReactNode;
};

export function AppShell({ history, canvas }: AppShellSlots = {}) {
	const branchNav = useActiveBranch();

	return (
		<AppShellLayout
			history={history ?? <HistoryRail {...branchNav} />}
			canvas={canvas ?? <CanvasSlot />}
		/>
	);
}

export function AppShellLayout({
	history,
	canvas,
}: {
	history: ReactNode;
	canvas: ReactNode;
}) {
	const layoutMode = useShellLayoutMode();
	const [historyOpen, setHistoryOpen] = useState(false);
	const historyLauncherRef = useRef<HTMLButtonElement>(null);

	const useOverlayChrome = layoutMode === "mobile";

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key !== "Escape") {
				return;
			}
			if (historyOpen) {
				event.preventDefault();
				setHistoryOpen(false);
				historyLauncherRef.current?.focus();
			}
		};

		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [historyOpen]);

	const shellSurface =
		"rounded-[10px] border border-[#E2E5EA] bg-white p-4 shadow-sm dark:border-[#2A3140] dark:bg-[#1A1F26]";

	const historyPanel = (
		<nav
			aria-label="History"
			className={cn(
				shellSurface,
				"flex min-h-0 min-w-0 flex-col overflow-y-auto",
			)}
		>
			{history}
		</nav>
	);

	const canvasPanel = (
		<main
			className={cn(
				shellSurface,
				"flex min-h-0 min-w-0 flex-1 flex-col p-6",
				useOverlayChrome && "order-first",
			)}
		>
			<div className="mt-3 flex min-h-0 flex-1 flex-col gap-3">{canvas}</div>
		</main>
	);

	const mobileToolbar = useOverlayChrome ? (
		<div className="flex items-center gap-2">
			<Drawer open={historyOpen} onOpenChange={setHistoryOpen}>
				<DrawerTrigger asChild>
					<Button
						ref={historyLauncherRef}
						type="button"
						variant="outline"
						className="min-h-11 min-w-11"
						aria-label="Open history"
					>
						<HistoryIcon aria-hidden />
						<span className="sr-only">Open history</span>
					</Button>
				</DrawerTrigger>
				<DrawerContent aria-label="History">
					<DrawerHeader>
						<DrawerTitle>History</DrawerTitle>
					</DrawerHeader>
					<div className="px-4 pb-6">{history}</div>
				</DrawerContent>
			</Drawer>
		</div>
	) : null;

	const gridClass =
		layoutMode === "desktop"
			? SHELL_GRID_TWO_COLUMN_DESKTOP
			: layoutMode === "tablet"
				? SHELL_GRID_TWO_COLUMN_TABLET
				: "flex flex-col gap-4";

	return (
		<div className="flex h-dvh flex-col overflow-hidden bg-[#F4F5F7] font-sans text-[15px] leading-normal text-[#0F1419] dark:bg-[#12151A] dark:text-[#E8EAEF]">
			<div className="mx-auto flex min-h-0 w-full max-w-[1400px] flex-1 flex-col gap-4 px-6 py-4 lg:px-8 lg:py-6">
				<div className="flex items-center justify-between gap-3">
					<div className="flex items-center gap-2">
						{mobileToolbar}
						<a
							href="/"
							className="inline-flex items-center gap-2 rounded-[6px] px-1.5 py-1 text-[#0F1419] transition-colors hover:text-[#0D9488] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D9488] dark:text-[#E8EAEF] dark:hover:text-[#14B8A6] dark:focus-visible:ring-[#14B8A6]"
						>
							<GitBranch
								className="size-4 text-[#0D9488] dark:text-[#14B8A6]"
								aria-hidden
							/>
							<span className="font-serif text-sm font-semibold tracking-tight">
								Z Chat AI
							</span>
						</a>
					</div>

					<ThemeToggle />
				</div>

				<div className={cn("min-h-0 min-w-0 w-full flex-1 gap-6", gridClass)}>
					{!useOverlayChrome && historyPanel}
					{canvasPanel}
				</div>
			</div>
		</div>
	);
}

function CanvasSlot() {
	const { threadId, activeBranchId, setActiveBranchId } = useActiveBranch();

	return (
		<ChatBranchCanvas
			threadId={threadId}
			activeBranchId={activeBranchId}
			onActiveBranchChange={(branchId) => setActiveBranchId(branchId)}
			className="h-full min-h-0 flex-1"
		/>
	);
}
