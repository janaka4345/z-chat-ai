# Phase 5: Canvas UI — Shell, Topology, Navigation - Pattern Map

**Mapped:** 2026-06-03
**Files analyzed:** 35
**Analogs found:** 28 / 35

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `frontend/src/features/canvas/app-shell.tsx` | component | request-response | `frontend/src/lib/home-shell.tsx` | exact |
| `frontend/src/features/canvas/history-rail.tsx` | component | CRUD | `frontend/src/lib/home-shell.tsx` (nav landmark) | partial |
| `frontend/src/features/canvas/branch-canvas.tsx` | component | transform | — (React Flow new) | no analog |
| `frontend/src/features/canvas/branch-node.tsx` | component | transform | `frontend/src/lib/home-shell.tsx` (card tokens) | partial |
| `frontend/src/features/canvas/canvas-minimap.tsx` | component | event-driven | `frontend/src/features/canvas/branch-canvas.tsx` (inline MiniMap) | partial |
| `frontend/src/features/canvas/branch-breadcrumbs.tsx` | component | event-driven | `frontend/src/components/ai-elements/message.tsx` (MessageBranch nav) | role-match |
| `frontend/src/features/canvas/transcript-panel.tsx` | component | CRUD + streaming | `frontend/src/lib/home-shell.tsx` + `message.tsx` | partial |
| `frontend/src/features/canvas/composer.tsx` | component | request-response | `frontend/src/components/ui/button.tsx` | role-match |
| `frontend/src/features/canvas/fork-button.tsx` | component | request-response | `frontend/src/components/ai-elements/message.tsx` (`MessageAction`) | exact |
| `frontend/src/features/canvas/merge-block.tsx` | component | transform | `frontend/src/components/ai-elements/message.tsx` (`MessageContent`) | role-match |
| `frontend/src/features/canvas/merge-progress.tsx` | component | event-driven | — (inline progress new) | no analog |
| `frontend/src/features/canvas/stream-lock-strip.tsx` | component | pub-sub | `frontend/src/components/ui/tooltip.tsx` (disabled + hint) | partial |
| `frontend/src/features/canvas/hooks/use-active-branch.ts` | hook | event-driven | `frontend/src/routes/index.tsx` + `frontend/src/env.ts` (Zod) | partial |
| `frontend/src/features/canvas/hooks/use-branch-graph.ts` | hook | transform | `backend/tests/test_branch_cursor.py` (graph seeding) | role-match |
| `frontend/src/features/canvas/hooks/use-message-stream.ts` | hook | streaming | `backend/tests/conftest.py` (`consume_sse`) | data-flow-match |
| `frontend/src/features/canvas/hooks/use-merge-poll.ts` | hook | pub-sub | `backend/app/api/admin.py` (merge queue list) | partial |
| `frontend/src/features/canvas/lib/graph-layout.ts` | utility | transform | `backend/app/persistence/graph_repository.py` (`load_branch_ancestry_chain`) | role-match |
| `frontend/src/features/canvas/lib/depth-collapse.ts` | utility | transform | `backend/tests/test_branch_cursor.py` (ltree paths) | data-flow-match |
| `frontend/src/features/canvas/lib/branch-path.ts` | utility | transform | `backend/app/persistence/graph_repository.py` (`load_branch_ancestry_chain`) | exact |
| `frontend/src/features/canvas/constants.ts` | config | — | `frontend/src/env.ts` (named constants pattern) | role-match |
| `frontend/src/lib/api-client.ts` | utility | streaming | `frontend/src/lib/api-client.ts` (existing) | exact |
| `frontend/src/lib/query-keys.ts` | utility | — | — (TanStack Query keys new) | no analog |
| `frontend/src/routes/index.tsx` | route | request-response | `frontend/src/routes/index.tsx` (existing) | exact |
| `frontend/src/features/canvas/branch-canvas.test.tsx` | test | — | `frontend/src/lib/query-client-shell.test.tsx` | role-match |
| `frontend/src/features/canvas/depth-collapse.test.ts` | test | — | `backend/tests/test_branch_cursor.py` | role-match |
| `frontend/src/lib/api-client.stream.test.ts` | test | — | `frontend/src/lib/api-client.test.ts` | exact |
| `frontend/src/features/canvas/composer.test.tsx` | test | — | `frontend/src/lib/query-client-shell.test.tsx` | role-match |
| `frontend/src/features/canvas/test-fixtures.ts` | test | — | `backend/tests/conftest.py` (`seed_branch_chain`) | role-match |
| `backend/app/api/threads.py` | controller | CRUD | `backend/app/api/threads.py` (`create_thread`) | exact |
| `backend/app/api/branches.py` | controller | CRUD | `backend/app/api/branches.py` (`list_thread_branches`) | exact |
| `backend/app/api/branches.py` (messages GET) | controller | CRUD | `backend/app/api/branches.py` (`stream_branch_messages`) | role-match |
| `backend/app/api/merge_events.py` (optional) | controller | request-response | `backend/app/api/admin.py` (`list_merge_dlq`) | role-match |
| `backend/app/persistence/graph_repository.py` | service | CRUD | `graph_repository.list_branches_keyset` | exact |
| `backend/app/schemas/messages.py` | model | — | `backend/app/schemas/branches.py` (`BranchResponse`) | exact |
| `backend/tests/test_api_threads.py` | test | — | `backend/tests/test_api_threads.py` (existing) | exact |

---

## Pattern Assignments

### `frontend/src/features/canvas/app-shell.tsx` (component, request-response)

**Analog:** `frontend/src/lib/home-shell.tsx`

**Landmark shell pattern** (lines 1–48):

```tsx
export function Home() {
  return (
    <div
      className="min-h-screen font-sans text-[15px] leading-normal text-[#0F1419]"
      style={{ backgroundColor: '#F4F5F7' }}
    >
      <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-6 py-8 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)] lg:gap-6 lg:px-8">
        <nav aria-label="History" className="rounded-[10px] border border-[#E2E5EA] bg-white p-4 shadow-sm">
          {/* HistoryRail slot */}
        </nav>
        <main className="order-first flex min-h-[320px] flex-col rounded-[10px] border border-[#E2E5EA] bg-white p-6 shadow-sm lg:order-none">
          {/* BranchCanvas slot */}
        </main>
        <aside aria-label="Transcript" className="rounded-[10px] border border-[#E2E5EA] bg-white p-4 shadow-sm">
          {/* TranscriptPanel slot */}
        </aside>
      </div>
    </div>
  )
}
```

**Evolve, don't rewrite:** Keep `nav`/`main`/`aside` landmarks and token literals; replace grid with UI-SPEC breakpoints (`≥1024px` three-column, drawer/sheet below). Extract child panels into feature components; add `matchMedia` for D-17–D-19.

---

### `frontend/src/features/canvas/history-rail.tsx` (component, CRUD)

**Analog:** `frontend/src/lib/home-shell.tsx` (nav region) + `backend/app/api/branches.py` (list pattern)

**Section heading pattern** (lines 12–17):

```tsx
<h2 className="font-serif text-[24px] font-semibold leading-[1.2] text-[#0F1419]">
  History
</h2>
<p className="mt-2 text-[15px] font-normal leading-[1.5] text-[#5C6B7A]">
  Threads appear in Phase 2+
</p>
```

**API fetch pattern** — use `apiFetch` + TanStack Query; list endpoint mirrors backend branch list auth:

```python
# backend/app/api/branches.py lines 38-69
@router.get("/threads/{thread_id}/branches", response_model=list[BranchResponse])
async def list_thread_branches(...):
    await authorize_thread_owner(session, thread_id, user, ...)
    branches = await repo.list_branches_keyset(session, thread_id=thread_id, ...)
    return [BranchResponse.model_validate(branch) for branch in branches]
```

Wire `GET /api/v1/threads` (Wave 0) the same way: `authorize` → repo → `model_validate` list.

---

### `frontend/src/features/canvas/branch-canvas.tsx` (component, transform)

**Analog:** None in repo — use RESEARCH.md Pattern 2 + Pattern 3

**Performance defaults** (from `05-RESEARCH.md`):

```tsx
<ReactFlow
  nodes={visibleNodes}
  edges={visibleEdges}
  nodeTypes={nodeTypes}
  nodesDraggable={false}
  nodesConnectable={false}
  elementsSelectable
  onlyRenderVisibleElements
  onNodeClick={handleNodeClick}
  proOptions={{ hideAttribution: true }}
>
  <MiniMap position="bottom-right" />
</ReactFlow>
```

**Center-on-select** (D-04):

```tsx
const { fitView } = useReactFlow()
useEffect(() => {
  if (activeBranchId == null) return
  fitView({
    nodes: [{ id: String(activeBranchId) }],
    duration: prefersReducedMotion ? 0 : 180,
    padding: 0.2,
  })
}, [activeBranchId, fitView])
```

Import `@xyflow/react/dist/style.css` once in this file or route entry.

---

### `frontend/src/features/canvas/branch-node.tsx` (component, transform)

**Analog:** `frontend/src/lib/home-shell.tsx` (card surface tokens)

**Card surface pattern** (lines 10, 20):

```tsx
className="rounded-[10px] border border-[#E2E5EA] bg-white p-4 shadow-sm"
```

Wrap in `memo()` following `MessageResponse` pattern in `message.tsx` (lines 326–342). Add `data-testid="branch-node"` for CAN-04 render-count test. Active ring: `ring-2 ring-[#0D9488]` per UI-SPEC.

---

### `frontend/src/features/canvas/branch-breadcrumbs.tsx` (component, event-driven)

**Analog:** `frontend/src/components/ai-elements/message.tsx` (`MessageBranchPrevious` / `MessageBranchNext`)

**Segment navigation pattern** (lines 263–274):

```tsx
<Button
  aria-label="Previous branch"
  disabled={totalBranches <= 1}
  onClick={goToPrevious}
  size="icon-sm"
  type="button"
  variant="ghost"
  {...props}
>
  {children ?? <ChevronLeftIcon size={14} />}
</Button>
```

Breadcrumb segments are text buttons (not icon-only); each `onClick` calls `navigate({ search: (prev) => ({ ...prev, branch: id }) })`. Derive path from `branch-path.ts` using `load_branch_ancestry_chain` semantics.

---

### `frontend/src/features/canvas/transcript-panel.tsx` (component, CRUD + streaming)

**Analog:** `frontend/src/lib/home-shell.tsx` (aside) + `frontend/src/components/ai-elements/message.tsx`

**Message row composition** (lines 37–46, 326–340):

```tsx
export const Message = ({ className, from, ...props }: MessageProps) => (
  <div
    className={cn(
      "group flex w-full max-w-[95%] flex-col gap-2",
      from === "user" ? "is-user ml-auto justify-end" : "is-assistant",
      className
    )}
    {...props}
  />
);

export const MessageResponse = memo(
  ({ className, ...props }: MessageResponseProps) => (
    <Streamdown
      className={cn("size-full [&>*:first-child]:mt-0 [&>*:last-child]:mb-0", className)}
      plugins={streamdownPlugins}
      {...props}
    />
  ),
  (prevProps, nextProps) =>
    prevProps.children === nextProps.children &&
    nextProps.isAnimating === prevProps.isAnimating
);
```

Add `aria-live="polite"` on the scroll container wrapping messages. Merge header action and `merge-progress.tsx` live in transcript header region.

---

### `frontend/src/features/canvas/composer.tsx` (component, request-response)

**Analog:** `frontend/src/components/ui/button.tsx`

**Primary CTA button** (lines 43–55):

```tsx
function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}
```

Send button: `variant="default"` with accent override per UI-SPEC (`#0D9488`). Textarea from shadcn (install Wave 0). Keyboard: `Enter` → send, `Shift+Enter` → newline, `Esc` → dismiss overlays (D-24).

---

### `frontend/src/features/canvas/fork-button.tsx` (component, request-response)

**Analog:** `frontend/src/components/ai-elements/message.tsx` (`MessageAction`)

**Hover/focus icon + tooltip pattern** (lines 85–114):

```tsx
export const MessageAction = ({
  tooltip,
  children,
  label,
  variant = "ghost",
  size = "icon-sm",
  ...props
}: MessageActionProps) => {
  const button = (
    <Button size={size} type="button" variant={variant} {...props}>
      {children}
      <span className="sr-only">{label || tooltip}</span>
    </Button>
  );

  if (tooltip) {
    return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger>{button}</TooltipTrigger>
          <TooltipContent>
            <p>{tooltip}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return button;
};
```

Show on `group-hover` / `focus-within` of parent message row. Disable when `is_streaming`; tooltip copy: "Finish the current response before forking" (D-10). Spinner while POST fork in flight (D-12).

---

### `frontend/src/features/canvas/merge-block.tsx` (component, transform)

**Analog:** `frontend/src/components/ai-elements/message.tsx` (`MessageContent`)

**Bubble container** (lines 50–66):

```tsx
export const MessageContent = ({
  children,
  className,
  ...props
}: MessageContentProps) => (
  <div
    className={cn(
      "is-user:dark flex w-fit min-w-0 max-w-full flex-col gap-2 overflow-hidden text-sm",
      "group-[.is-user]:ml-auto group-[.is-user]:rounded-lg group-[.is-user]:bg-secondary group-[.is-user]:px-4 group-[.is-user]:py-3 group-[.is-user]:text-foreground",
      "group-[.is-assistant]:text-foreground",
      className
    )}
    {...props}
  >
    {children}
  </div>
);
```

Render when `message.kind === 'merge_block'`. Amber left border `#CA8A04` per UI-SPEC. Metadata line in IBM Plex Mono from `metadata_json` / `MergeBlockMetadata` schema.

---

### `frontend/src/features/canvas/stream-lock-strip.tsx` (component, pub-sub)

**Analog:** `frontend/src/components/ui/tooltip.tsx` + backend error envelope

**Stream lock error shape** (`backend/app/errors/exceptions.py` lines 39–54):

```python
def stream_lock_active(branch: Any = None) -> AppError:
    details: dict[str, Any] = {
        "hint": "Wait for the active stream to finish",
    }
    ...
    return AppError(
        status_code=409,
        code="STREAM_LOCK_ACTIVE",
        message="Cannot modify branch while stream is active",
        details=details,
    )
```

Slim strip above composer: "Response in progress". Map 409 toast from API `message` + `details.hint` (D-11).

---

### `frontend/src/features/canvas/hooks/use-active-branch.ts` (hook, event-driven)

**Analog:** `frontend/src/routes/index.tsx` + `frontend/src/env.ts` (Zod validation)

**Current route wiring** (lines 1–5):

```tsx
import { createFileRoute } from '@tanstack/react-router'
import { Home } from '#/lib/home-shell.tsx'

export const Route = createFileRoute('/')({ component: Home })
```

**Extend with validated search** (discretion D-05 — prefer URL):

```tsx
import { z } from 'zod'

validateSearch: z.object({
  thread: z.string().uuid().optional(),
  branch: z.coerce.number().optional(),
})
```

Hook wraps `Route.useSearch()` + `useNavigate()`; all surfaces (History, canvas, minimap, breadcrumbs) read/write via this hook only.

---

### `frontend/src/features/canvas/hooks/use-branch-graph.ts` (hook, transform)

**Analog:** `backend/tests/test_branch_cursor.py` (branch tree seeding) + `backend/app/api/branches.py`

**Branch list API contract** (`BranchResponse` in `backend/app/schemas/branches.py` lines 10–19):

```python
class BranchResponse(BaseModel):
    id: int
    thread_id: uuid.UUID
    parent_branch_id: int | None
    path: str
    created_at: datetime
    is_streaming: bool
    stream_started_at: datetime | None
```

Query key: `['threads', threadId, 'branches']`. Pipeline: fetch branches → `filterBranchesForCollapse` → build nodes/edges → `layoutBranchGraph`. Re-run layout only when branch IDs/topology change, not on pan/zoom or streaming tokens.

---

### `frontend/src/features/canvas/hooks/use-message-stream.ts` (hook, streaming)

**Analog:** `backend/tests/conftest.py` (`consume_sse`) + `frontend/src/lib/api-client.ts`

**SSE parser** (backend lines 117–128 — mirror in frontend):

```python
async def consume_sse(response: Any) -> list[dict[str, Any]]:
    """Parse SSE ``data: {...}\\n\\n`` payloads from an httpx streaming response."""
    events: list[dict[str, Any]] = []
    buffer = ""
    async for chunk in response.aiter_text():
        buffer += chunk
        while "\n\n" in buffer:
            block, buffer = buffer.split("\n\n", 1)
            for line in block.split("\n"):
                if line.startswith("data: "):
                    events.append(json.loads(line[6:]))
    return events
```

**Client fetch wrapper** (`api-client.ts` lines 10–25):

```typescript
export async function apiFetch(
  path: string,
  init: RequestInit = {},
): Promise<Response> {
  const headers = new Headers(init.headers)
  const devUserId = env.VITE_DEV_USER_ID
  if (devUserId !== undefined) {
    headers.set('X-User-Id', devUserId)
  }
  const url = `${resolveBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`
  return fetch(url, { ...init, headers })
}
```

Add `streamBranchMessage(branchId, content)` returning `AsyncGenerator` of `{ type: 'token' | 'done', ... }`. Set local `isStreaming` true until `done`; invalidate `queryKeys.messages(branchId)` on done (D-21).

---

### `frontend/src/features/canvas/hooks/use-merge-poll.ts` (hook, pub-sub)

**Analog:** `backend/app/api/admin.py` (merge event shape)

**Merge admin item schema** (`backend/app/schemas/branches.py` lines 53–64):

```python
class MergeEventAdminItem(BaseModel):
    id: int
    target_branch_id: int
    source_branch_id: int | None
    status: str
    attempt_count: int
    last_error: str | None
    next_retry_at: datetime | None
    dlq_at: datetime | None
    created_at: datetime
```

Use TanStack Query `refetchInterval: 2000` until `status === 'succeeded' | 'dlq'`. Prefer user-scoped `GET /api/v1/merge-events/{id}` (Wave 0) over admin DLQ list. Invalidate parent `queryKeys.messages(parentBranchId)` on success.

---

### `frontend/src/features/canvas/lib/graph-layout.ts` (utility, transform)

**Analog:** `backend/app/persistence/graph_repository.py` (`load_branch_ancestry_chain`)

**Ancestry walk** (lines 568–583):

```python
async def load_branch_ancestry_chain(
    self,
    session: AsyncSession,
    branch_id: int,
) -> list[Branch]:
    """Walk parent_branch_id from branch to root; returns root → leaf order."""
    chain: list[Branch] = []
    current_id: int | None = branch_id
    while current_id is not None:
        branch = await session.get(Branch, current_id)
        if branch is None:
            break
        chain.append(branch)
        current_id = branch.parent_branch_id
    chain.reverse()
    return chain
```

Client-side: build edges from `parent_branch_id`; run dagre with `rankdir: 'LR'`, `nodesep: 48`, `ranksep: 64`. Pure function — no React imports.

---

### `frontend/src/features/canvas/lib/depth-collapse.ts` (utility, transform)

**Analog:** `backend/tests/test_branch_cursor.py` (ltree path strings)

**Path-based branch identity** (lines 10–22):

```python
await repo.add_child_branch(
    db_session, thread_id=thread.id, parent_branch_id=root_branch.id, path="root.a"
)
```

Client depth = dot-segment count of `path` (`"root.a.b"` → 3). Export `CANVAS_COLLAPSE_DEPTH = 3`. Filter **before** dagre input; keep `expandedBranchIds` set for chevron expand (D-03).

---

### `frontend/src/features/canvas/lib/branch-path.ts` (utility, transform)

**Analog:** `backend/app/persistence/graph_repository.py` (`load_branch_ancestry_chain`)

Same parent-walk logic as graph-layout analog, but operating on in-memory `BranchResponse[]` from TanStack Query cache. Returns `{ id, label, path }[]` root→active for breadcrumbs (D-08).

---

### `frontend/src/features/canvas/constants.ts` (config)

**Analog:** `frontend/src/env.ts` (named export pattern)

```typescript
export const CANVAS_COLLAPSE_DEPTH = 3
export const CULL_MARGIN_PX = 120
export const FIT_VIEW_DURATION_MS = 180
export const MERGE_POLL_INTERVAL_MS = 2000
```

---

### `frontend/src/lib/api-client.ts` (utility, streaming) — MODIFY

**Analog:** Self + `backend/tests/conftest.py`

Extend existing `apiFetch`; do not create parallel fetch clients. Add `readSseJson(response: Response): AsyncGenerator<Record<string, unknown>>` mirroring `consume_sse` framing. Reuse `X-User-Id` header logic (lines 14–18).

---

### `frontend/src/lib/query-keys.ts` (utility) — NEW

**Analog:** None — first TanStack Query key factory in repo

Follow factory pattern from RESEARCH.md:

```typescript
export const queryKeys = {
  threads: ['threads'] as const,
  branches: (threadId: string) => ['threads', threadId, 'branches'] as const,
  messages: (branchId: number) => ['branches', branchId, 'messages'] as const,
  mergeEvent: (id: number) => ['merge-events', id] as const,
}
```

Provider already wired in `frontend/src/integrations/tanstack-query/root-provider.tsx` (lines 4–9).

---

### `frontend/src/routes/index.tsx` (route) — MODIFY

**Analog:** Self + `frontend/src/routes/__root.tsx` (provider context)

**Root provider pattern** (`__root.tsx` lines 47–55):

```tsx
function RootLayout() {
  const { queryClient } = Route.useRouteContext();
  return (
    <TanstackQueryProvider queryClient={queryClient}>
      <TooltipProvider>
        <Outlet />
      </TooltipProvider>
    </TanstackQueryProvider>
  );
}
```

Replace `Home` import with `AppShell` from `#/features/canvas/app-shell.tsx`. Add `validateSearch` for `thread` + `branch`. Do not edit `routeTree.gen.ts`.

---

### Test files

#### `frontend/src/lib/api-client.test.ts` (exact analog for stream tests)

**Mock fetch pattern** (lines 5–27):

```typescript
describe('apiFetch', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('{}')))
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    Object.assign(import.meta.env, ORIGINAL_ENV)
    vi.resetModules()
  })

  it('attaches X-User-Id when VITE_DEV_USER_ID is set', async () => {
    import.meta.env.VITE_DEV_USER_ID = '00000000-0000-4000-8000-000000000003'
    const { apiFetch } = await import('#/lib/api-client.ts')
    await apiFetch('/api/v1/me', { method: 'GET' })
    expect(fetch).toHaveBeenCalledOnce()
  })
})
```

#### `frontend/src/lib/query-client-shell.test.tsx` (component test analog)

**Provider wrapper** (lines 7–17):

```tsx
describe('QueryClient shell', () => {
  it('wraps Home with the same QueryClient pattern as getContext()', () => {
    const queryClient = new QueryClient()
    render(
      <QueryClientProvider client={queryClient}>
        <Home />
      </QueryClientProvider>,
    )
    expect(screen.getByText('History')).toBeTruthy()
  })
})
```

Wrap `BranchCanvas` in `ReactFlowProvider` + fixed viewport div for render-count test.

#### `backend/tests/test_api_threads.py` (API test analog for Wave 0 GET)

**Create thread test pattern** (lines 12–38):

```python
@pytest.mark.asyncio
async def test_create_thread_empty(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    response = await api_client.post(
        "/api/v1/threads",
        headers={"X-User-Id": str(OWNER_USER_ID)},
    )
    assert response.status_code == 201
    body = response.json()
    assert body["thread"]["owner_id"] == str(OWNER_USER_ID)
```

Mirror for `GET /api/v1/threads` with owner scope + pagination.

#### `backend/tests/test_branch_cursor.py` (pure function test analog)

**Repository unit test** (lines 6–43):

```python
@pytest.mark.asyncio
async def test_branch_keyset_pagination(db_session) -> None:
    repo = GraphRepository()
    thread, root_branch = await repo.create_thread_with_root_branch(db_session)
    await repo.add_child_branch(
        db_session, thread_id=thread.id, parent_branch_id=root_branch.id, path="root.a"
    )
    page_1 = await repo.list_branches_keyset(
        db_session, thread_id=thread.id, after_created_at=None, after_id=None, limit=2,
    )
    assert len(page_1) == 2
```

Use `seed_branch_chain` from `conftest.py` for `buildSyntheticBranchTree` fixture.

---

### `backend/app/api/threads.py` — ADD `GET /threads` (controller, CRUD)

**Analog:** `backend/app/api/branches.py` (`list_thread_branches`, lines 38–69)

```python
@router.get(
    "/threads/{thread_id}/branches",
    response_model=list[BranchResponse],
)
async def list_thread_branches(
    thread_id: uuid.UUID,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    session: DbSession,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    ...
) -> list[BranchResponse]:
    route = f"GET /api/v1/threads/{thread_id}/branches"
    await authorize_thread_owner(session, thread_id, user, request_id=_request_id(), route=route)
    repo = GraphRepository()
    ...
    return [BranchResponse.model_validate(branch) for branch in branches]
```

New route: `GET /threads` — filter by `user.id`, keyset on `created_at`, return `list[ThreadResponse]`. Add `list_threads_keyset` to `GraphRepository`.

---

### `backend/app/api/branches.py` — ADD `GET /branches/{id}/messages` (controller, CRUD)

**Analog:** `list_thread_branches` + `graph_repository.load_messages_for_branches`

**Existing message load** (lines 585–604):

```python
async def load_messages_for_branches(
    self,
    session: AsyncSession,
    branch_ids: list[int],
) -> list[Message]:
    stmt = select(Message).where(Message.branch_id.in_(branch_ids))
    ...
    messages.sort(key=lambda message: (branch_order[message.branch_id], message.created_at, str(message.id)))
    return messages
```

New route: `authorize_branch_owner` → load messages for single branch → cursor paginate by `created_at` → return list including `kind: merge_block`. Add `MessageResponse` Pydantic schema in `schemas/messages.py`.

---

### `backend/app/api/merge_events.py` (optional, controller, request-response)

**Analog:** `backend/app/api/admin.py` (lines 16–31)

```python
@router.get("/merge-queue/dlq", response_model=list[MergeEventAdminItem])
async def list_merge_dlq(
    user: Annotated[CurrentUser, Depends(get_current_user)],
    session: DbSession,
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
) -> list[MergeEventAdminItem]:
    repo = GraphRepository()
    events = await repo.list_dlq_merge_events(session, limit=limit)
    return [MergeEventAdminItem.model_validate(event) for event in events]
```

User-scoped single-event GET: `authorize` via merge event ownership chain → return `MergeEventAdminItem` fields for D-14–D-16 polling.

---

## Shared Patterns

### API client + auth header
**Source:** `frontend/src/lib/api-client.ts`
**Apply to:** All hooks and components that call the backend

```typescript
const headers = new Headers(init.headers)
const devUserId = env.VITE_DEV_USER_ID
if (devUserId !== undefined) {
  headers.set('X-User-Id', devUserId)
}
```

### Backend ownership gate
**Source:** `backend/app/auth/authorization.py`
**Apply to:** All new GET routes (threads, messages, merge-events)

```python
async def authorize_thread_owner(
    session: AsyncSession,
    thread_id: uuid.UUID,
    user: CurrentUser,
    request_id: str,
    route: str,
) -> Thread:
    thread = await session.get(Thread, thread_id)
    if thread is None:
        raise forbidden()
    if thread.owner_id != user.id:
        emit_authz_denied(...)
        raise forbidden()
    return thread
```

### Error envelope → toast
**Source:** `backend/app/main.py` (lines 90–98)
**Apply to:** Fork 409, merge failures, send errors

```python
@app.exception_handler(AppError)
async def app_error_handler(_request: Request, exc: AppError) -> JSONResponse:
    return JSONResponse(
        status_code=exc.status_code,
        content={
            "code": exc.code,
            "message": exc.message,
            "details": exc.details,
        },
    )
```

Client: parse JSON body on non-2xx; toast `message` + `details.hint` when present.

### Import conventions
**Source:** `frontend/src/components/ai-elements/message.tsx`, `frontend/src/lib/api-client.ts`
**Apply to:** All new frontend files

- `#/` path alias with explicit `.ts`/`.tsx` extensions
- `import type { ... }` for type-only imports (`verbatimModuleSyntax`)
- Double quotes in component files matching `message.tsx`; single quotes in route files matching `index.tsx`

### TanStack Query provider
**Source:** `frontend/src/integrations/tanstack-query/root-provider.tsx`
**Apply to:** All `useQuery` / `useMutation` hooks

```typescript
export function getContext() {
  const queryClient = new QueryClient()
  return { queryClient }
}
```

Router SSR integration already set up in `frontend/src/router.tsx` (lines 7–18).

### Context hook throw pattern
**Source:** `frontend/src/components/ai-elements/message.tsx` (lines 129–138)
**Apply to:** Any canvas-specific context (if used alongside URL state)

```typescript
const useMessageBranch = () => {
  const context = useContext(MessageBranchContext)
  if (!context) {
    throw new Error("MessageBranch components must be used within MessageBranch")
  }
  return context
}
```

### shadcn / Base UI primitives
**Source:** `frontend/src/components/ui/button.tsx`, `tooltip.tsx`
**Apply to:** fork-button, composer, drawer/sheet triggers

Use `cn()` from `#/lib/utils.ts`, `cva` variants, Lucide icons. Install drawer/sheet/sonner/textarea Wave 0 per UI-SPEC.

### SSE event contract
**Source:** `backend/app/schemas/branches.py` (lines 71–80)
**Apply to:** `use-message-stream.ts`, transcript live bubble

```python
class SseTokenEvent(BaseModel):
    type: Literal["token"] = "token"
    delta: str

class SseDoneEvent(BaseModel):
    type: Literal["done"] = "done"
    message_id: uuid.UUID
    warning: dict[str, Any] | None = None
    error: dict[str, Any] | None = None
```

### Vitest setup
**Source:** `frontend/vite.config.ts` (lines 11–15)
**Apply to:** All new frontend tests

```typescript
test: {
  environment: 'jsdom',
  passWithNoTests: true,
  setupFiles: ['./src/test/setup.ts'],
}
```

---

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `frontend/src/features/canvas/branch-canvas.tsx` | component | transform | First React Flow integration; no canvas library in repo |
| `frontend/src/features/canvas/merge-progress.tsx` | component | event-driven | No inline progress / polling UI exists yet |
| `frontend/src/lib/query-keys.ts` | utility | — | First TanStack Query key factory; provider exists but no query usage |
| shadcn `drawer`, `sheet`, `sonner`, `textarea` | component | — | Not installed; install Wave 0 — pattern from existing `ui/button` + `ui/tooltip` |

**Planner fallback:** Use `05-RESEARCH.md` Patterns 1–7 and `05-UI-SPEC.md` for React Flow, dagre, drawer/sheet, and copy contracts.

---

## Metadata

**Analog search scope:** `frontend/src/**`, `backend/app/**`, `backend/tests/**`, `.planning/phases/05-*`
**Files scanned:** 52
**Pattern extraction date:** 2026-06-03
