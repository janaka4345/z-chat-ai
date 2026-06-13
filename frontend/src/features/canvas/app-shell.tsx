import { useQuery } from '@tanstack/react-query'
import { HistoryIcon, PanelBottomIcon } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'

import { Button } from '#/components/ui/button.tsx'
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '#/components/ui/drawer.tsx'
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '#/components/ui/sheet.tsx'
import { BranchCanvas } from '#/features/canvas/branch-canvas.tsx'
import { Composer } from '#/features/canvas/composer.tsx'
import { HistoryRail } from '#/features/canvas/history-rail.tsx'
import { useActiveBranch } from '#/features/canvas/hooks/use-active-branch.ts'
import { useMessageStream } from '#/features/canvas/hooks/use-message-stream.ts'
import { useShellLayoutMode } from '#/features/canvas/hooks/use-shell-layout.ts'
import { StreamLockStrip } from '#/features/canvas/stream-lock-strip.tsx'
import { TranscriptPanel } from '#/features/canvas/transcript-panel.tsx'
import { listThreadBranches } from '#/lib/api-client.ts'
import { queryKeys } from '#/lib/query-keys.ts'
import { cn } from '#/lib/utils.ts'

/** D-14 cutover gate: `three-column` keeps transcript until 05b-05; `two-column` drops it. */
export const SHELL_LAYOUT = 'three-column' as 'three-column' | 'two-column'

/** Prepared for 05b-05 cutover — History · Canvas only (UI-SPEC ≥1024px). */
export const SHELL_GRID_TWO_COLUMN_DESKTOP =
  'lg:grid lg:grid-cols-[minmax(188px,220px)_minmax(0,1fr)] lg:gap-6'

/** Prepared for 05b-05 cutover — tablet without transcript third column. */
export const SHELL_GRID_TWO_COLUMN_TABLET =
  'md:grid md:grid-cols-[188px_minmax(0,1fr)] md:gap-4'

const SHELL_GRID_THREE_COLUMN_DESKTOP =
  'lg:grid lg:grid-cols-[minmax(188px,220px)_minmax(0,1fr)_minmax(280px,360px)] lg:gap-6'

const SHELL_GRID_THREE_COLUMN_TABLET =
  'md:grid md:grid-cols-[188px_minmax(0,1fr)_minmax(280px,320px)] md:gap-4'

type AppShellSlots = {
  history?: ReactNode
  canvas?: ReactNode
  transcript?: ReactNode
}

export function AppShell({ history, canvas, transcript }: AppShellSlots = {}) {
  const branchNav = useActiveBranch()

  return (
    <AppShellLayout
      history={history ?? <HistoryRail {...branchNav} />}
      canvas={canvas ?? <CanvasSlot />}
      transcript={transcript ?? <TranscriptSlot />}
    />
  )
}

export function AppShellLayout({
  history,
  canvas,
  transcript,
}: {
  history: ReactNode
  canvas: ReactNode
  transcript: ReactNode
}) {
  const layoutMode = useShellLayoutMode()
  const [historyOpen, setHistoryOpen] = useState(false)
  const [transcriptOpen, setTranscriptOpen] = useState(false)
  const historyLauncherRef = useRef<HTMLButtonElement>(null)
  const transcriptToggleRef = useRef<HTMLButtonElement>(null)

  const useOverlayChrome = layoutMode === 'mobile'

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') {
        return
      }
      if (historyOpen) {
        event.preventDefault()
        setHistoryOpen(false)
        historyLauncherRef.current?.focus()
        return
      }
      if (transcriptOpen) {
        event.preventDefault()
        setTranscriptOpen(false)
        transcriptToggleRef.current?.focus()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [historyOpen, transcriptOpen])

  const shellSurface =
    'rounded-[10px] border border-[#E2E5EA] bg-white p-4 shadow-sm'

  const historyPanel = (
    <nav aria-label="History" className={cn(shellSurface, 'flex flex-col')}>
      {history}
    </nav>
  )

  const canvasPanel = (
    <main
      className={cn(
        shellSurface,
        'flex min-h-[320px] flex-col p-6',
        useOverlayChrome && 'order-first',
      )}
    >
      <div className="mt-3 flex min-h-0 flex-1 flex-col gap-3">{canvas}</div>
    </main>
  )

  const transcriptPanel = (
    <aside
      aria-label="Transcript"
      role="complementary"
      className={cn(shellSurface, 'flex flex-col')}
    >
      <h2 className="font-serif text-[24px] font-semibold leading-[1.2] text-[#0F1419]">
        Transcript
      </h2>
      <div className="mt-2 flex-1">{transcript}</div>
    </aside>
  )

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

      <Sheet open={transcriptOpen} onOpenChange={setTranscriptOpen}>
        <SheetTrigger
          ref={transcriptToggleRef}
          render={
            <Button
              type="button"
              variant="outline"
              className="min-h-11 min-w-11"
              aria-label="Open transcript"
            />
          }
        >
          <PanelBottomIcon aria-hidden />
          <span className="sr-only">Open transcript</span>
        </SheetTrigger>
        <SheetContent
          side="bottom"
          className="max-h-[85vh] data-[side=bottom]:max-h-[85vh]"
          aria-label="Transcript"
        >
          <SheetHeader>
            <SheetTitle>Transcript</SheetTitle>
          </SheetHeader>
          <div className="overflow-y-auto px-4 pb-6">{transcript}</div>
        </SheetContent>
      </Sheet>
    </div>
  ) : null

  const useTwoColumnGrid = SHELL_LAYOUT === 'two-column'

  const gridClass =
    layoutMode === 'desktop'
      ? useTwoColumnGrid
        ? SHELL_GRID_TWO_COLUMN_DESKTOP
        : SHELL_GRID_THREE_COLUMN_DESKTOP
      : layoutMode === 'tablet'
        ? useTwoColumnGrid
          ? SHELL_GRID_TWO_COLUMN_TABLET
          : SHELL_GRID_THREE_COLUMN_TABLET
        : 'flex flex-col gap-4'

  return (
    <div
      className="min-h-screen font-sans text-[15px] leading-normal text-[#0F1419]"
      style={{ backgroundColor: '#F4F5F7' }}
    >
      <div className="mx-auto flex max-w-[1400px] flex-col gap-4 px-6 py-8 lg:px-8">
        {mobileToolbar}

        <div className={cn('gap-6', gridClass)}>
          {!useOverlayChrome && historyPanel}
          {canvasPanel}
          {!useOverlayChrome && !useTwoColumnGrid && transcriptPanel}
        </div>
      </div>
    </div>
  )
}

function CanvasSlot() {
  const { threadId, activeBranchId, setActiveBranchId } = useActiveBranch()

  return (
    <BranchCanvas
      threadId={threadId}
      activeBranchId={activeBranchId}
      onActiveBranchChange={setActiveBranchId}
      className="min-h-[280px] flex-1"
    />
  )
}

function TranscriptSlot() {
  const { threadId, activeBranchId, setActiveBranchId } = useActiveBranch()
  const stream = useMessageStream(activeBranchId, threadId)

  const branchesQuery = useQuery({
    queryKey: queryKeys.branches(threadId ?? ''),
    queryFn: () => listThreadBranches(threadId!),
    enabled: threadId !== undefined,
  })

  const activeBranch = branchesQuery.data?.find(
    (branch) => branch.id === activeBranchId,
  )
  const streamLocked =
    stream.isStreaming || (activeBranch?.is_streaming ?? false)

  if (activeBranchId === undefined || threadId === undefined) {
    return (
      <p className="text-[15px] font-normal leading-[1.5] text-[#5C6B7A]">
        Select a thread to view the transcript.
      </p>
    )
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-3">
      <TranscriptPanel
        threadId={threadId}
        branchId={activeBranchId}
        parentBranchId={activeBranch?.parent_branch_id ?? null}
        messages={stream.messages}
        streamingText={stream.streamingText}
        isStreaming={stream.isStreaming}
        isLoading={stream.isLoading}
        streamWarning={stream.streamWarning}
        streamError={stream.streamError}
        onSelectBranch={setActiveBranchId}
        setActiveBranchId={setActiveBranchId}
      />
      <StreamLockStrip visible={streamLocked} />
      <Composer
        onSend={stream.send}
        disabled={streamLocked}
        isStreaming={stream.isStreaming}
      />
    </div>
  )
}
