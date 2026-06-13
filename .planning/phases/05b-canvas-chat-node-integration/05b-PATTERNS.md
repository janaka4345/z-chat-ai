# Phase 5b: Canvas Chat Node Integration - Pattern Map

**Mapped:** 2026-06-13
**Files analyzed:** 22 new/modified (+ 5 Wave 4 deletes)
**Analogs found:** 19 / 22

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `backend/app/schemas/branches.py` | model | transform | `backend/app/schemas/branches.py` (existing `BranchResponse`) | exact |
| `backend/app/persistence/graph_repository.py` | service | CRUD | `list_branches_keyset` + `load_branch_ancestry_chain` in same file | exact |
| `backend/app/api/branches.py` | controller | request-response | `list_thread_branches` in same file | exact |
| `backend/tests/test_api_read_routes.py` | test | request-response | `test_branch_messages_include_merge_block` + `test_api_fork.py::test_fork_records_lineage` | role-match |
| `frontend/src/lib/api-client.ts` | config | transform | existing `BranchSummary` type in same file | exact |
| `frontend/src/features/canvas/chat/chat-branch-canvas.tsx` | component | event-driven | `frontend/src/features/canvas/branch-canvas.tsx` + `frontend/src/features/new-ui/chat-canvas.tsx` | exact |
| `frontend/src/features/canvas/chat/chat-branch-node.tsx` | component | streaming | `frontend/src/features/new-ui/chat-branch-node.tsx` + `frontend/src/features/canvas/transcript-panel.tsx` | exact |
| `frontend/src/features/canvas/chat/lib/branch-display.ts` | utility | transform | `frontend/src/features/new-ui/lib/branch-display.ts` | exact |
| `frontend/src/features/canvas/chat/lib/chat-graph-layout.ts` | utility | transform | `frontend/src/features/new-ui/lib/chat-graph-layout.ts` + `frontend/src/features/canvas/lib/graph-layout.ts` | exact |
| `frontend/src/features/canvas/hooks/use-branch-message-segments.ts` | hook | CRUD | `frontend/src/features/canvas/hooks/use-branch-graph.ts` + `use-message-stream.ts` | role-match |
| `frontend/src/features/canvas/app-shell.tsx` | component | request-response | same file (Phase 5 three-column shell) | exact |
| `frontend/src/features/canvas/fork-button.tsx` | component | request-response | same file (Phase 5 fork mutation) | exact |
| `frontend/src/features/canvas/constants.ts` | config | — | `frontend/src/features/new-ui/constants.ts` + existing `constants.ts` | exact |
| `frontend/src/features/canvas/shell.test.tsx` | test | — | same file | exact |
| `frontend/src/features/canvas/canvas-golden-path.test.tsx` | test | event-driven | `frontend/src/features/canvas/branch-canvas.test.tsx` + `fork-affordance.test.tsx` | partial |
| `frontend/src/features/canvas/chat/lib/branch-display.test.ts` | test | transform | `frontend/src/features/new-ui/lib/chat-graph-layout.test.ts` (segment tests) | exact |
| `frontend/src/features/canvas/chat/lib/chat-graph-layout.test.ts` | test | transform | `frontend/src/features/new-ui/lib/chat-graph-layout.test.ts` | exact |
| `frontend/src/features/canvas/chat/chat-branch-node.tsx` (`useUpdateNodeInternals`) | hook integration | event-driven | **No analog** — see RESEARCH Pattern 4 | no analog |
| `frontend/src/routes/index.tsx` | route | — | unchanged; swap via `app-shell.tsx` `CanvasSlot` | exact |
| `frontend/src/features/canvas/branch-canvas.tsx` | component | — | **Delete Wave 4** — replaced by chat canvas | superseded |
| `frontend/src/features/canvas/branch-node.tsx` | component | — | **Delete Wave 4** — replaced by chat node | superseded |
| `frontend/src/features/canvas/transcript-panel.tsx` | component | — | **Delete Wave 4** — patterns lifted first | superseded |

---

## Pattern Assignments

### `backend/app/schemas/branches.py` (model, transform)

**Analog:** existing `BranchResponse` in same file

**Schema field pattern** (lines 10–19):

```python
class BranchResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    thread_id: uuid.UUID
    parent_branch_id: int | None
    path: str
    created_at: datetime
    is_streaming: bool
    stream_started_at: datetime | None
```

**Add field** (mirror nullable lineage — root branches have no fork event):

```python
    fork_source_message_id: uuid.UUID | None = None
```

---

### `backend/app/persistence/graph_repository.py` (service, CRUD)

**Analog:** `list_branches_keyset` (lines 475–517) + join model from `ForkEvent` (lines 119–151 in `models/graph.py`)

**Current list query** (lines 489–517):

```python
        stmt = (
            select(Branch)
            .where(Branch.thread_id == thread_id)
            .order_by(Branch.created_at.asc(), Branch.id.asc())
            .limit(limit)
        )
        # ... keyset cursor filter ...
        result = await session.execute(stmt)
        return list(result.scalars().all())
```

**Core JOIN pattern** (adapt from RESEARCH; `ForkEvent.child_branch_id` is the join key):

```python
stmt = (
    select(Branch, ForkEvent.source_message_id)
    .outerjoin(ForkEvent, ForkEvent.child_branch_id == Branch.id)
    .where(Branch.thread_id == thread_id)
    .order_by(Branch.created_at.asc(), Branch.id.asc())
    .limit(limit)
)
# Return list[tuple[Branch, uuid.UUID | None]] or a small dataclass
```

**Ancestry walk analog** (lines 672–687 — client hook mirrors this in memory):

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

---

### `backend/app/api/branches.py` (controller, request-response)

**Analog:** `list_thread_branches` (lines 40–71)

**Auth + repo call pattern** (lines 44–71):

```python
async def list_thread_branches(
    thread_id: uuid.UUID,
    user: Annotated[CurrentUser, Depends(get_current_user)],
    session: DbSession,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
    after_created_at: Annotated[datetime | None, Query()] = None,
    after_id: Annotated[int | None, Query()] = None,
) -> list[BranchResponse]:
    route = f"GET /api/v1/threads/{thread_id}/branches"
    await authorize_thread_owner(
        session,
        thread_id,
        user,
        request_id=_request_id(),
        route=route,
    )
    repo = GraphRepository()
    try:
        branches = await repo.list_branches_keyset(...)
    except ValueError as exc:
        raise validation_error(message=str(exc)) from exc
    return [BranchResponse.model_validate(branch) for branch in branches]
```

**Mapping change:** after repo returns `(Branch, source_message_id)` tuples, construct responses explicitly:

```python
return [
    BranchResponse(
        **BranchResponse.model_validate(branch).model_dump(),
        fork_source_message_id=source_message_id,
    )
    for branch, source_message_id in rows
]
```

Do not change auth or route shape — only enrich payload.

---

### `backend/tests/test_api_read_routes.py` (test, request-response)

**Analog:** `test_branch_messages_include_merge_block` (lines 70–101) + fork lineage from `test_api_fork.py` (lines 40–68)

**Read-route test scaffold** (lines 70–101):

```python
@pytest.mark.asyncio
async def test_branch_messages_include_merge_block(
    api_client: AsyncClient,
    db_session: AsyncSession,
) -> None:
    _thread, branches, _messages = await seed_branch_chain(db_session, depth=2)
    parent, child = branches[0], branches[1]
    # ... setup ...
    response = await api_client.get(
        f"/api/v1/branches/{parent.id}/messages",
        headers=_owner_headers(),
    )
    assert response.status_code == 200
    messages = response.json()
    merge_blocks = [m for m in messages if m["kind"] == "merge_block"]
    assert len(merge_blocks) == 1
```

**Fork creates real `fork_events` row** (from `test_api_fork.py`, lines 47–67):

```python
    response = await api_client.post(
        f"/api/v1/branches/{branch.id}/fork",
        headers=_owner_headers(),
        json={
            "source_message_id": str(message.id),
            "client_request_id": "fork-lineage-1",
        },
    )
    assert response.status_code == 201
    child_branch_id = response.json()["branch"]["id"]
    fork_event = (
        await db_session.execute(
            select(ForkEvent).where(
                ForkEvent.source_branch_id == branch.id,
                ForkEvent.source_message_id == message.id,
                ForkEvent.client_request_id == "fork-lineage-1",
            )
        )
    ).scalar_one()
```

**New test:** fork via API (not `seed_branch_chain` alone — chain helper uses `add_child_branch` without `fork_events`), then `GET /threads/{id}/branches` and assert child has `fork_source_message_id == str(message.id)`, root has `null`.

---

### `frontend/src/lib/api-client.ts` (config, transform)

**Analog:** existing `BranchSummary` (lines 9–17)

```typescript
export type BranchSummary = {
  id: number
  thread_id: string
  parent_branch_id: number | null
  path: string
  created_at: string
  is_streaming: boolean
  stream_started_at: string | null
}
```

**Add:**

```typescript
  fork_source_message_id: string | null
```

No fetch logic change — JSON deserializes new field automatically once backend ships Wave 0.

---

### `frontend/src/features/canvas/chat/chat-branch-canvas.tsx` (component, event-driven)

**Analog (production wiring):** `frontend/src/features/canvas/branch-canvas.tsx`
**Analog (fitView + chat nodes):** `frontend/src/features/new-ui/chat-canvas.tsx`

**React Flow host pattern** from `branch-canvas.tsx` (lines 148–197):

```typescript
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
```

**Replace** `useBranchGraph` + `BranchNode` with chat layout hook + `ChatBranchNode`; keep `ReactFlowProvider`, depth-collapse `expandedBranchIds` state (lines 167–182), and `CanvasMinimap`.

**fitView choreography** from prototype `chat-canvas.tsx` (lines 95–118) — adapt padding to CONTEXT D-05/D-07:

```typescript
  useEffect(() => {
    if (nodes.length === 0) return
    const duration = prefersReducedMotion() ? 0 : FIT_VIEW_DURATION_MS

    if (!hasExplicitBranchParam && !hasFitOverview.current) {
      hasFitOverview.current = true
      void fitView({ padding: 0.2, duration })  // D-05 overview all nodes
      return
    }

    void fitView({
      nodes: [{ id: String(activeBranchId) }],
      padding: 0.25,  // D-07 single-node center
      duration,
    })
  }, [activeBranchId, fitView, hasExplicitBranchParam, nodes])
```

**Production props:** accept `threadId`, `activeBranchId`, `onActiveBranchChange` like `BranchCanvasProps` (lines 24–30); use `useActiveBranch` at shell level, not `useNewUiBranch`.

---

### `frontend/src/features/canvas/chat/chat-branch-node.tsx` (component, streaming)

**Analog (node anatomy):** `frontend/src/features/new-ui/chat-branch-node.tsx`
**Analog (live chat controls):** `frontend/src/features/canvas/transcript-panel.tsx` + `app-shell.tsx` `TranscriptSlot`

**Fork handle + invisible Handle** from prototype (lines 131–136):

```typescript
            <Handle
              type="source"
              id={forkHandleId(message.id)}
              position={Position.Right}
              className="!-right-3 !top-1/2 !size-2 !-translate-y-1/2 !border-[#0D9488] !bg-[#0D9488] opacity-0"
            />
```

**Scroll reset on branch switch** from prototype (lines 179–184):

```typescript
  useEffect(() => {
    if (!isActive || scrollRef.current === null) {
      return
    }
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight
  }, [isActive, segments])
```

**Wire live controls** from `TranscriptSlot` (lines 237–258 in `app-shell.tsx`):

```typescript
      <StreamLockStrip visible={streamLocked} />
      <Composer
        onSend={stream.send}
        disabled={streamLocked}
        isStreaming={stream.isStreaming}
      />
```

**Assistant row fork** from `transcript-panel.tsx` (imports lines 5–6, `ForkButton` usage pattern):

```typescript
import { ForkButton } from '#/features/canvas/fork-button.tsx'
// Per assistant message when isActive && FORKABLE_ROLES.has(role):
<ForkButton
  branchId={branchId}
  threadId={threadId}
  sourceMessageId={message.id}
  isStreaming={isStreaming}
  setActiveBranchId={setActiveBranchId}
/>
```

**Merge header in child nodes** — lift `TranscriptPanel` merge stack (lines 50–59, 86–100): `useMergePoll`, `useMergeBackMutation`, `MergeBackControl`, `MergeDlqBanner`, `MergeFailureInline`.

**Title derivation** — copy from `graph-layout.ts` (lines 25–28):

```typescript
    const segments = branch.path.split('.').filter(Boolean)
    const last = segments[segments.length - 1]
    const title =
      last !== undefined && last.length > 0 ? `Branch ${last}` : 'Root'
```

**Depth-collapse chevron** — copy button pattern from `branch-node.tsx` (lines 40–48).

---

### `frontend/src/features/canvas/chat/lib/branch-display.ts` (utility, transform)

**Analog:** `frontend/src/features/new-ui/lib/branch-display.ts` (promote verbatim with type swaps)

**Handle id helper** (lines 7–9):

```typescript
export function forkHandleId(messageId: string): string {
  return `fork-${messageId}`;
}
```

**Children map — swap field name** (lines 11–25):

```typescript
export function getChildrenByForkMessage(
  branches: readonly BranchSummary[],
): Map<string, number[]> {
  const map = new Map<string, number[]>();
  for (const branch of branches) {
    if (branch.fork_source_message_id === null) continue;
    const list = map.get(branch.fork_source_message_id) ?? [];
    list.push(branch.id);
    map.set(branch.fork_source_message_id, list);
  }
  return map;
}
```

**Segment builder** (lines 65–113): keep algorithm; replace `MockBranch`/`MockMessage` with `BranchSummary`/`MessageSummary`; use `message.branch_id` instead of `message.branchId`.

---

### `frontend/src/features/canvas/chat/lib/chat-graph-layout.ts` (utility, transform)

**Analog:** `frontend/src/features/new-ui/lib/chat-graph-layout.ts` + title logic from `graph-layout.ts`

**Message-anchored edges** (prototype lines 34–52):

```typescript
    edges.push({
      id: `${parentId}-${branch.id}-${branch.forkSourceMessageId}`,
      source: String(parentId),
      sourceHandle: forkHandleId(branch.forkSourceMessageId),
      target: String(branch.id),
      targetHandle: "target",
      type: "smoothstep",
      style: { stroke: "#94A3B8", strokeWidth: 2 },
    });
```

**Dagre layout at 360×480** (lines 58–75):

```typescript
  graph.setGraph({
    rankdir: direction,
    nodesep: 80,
    ranksep: 120,
    marginx: 48,
    marginy: 48,
  });
  for (const node of nodes) {
    graph.setNode(node.id, { width: CHAT_NODE_W, height: CHAT_NODE_H });
  }
```

**Integrate depth-collapse:** wrap with `filterBranchesForCollapse` from `depth-collapse.ts` before `buildChatFlowElements` — same as `useBranchGraph` (lines 37–42).

**Mobile active width (D-19):** pass per-node width into dagre when active branch on `<768px` — no analog; parameterize `CHAT_NODE_W` for active node id only.

---

### `frontend/src/features/canvas/hooks/use-branch-message-segments.ts` (hook, CRUD)

**Analog:** `use-branch-graph.ts` (branch list query) + `use-message-stream.ts` (per-branch messages query + invalidation)

**Branch list query** from `use-branch-graph.ts` (lines 23–27):

```typescript
  const branchesQuery = useQuery({
    queryKey: queryKeys.branches(threadId ?? ''),
    queryFn: () => listThreadBranches(threadId!),
    enabled: threadId !== undefined && options?.branchesOverride === undefined,
  })
```

**Per-branch messages query** from `use-message-stream.ts` (lines 68–72):

```typescript
  const messagesQuery = useQuery({
    queryKey: queryKeys.messages(branchId ?? 0),
    queryFn: () => listBranchMessages(branchId!),
    enabled: branchId !== undefined,
  })
```

**Query keys** from `query-keys.ts` (lines 1–6):

```typescript
export const queryKeys = {
  threads: ['threads'] as const,
  branches: (threadId: string) => ['threads', threadId, 'branches'] as const,
  messages: (branchId: number) => ['branches', branchId, 'messages'] as const,
  mergeEvent: (id: number | 'idle') => ['merge-events', id] as const,
}
```

**New hook responsibilities (no existing `useQueries`/`prefetchQuery` in repo):**

1. `buildAncestorChain(branchId, branches)` — client mirror of `load_branch_ancestry_chain` using `parent_branch_id`.
2. On `activeBranchId` change — `queryClient.prefetchQuery` for each ancestor id (D-01).
3. For a visible `branchId` — `useQuery` messages when first activated (D-02); compose via `buildBranchDisplaySegments`.
4. Export `{ segments, isLoading, childrenByForkMessage }` for canvas nodeTypes closure.

**Invalidation** — extend fork/stream patterns:

```typescript
// use-message-stream.ts lines 114–121 (stream done)
await queryClient.invalidateQueries({
  queryKey: queryKeys.messages(branchId),
})
await queryClient.invalidateQueries({
  queryKey: queryKeys.branches(threadId),
})
```

---

### `frontend/src/features/canvas/app-shell.tsx` (component, request-response)

**Analog:** same file — surgical removal of transcript column

**Three-column grid to replace** (lines 175–180):

```typescript
  const gridClass =
    layoutMode === 'desktop'
      ? 'lg:grid lg:grid-cols-[minmax(188px,220px)_minmax(0,1fr)_minmax(280px,360px)] lg:gap-6'
      : layoutMode === 'tablet'
        ? 'md:grid md:grid-cols-[188px_minmax(0,1fr)_minmax(280px,320px)] md:gap-4'
        : 'flex flex-col gap-4'
```

**Target two-column** (RESEARCH Pattern 6):

```typescript
'lg:grid lg:grid-cols-[minmax(188px,220px)_minmax(0,1fr)] lg:gap-6'
// tablet: 'md:grid md:grid-cols-[188px_minmax(0,1fr)] md:gap-4'
```

**Remove:** `transcript` prop/slot, `TranscriptSlot`, transcript `Sheet` in mobile toolbar (lines 146–171), `transcriptOpen` state, complementary landmark (lines 110–121).

**CanvasSlot swap** (lines 200–210):

```typescript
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
```

Replace `BranchCanvas` → `ChatBranchCanvas`; move `useMessageStream` + `Composer` into active `ChatBranchNode` (Wave 3), not shell.

---

### `frontend/src/features/canvas/fork-button.tsx` (component, request-response)

**Analog:** same file — extend `onSuccess` invalidation

**Current pattern** (lines 39–46):

```typescript
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.branches(threadId),
      })
      setActiveBranchId(result.branch.id)
    },
```

**Add per D-03 / RESEARCH:**

```typescript
      await queryClient.invalidateQueries({
        queryKey: queryKeys.messages(branchId),
      })
```

Optional `onForkSuccess?: () => void` callback for parent node `useUpdateNodeInternals`.

---

### `frontend/src/features/canvas/constants.ts` (config)

**Analog:** `frontend/src/features/new-ui/constants.ts` + existing canvas constants

**Existing** (lines 1–5):

```typescript
export const CANVAS_COLLAPSE_DEPTH = 3
export const FIT_VIEW_DURATION_MS = 180
export const MERGE_POLL_INTERVAL_MS = 2000
export const NODE_W = 220
export const NODE_H = 72
```

**Add from prototype:**

```typescript
export const CHAT_NODE_W = 360
export const CHAT_NODE_H = 480
```

Keep `NODE_W`/`NODE_H` until Wave 4 delete of compact nodes.

---

### `frontend/src/features/canvas/shell.test.tsx` (test)

**Analog:** same file — update landmark assertions

**Current three-column assertion** (lines 51–58):

```typescript
    expect(screen.getByRole('navigation', { name: /history/i })).toBeTruthy()
    expect(screen.getByRole('main')).toBeTruthy()
    expect(screen.getByRole('complementary', { name: /transcript/i })).toBeTruthy()
    expect(screen.getByText('Transcript slot')).toBeTruthy()
```

**After CAN5B-08:** remove `complementary` / transcript slot expectations; pass two slots only to `AppShellLayout`.

---

### `frontend/src/features/canvas/canvas-golden-path.test.tsx` (test, event-driven)

**Analog:** `branch-canvas.test.tsx` (QueryClient + ResizeObserver mock) + `fork-affordance.test.tsx`

**Test harness** from `branch-canvas.test.tsx` (lines 8–23):

```typescript
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <div style={{ width: 800, height: 600 }}>
        <BranchCanvas ... branchesOverride={branches} />
      </div>
    </QueryClientProvider>,
  )
```

**Golden-path scope:** mount `CanvasHome` or `ChatBranchCanvas` with `branchesOverride` including `fork_source_message_id`; MSW or fixture messages; assert fork divider segment, merge_block render, navigation updates URL. No Playwright analog in repo.

---

### `frontend/src/features/canvas/chat/lib/*.test.ts` (test, transform)

**Analog:** `frontend/src/features/new-ui/lib/chat-graph-layout.test.ts`

**Edge handle assertion** (from test file — `sourceHandle` pattern):

```typescript
expect(edges[0].sourceHandle).toBe(forkHandleId(expectedMessageId));
```

Update imports from `#/features/canvas/chat/lib/...`; swap mock data fixtures to include `fork_source_message_id` on `BranchSummary`.

---

## Shared Patterns

### TanStack Query cache keys + invalidation

**Source:** `frontend/src/lib/query-keys.ts`, `use-message-stream.ts`, `fork-button.tsx`, `history-rail.tsx`
**Apply to:** `use-branch-message-segments.ts`, `ChatBranchCanvas`, extended `ForkButton`

```typescript
// Invalidate on fork success, merge completion, stream done (D-03)
await queryClient.invalidateQueries({ queryKey: queryKeys.branches(threadId) })
await queryClient.invalidateQueries({ queryKey: queryKeys.messages(branchId) })
```

### Active branch URL sync

**Source:** `frontend/src/features/canvas/hooks/use-active-branch.ts` (lines 8–55)
**Apply to:** all navigation (canvas click, breadcrumbs, minimap, fork-port jump, post-fork)

```typescript
  const setActiveBranchId = (id: number | undefined) => {
    mergeSearch({ branch: id })
  }
```

### Invalid branch param fallback

**Source:** `frontend/src/features/canvas/history-rail.tsx` (lines 61–85)

```typescript
    const branchExists = branchesQuery.data.some((b) => b.id === activeBranchId)
    if (!branchExists) {
      setActiveBranchId(branchesQuery.data[0]?.id)
    }
  // ...
    setActiveBranchId(branchesQuery.data[0]?.id)  // when no ?branch=
```

### API error envelope + toast

**Source:** `frontend/src/features/canvas/fork-button.tsx` (lines 47–75)
**Apply to:** fork in chat node, merge in child header

```typescript
      if (
        typeof body === 'object' &&
        body !== null &&
        'code' in body &&
        (body as { code: unknown }).code === 'STREAM_LOCK_ACTIVE'
      ) {
        toast.error(`${message} ${hint}`)
        return
      }
```

### Backend ownership on list routes

**Source:** `backend/app/api/branches.py` (lines 53–58)
**Apply to:** Wave 0 — no change to auth; only enrich response

```python
    await authorize_thread_owner(
        session,
        thread_id,
        user,
        request_id=_request_id(),
        route=route,
    )
```

### React Flow custom node conventions

**Source:** `branch-node.tsx`, prototype `chat-branch-node.tsx`
**Apply to:** `ChatBranchNode`

- `memo` + `displayName`
- `nodrag nopan` on scrollable message list
- `nowheel` when active
- `data-testid="chat-branch-node"`
- Target handle id `"target"` for edges

### fitView + reduced motion

**Source:** `branch-canvas.tsx` (lines 32–37, 88–92), `constants.ts` `FIT_VIEW_DURATION_MS`

```typescript
function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
void fitView({
  duration: prefersReducedMotion() ? 0 : FIT_VIEW_DURATION_MS,
  padding: 0.25,
})
```

---

## No Analog Found

| File / Concern | Role | Data Flow | Reason |
|----------------|------|-----------|--------|
| `useUpdateNodeInternals` in `ChatBranchNode` | hook integration | event-driven | Zero usages in repo; React Flow docs pattern only (RESEARCH Pattern 4) |
| `use-branch-message-segments.ts` prefetch | hook | CRUD | No `prefetchQuery`/`useQueries` in frontend yet — compose from `useQuery` patterns above |
| `canvas-golden-path.test.tsx` full integration | test | event-driven | No MSW canvas integration test exists; scaffold from `branch-canvas.test.tsx` |
| Mobile dagre re-layout (D-19) | utility | transform | Fixed 360px layout only today; parameterize width per active node |

**RESEARCH fallback for handle drift** (planner reference when no codebase analog):

```typescript
import { useUpdateNodeInternals } from "@xyflow/react";

const updateNodeInternals = useUpdateNodeInternals();

useEffect(() => {
  updateNodeInternals(String(data.branchId));
}, [segments, childrenByForkMessage, isActive, updateNodeInternals, data.branchId]);

const onScroll = () => {
  requestAnimationFrame(() => updateNodeInternals(String(data.branchId)));
};
```

---

## Metadata

**Analog search scope:** `frontend/src/features/canvas/**`, `frontend/src/features/new-ui/**`, `backend/app/**`, `backend/tests/test_api_read_routes.py`, `backend/tests/test_api_fork.py`, `frontend/src/lib/api-client.ts`
**Files scanned:** ~52 frontend feature files + 40 backend app files
**Pattern extraction date:** 2026-06-13
