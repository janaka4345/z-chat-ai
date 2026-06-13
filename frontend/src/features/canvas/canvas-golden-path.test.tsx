import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from 'vitest'
import { useReducer, type ReactNode } from 'react'

import { AppShell } from '#/features/canvas/app-shell.tsx'
import {
  CHAT_TEST_MESSAGES,
  makeChatTestBranch,
  makeChatTestMessage,
} from '#/features/canvas/chat/lib/test-fixtures.ts'
import type {
  BranchSummary,
  MessageSummary,
  MergeEventItem,
} from '#/lib/api-client.ts'

const FIXTURE_THREAD_ID = '00000000-0000-4000-8000-000000000099'

let mockSearch: { thread?: string; branch?: number } = {
  thread: FIXTURE_THREAD_ID,
  branch: 1,
}
let forceRouterRerender: (() => void) | null = null

vi.mock('#/routes/index.tsx', () => ({
  Route: {
    useSearch: () => mockSearch,
    useNavigate: () => (opts: {
      search:
        | { thread?: string; branch?: number }
        | ((prev: typeof mockSearch) => typeof mockSearch)
    }) => {
      if (typeof opts.search === 'function') {
        mockSearch = opts.search(mockSearch)
      } else {
        mockSearch = { ...mockSearch, ...opts.search }
      }
      forceRouterRerender?.()
    },
  },
}))

vi.mock('sonner', () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}))

vi.mock('#/components/ui/tooltip.tsx', () => ({
  TooltipProvider: ({ children }: { children: ReactNode }) => children,
  Tooltip: ({ children }: { children: ReactNode }) => children,
  TooltipTrigger: ({
    render,
    children,
  }: {
    render?: ReactNode
    children?: ReactNode
  }) => render ?? children,
  TooltipContent: () => null,
}))

class ResizeObserverMock {
  observe = vi.fn()
  unobserve = vi.fn()
  disconnect = vi.fn()
}

class DOMMatrixReadOnlyMock {
  m41 = 0
  m42 = 0
  constructor(_init?: string | number[]) {}
}

function stubReactFlowDomPolyfills() {
  vi.stubGlobal('ResizeObserver', ResizeObserverMock)
  vi.stubGlobal('DOMMatrixReadOnly', DOMMatrixReadOnlyMock)
  vi.stubGlobal('DOMMatrix', DOMMatrixReadOnlyMock)
}

async function waitForCanvasReady() {
  await screen.findByTestId('chat-branch-canvas')
  await waitFor(() => {
    expect(screen.queryByText('Loading branch map…')).toBeNull()
    expect(screen.queryByText('Loading messages…')).toBeNull()
  })
}

function getActiveChatNode(): HTMLElement {
  const composer = screen.getByLabelText('Message this branch')
  const node = composer.closest('[data-testid="chat-branch-node"]')
  if (node === null) {
    throw new Error('Active chat node not found')
  }
  return node as HTMLElement
}

function getForkButtonForMessage(
  activeNode: HTMLElement,
  messagePattern: RegExp,
): HTMLElement {
  const messageEl = within(activeNode).getByText(messagePattern)
  const bubble = messageEl.closest('[class*="group/bubble"]')
  if (bubble === null) {
    throw new Error('Message bubble not found for fork target')
  }
  return within(bubble as HTMLElement).getByLabelText(
    'Fork this reply into a new branch',
  )
}

function sendComposerMessage(content: string) {
  const composer = screen.getByLabelText('Message this branch')
  fireEvent.change(composer, { target: { value: content } })
  fireEvent.keyDown(composer, { key: 'Enter', shiftKey: false })
}

function mockDesktopViewport() {
  const matchers: Record<string, boolean> = {
    '(min-width: 1024px)': true,
    '(min-width: 768px) and (max-width: 1023px)': false,
    '(min-height: 600px)': true,
    '(prefers-reduced-motion: reduce)': false,
  }

  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: matchers[query] ?? false,
    media: query,
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })) as typeof window.matchMedia
}

function RouterHarness({ children }: { children: ReactNode }) {
  const [, rerender] = useReducer((count: number) => count + 1, 0)
  forceRouterRerender = () => {
    rerender()
  }
  return children
}

function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })
}

function renderGoldenPathShell() {
  const queryClient = createQueryClient()

  return render(
    <QueryClientProvider client={queryClient}>
      <RouterHarness>
        <AppShell />
      </RouterHarness>
    </QueryClientProvider>,
  )
}

function cloneMessages(messages: readonly MessageSummary[]): MessageSummary[] {
  return messages.map((message) => ({ ...message }))
}

describe('canvas golden path (CAN5B-12)', () => {
  let branchesState: BranchSummary[]
  let messagesByBranch: Map<number, MessageSummary[]>
  let nextBranchId: number
  let nextMessageCounter: number
  let mergeEventStatus: MergeEventItem['status']

  let listThreads: Mock
  let listThreadBranches: Mock
  let listBranchMessages: Mock
  let forkBranch: Mock
  let mergeBranch: Mock
  let getMergeEvent: Mock
  let streamBranchMessage: Mock

  beforeEach(async () => {
    stubReactFlowDomPolyfills()
    mockDesktopViewport()
    mockSearch = { thread: FIXTURE_THREAD_ID, branch: 1 }
    nextBranchId = 2
    nextMessageCounter = 100
    mergeEventStatus = 'pending'

    branchesState = [makeChatTestBranch(1, null, 'root')]
    messagesByBranch = new Map([
      [
        1,
        cloneMessages(
          CHAT_TEST_MESSAGES.filter((message) => message.branch_id === 1),
        ),
      ],
    ])

    const apiClient = await import('#/lib/api-client.ts')

    listThreads = vi.spyOn(apiClient, 'listThreads').mockResolvedValue([
      {
        id: FIXTURE_THREAD_ID,
        owner_id: null,
        created_at: '2026-06-03T00:00:00.000Z',
      },
    ])

    listThreadBranches = vi
      .spyOn(apiClient, 'listThreadBranches')
      .mockImplementation(async () => [...branchesState])

    listBranchMessages = vi
      .spyOn(apiClient, 'listBranchMessages')
      .mockImplementation(async (branchId: number) => {
        return [...(messagesByBranch.get(branchId) ?? [])]
      })

    forkBranch = vi.spyOn(apiClient, 'forkBranch').mockImplementation(
      async (_branchId, body) => {
        const child = makeChatTestBranch(
          nextBranchId,
          1,
          `root.fork-${nextBranchId}`,
          body.source_message_id,
        )
        nextBranchId += 1
        branchesState = [...branchesState, child]
        messagesByBranch.set(child.id, [])
        return { branch: child, existing: false }
      },
    )

    mergeBranch = vi.spyOn(apiClient, 'mergeBranch').mockResolvedValue({
      merge_event_id: 42,
      existing: false,
      status: 'pending',
    })

    getMergeEvent = vi.spyOn(apiClient, 'getMergeEvent').mockImplementation(
      async () => ({
        id: 42,
        target_branch_id: 1,
        source_branch_id: 2,
        status: mergeEventStatus,
        attempt_count: 1,
        last_error: null,
        next_retry_at: null,
        dlq_at: null,
        created_at: '2026-06-03T00:00:00.000Z',
      }),
    )

    streamBranchMessage = vi
      .spyOn(apiClient, 'streamBranchMessage')
      .mockImplementation(async function* (branchId: number, content: string) {
        const userMessage = makeChatTestMessage(
          `stream-user-${nextMessageCounter}`,
          branchId,
          'user',
          content,
        )
        nextMessageCounter += 1
        const assistantId = `stream-assistant-${nextMessageCounter}`
        nextMessageCounter += 1

        const existing = messagesByBranch.get(branchId) ?? []
        messagesByBranch.set(branchId, [...existing, userMessage])

        yield { type: 'token' as const, delta: 'Streamed ' }
        yield { type: 'token' as const, delta: 'reply.' }

        const assistantMessage = makeChatTestMessage(
          assistantId,
          branchId,
          'assistant',
          'Streamed reply.',
        )
        messagesByBranch.set(branchId, [
          ...(messagesByBranch.get(branchId) ?? []),
          assistantMessage,
        ])

        yield { type: 'done' as const, message_id: assistantId }
      })
  })

  afterEach(() => {
    cleanup()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    forceRouterRerender = null
  })

  it('mounts canvas-primary shell with fixture thread and branches', async () => {
    renderGoldenPathShell()

    expect(await screen.findByRole('navigation', { name: /history/i })).toBeTruthy()
    expect(screen.getByRole('main')).toBeTruthy()
    expect(screen.queryByRole('complementary', { name: /transcript/i })).toBeNull()
    expect(await screen.findByTestId('chat-branch-canvas')).toBeTruthy()
    expect(listThreadBranches).toHaveBeenCalledWith(FIXTURE_THREAD_ID)
  })

  it('updates branch search param when active branch changes', async () => {
    branchesState = [
      makeChatTestBranch(1, null, 'root'),
      makeChatTestBranch(2, 1, 'root.a', '1-2'),
    ]
    messagesByBranch.set(
      2,
      cloneMessages(
        CHAT_TEST_MESSAGES.filter((message) => message.branch_id === 2),
      ),
    )

    renderGoldenPathShell()

    await waitForCanvasReady()

    fireEvent.click(screen.getByRole('button', { name: 'root.a' }))

    await waitFor(() => {
      expect(mockSearch.branch).toBe(2)
    })
  })

  it('renders inherited fork divider on child branch nodes', async () => {
    branchesState = [
      makeChatTestBranch(1, null, 'root'),
      makeChatTestBranch(2, 1, 'root.a', '1-2'),
    ]
    messagesByBranch.set(
      2,
      cloneMessages(
        CHAT_TEST_MESSAGES.filter((message) => message.branch_id === 2),
      ),
    )
    mockSearch = { thread: FIXTURE_THREAD_ID, branch: 2 }

    renderGoldenPathShell()

    expect(
      await screen.findByLabelText('Continued from fork'),
    ).toBeTruthy()
  })

  it('streams assistant reply on the active node composer send', async () => {
    renderGoldenPathShell()
    await waitForCanvasReady()
    await screen.findByLabelText('Message this branch')

    sendComposerMessage('Parent follow-up')

    await waitFor(() => {
      expect(streamBranchMessage).toHaveBeenCalledWith(
        1,
        'Parent follow-up',
        expect.objectContaining({ signal: expect.any(AbortSignal) }),
      )
    })

    expect(await screen.findByText('Streamed reply.')).toBeTruthy()
  })

  it('forks from assistant bubble and activates the new child branch', async () => {
    renderGoldenPathShell()
    await waitForCanvasReady()
    await screen.findByText(/Happy to help! Fork any assistant reply/)

    fireEvent.click(
      getForkButtonForMessage(
        getActiveChatNode(),
        /Happy to help! Fork any assistant reply/,
      ),
    )

    await waitFor(() => {
      expect(forkBranch).toHaveBeenCalled()
      expect(mockSearch.branch).toBe(2)
    })

    expect(
      await screen.findByLabelText('Continued from fork'),
    ).toBeTruthy()
  })

  it('streams only on the activated child branch after fork', async () => {
    branchesState = [
      makeChatTestBranch(1, null, 'root'),
      makeChatTestBranch(2, 1, 'root.a', '1-2'),
    ]
    messagesByBranch.set(2, [])
    mockSearch = { thread: FIXTURE_THREAD_ID, branch: 2 }

    renderGoldenPathShell()
    await waitForCanvasReady()
    await screen.findByLabelText('Message this branch')

    sendComposerMessage('Child detour')

    await waitFor(() => {
      expect(streamBranchMessage).toHaveBeenCalledWith(
        2,
        'Child detour',
        expect.any(Object),
      )
    })
  })

  it('shows merge_block in parent after merge completes', async () => {
    branchesState = [
      makeChatTestBranch(1, null, 'root'),
      makeChatTestBranch(2, 1, 'root.a', '1-2'),
    ]
    messagesByBranch.set(2, [
      makeChatTestMessage('2-1', 2, 'user', 'Child insight'),
      makeChatTestMessage('2-2', 2, 'assistant', 'Child answer'),
    ])
    mockSearch = { thread: FIXTURE_THREAD_ID, branch: 2 }

    getMergeEvent.mockImplementation(async () => {
      mergeEventStatus = 'succeeded'
      messagesByBranch.set(1, [
        ...(messagesByBranch.get(1) ?? []),
        {
          id: 'merge-block-1',
          branch_id: 1,
          role: 'assistant',
          content: 'Merged summary from child.',
          kind: 'merge_block',
          metadata_json: {
            source_branch_id: 2,
            source_branch_path: 'root.a',
            merge_event_id: 42,
          },
          created_at: '2026-06-03T00:01:00.000Z',
        },
      ])
      return {
        id: 42,
        target_branch_id: 1,
        source_branch_id: 2,
        status: 'succeeded' as const,
        attempt_count: 1,
        last_error: null,
        next_retry_at: null,
        dlq_at: null,
        created_at: '2026-06-03T00:00:00.000Z',
      }
    })

    renderGoldenPathShell()
    await waitForCanvasReady()
    await screen.findByLabelText('Message this branch')

    fireEvent.click(within(getActiveChatNode()).getByLabelText('Merge back'))

    await waitFor(() => {
      expect(mergeBranch).toHaveBeenCalled()
    })

    mockSearch = { thread: FIXTURE_THREAD_ID, branch: 1 }
    forceRouterRerender?.()

    expect(await screen.findByText('Merged from branch')).toBeTruthy()
    expect(screen.getByText('Merged summary from child.')).toBeTruthy()
  })

  it('renders send composer only on the active node', async () => {
    branchesState = [
      makeChatTestBranch(1, null, 'root'),
      makeChatTestBranch(2, 1, 'root.a', '1-2'),
    ]
    messagesByBranch.set(
      2,
      cloneMessages(
        CHAT_TEST_MESSAGES.filter((message) => message.branch_id === 2),
      ),
    )
    mockSearch = { thread: FIXTURE_THREAD_ID, branch: 1 }

    renderGoldenPathShell()
    await waitForCanvasReady()

    const composers = screen.getAllByLabelText('Message this branch')
    expect(composers).toHaveLength(1)

    const activeNode = composers[0]!.closest('[data-testid="chat-branch-node"]')
    expect(activeNode).toBeTruthy()

    const nodes = screen.getAllByTestId('chat-branch-node')
    expect(nodes.length).toBeGreaterThan(1)
    for (const node of nodes) {
      if (node === activeNode) {
        continue
      }
      expect(within(node).queryByLabelText('Message this branch')).toBeNull()
    }
  })
})
