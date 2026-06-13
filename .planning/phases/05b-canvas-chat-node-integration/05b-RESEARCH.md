# Phase 5b: Canvas Chat Node Integration - Research

**Researched:** 2026-06-13
**Domain:** React Flow chat-in-node canvas, client-composed message segments, branch list API lineage, two-column shell cutover
**Confidence:** HIGH (prototype + Phase 5 patterns); MEDIUM (handle-drift mitigation tuning, CAN5B-12 frontend golden-path shape)

## Summary

Phase 5b promotes the validated `/ui-new` prototype into production at `/`: **360×480 chat branch nodes** on React Flow with **message-anchored fork ports**, a **History · Canvas two-column shell** (transcript removed), and **live SSE/fork/merge** inside the active node. The work splits cleanly into **Wave 0 backend lineage** (`fork_source_message_id` on branch list — the graph-edge blocker) and **Waves 1–4 frontend promotion** (`features/new-ui/` → `features/canvas/chat/`) wired to existing Phase 5 hooks (`useActiveBranch`, `useMessageStream`, `ForkButton`, merge poll patterns).

The prototype already proves the hard UX hypotheses: dagre L→R at 360×480, `sourceHandle: fork-{messageId}` edges, inherited-prefix segments with divider, fork port navigation, and overview-first `fitView`. Production gaps are **API field exposure**, **TanStack Query segment prefetch**, **shell surgery**, **`useUpdateNodeInternals` for handle drift**, and **test migration** (move Vitest from `new-ui/` to `canvas/chat/`, update shell landmark tests, add CAN5B-12 canvas golden-path).

**Primary recommendation:** Ship Wave 0 first (LEFT JOIN `fork_events` on `child_branch_id` → `fork_source_message_id`), then promote prototype modules with type swaps (`MockBranch` → `BranchSummary`, mock store → `useBranchMessageSegments` + `useMessageStream`), and cut over shell atomically once Waves 1–3 are green — no dual-shell feature flag.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Area 1: Message prefetch & caching
- **D-01:** **Hybrid prefetch** — when a branch becomes active (or is in the ancestor chain of the active branch), eagerly fetch messages for that branch and every ancestor in the chain via TanStack Query (`useBranchMessageSegments`). **Do not** prefetch all branches in the thread on thread open.
- **D-02:** **Lazy load on first activation** for branches never visited — fetch that branch's own messages only when the user activates it or when it renders as an inactive node in the viewport for the first time (whichever comes first). Inactive nodes may show skeleton until loaded.
- **D-03:** **Cache invalidation** — invalidate branch messages + branch list on fork success, merge completion, and stream `done` (inherit Phase 5 D-21 pattern).

#### Area 2: First-load activation & overview
- **D-04:** **Auto-activate root** (or `?branch=` from URL when present) on thread open — keep existing `HistoryRail` default (`branches[0]` when no branch param). Do **not** use overview-only mode with no active node.
- **D-05:** **Overview fitView on first thread load** — after branches resolve, call `fitView` on **all nodes** with padding `0.2` (PRD Q13). Active branch still has composer + SSE; user sees full topology first, then can drill into any node.
- **D-06:** **Invalid branch param** — if `?branch=` does not exist in thread, fall back to root/first branch (existing Phase 5 behavior).

#### Area 3: fitView framing on navigation
- **D-07:** **Center target node** on single-click activation, fork-port jump, breadcrumb click, minimap click, and post-fork child activation — `fitView({ nodes: [targetNodeId], padding: 0.25, duration: FIT_VIEW_DURATION_MS })`.
- **D-08:** **Do not** special-case parent+child pair framing — dagre L→R spacing keeps nearby context visible; explicit dual-node framing adds layout edge cases without PRD requirement.
- **D-09:** **Post-fork** — after successful fork (D-06 from Phase 5), activate child **and** fitView child (same as D-07).

#### Area 4: Scroll behavior in active node
- **D-10:** **Smart auto-scroll during SSE** — stick to bottom when user is within **100px** of the scroll bottom; if user scrolled up to read history, preserve position and show a subtle "new messages below" affordance is **out of scope v1** (no jump chip).
- **D-11:** **On branch switch** — reset scroll to bottom when activating a different branch (fresh reading context).
- **D-12:** **On send** — scroll to bottom immediately when user posts a message.

#### Area 5: Cutover & module promotion
- **D-13:** **Staged dev waves** per PRD §8 (Wave 0 API → Wave 1 promote → Wave 2 shell → Wave 3 live chat → Wave 4 merge/polish → Wave 5 verify) — each wave mergeable to main behind normal dev flow.
- **D-14:** **User-facing cutover is atomic** — do not ship `/` with transcript column removed until `ChatBranchCanvas` + live SSE/fork in active node are integrated (Waves 1–3 complete). No feature flag for dual shell in v1.
- **D-15:** **Delete deprecated modules in Wave 4** — remove `branch-canvas.tsx`, `branch-node.tsx`, `transcript-panel.tsx` usage, `/ui-new` route, and `features/new-ui/**` in the same wave as merge polish (PRD Q28), not piecemeal across waves.
- **D-16:** **Promote path** — copy/adapt `features/new-ui/` → `features/canvas/chat/`; wire to live hooks; do not keep parallel production paths.

#### Area 6: Inherited prefix & graph handles (PRD-locked, implementation notes)
- **D-17:** **Client-composed segments** via `buildBranchDisplaySegments()` + `useBranchMessageSegments` — requires `fork_source_message_id` from branch list (Wave 0).
- **D-18:** **Handle drift** — call `useUpdateNodeInternals(nodeId)` when message list scrolls, segments change, or fork ports appear (PRD risk + UI-SPEC).
- **D-19:** **Mobile active width** — dagre re-layout when active node width changes to `min(360px, calc(100vw − 32px))` on `<768px` only (PRD Q29).

#### User directive
- **D-20:** User delegated all gray-area decisions to Claude's best judgment (2026-06-13 discuss-phase).

### Claude's Discretion
- Exact dagre `nodesep`/`ranksep` for 360×480 nodes (start from prototype `chat-graph-layout.ts` constants).
- Skeleton row count for inactive node loading state (default 3).
- Whether inactive viewport-triggered fetch uses IntersectionObserver vs activation-only (prefer activation-only if simpler; viewport lazy is optional optimization).
- Merge poll interval fine-tuning (inherit Phase 5 2s default).
- Depth-collapse chevron placement on chat node header (reuse Phase 5 pattern).

### Deferred Ideas (OUT OF SCOPE)
- **Lazy-fetch via IntersectionObserver** for never-activated off-screen nodes — PRD risk table optional follow-up; v1 uses activation-triggered fetch only (D-02).
- **`include_ancestors` messages API** — deferred per PRD Q26-A; client composition is v1 path.
- **"New messages below" jump chip** during SSE when user scrolled up — out of scope v1 (D-10).
- **Functional attach/emoji** — decorative only per PRD Q15 / UI-SPEC.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| CAN5B-01 | Branch list returns `fork_source_message_id` | Wave 0: LEFT JOIN `fork_events` on `child_branch_id`; extend `BranchResponse` + `BranchSummary`; pytest in `test_api_read_routes.py` |
| CAN5B-02 | 360×480 chat nodes + dagre L→R + depth-collapse | Promote `chat-graph-layout.ts`; reuse `filterBranchesForCollapse` + `CANVAS_COLLAPSE_DEPTH`; constants `CHAT_NODE_W/H` |
| CAN5B-03 | Edges via `sourceHandle: fork-{messageId}` | Prototype `buildChatFlowElements` + API field; existing Vitest in `chat-graph-layout.test.ts` |
| CAN5B-04 | Inherited prefix + divider + local messages | `buildBranchDisplaySegments` + new `useBranchMessageSegments`; ancestor chain message queries |
| CAN5B-05 | SSE + composer active-only; stream lock | Lift `useMessageStream` + `StreamLockStrip` into active `ChatBranchNode`; `is_streaming` from branch list |
| CAN5B-06 | Fork create + re-layout + activate child | Reuse `ForkButton`; invalidate branches/messages; `setActiveBranchId` + `useUpdateNodeInternals` |
| CAN5B-07 | Merge-back in child header; merge_block in list | Lift `TranscriptPanel` header merge stack into child node header; segment list renders `merge_block` |
| CAN5B-08 | Two-column shell; transcript removed | `app-shell.tsx` grid surgery; delete `TranscriptSlot`, sheet, mobile transcript toggle |
| CAN5B-09 | Breadcrumb overlay; all nav syncs URL + fitView | Wrap `BranchBreadcrumbs` in canvas overlay; unify handlers via `setActiveBranchId` |
| CAN5B-10 | Mobile active node responsive width | Active node width class + dagre re-layout pass on `<768px` only |
| CAN5B-11 | Delete `/ui-new` + `features/new-ui/` | Wave 4: remove route file; regenerate route tree via dev/build |
| CAN5B-12 | Golden-path on canvas-primary `/` | New Vitest integration test (MSW/fixtures); update `shell.test.tsx` landmarks |
</phase_requirements>

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| `fork_source_message_id` on branch list | API / Backend | — | Join `fork_events` at read time; root branches return `null` |
| Message segment composition (inherited prefix) | Browser / Client | API (per-branch messages) | No `include_ancestors` API v1; client walks `parent_branch_id` + `fork_source_message_id` |
| Hybrid message prefetch / cache | Browser / Client | — | TanStack Query `prefetchQuery` / `useQueries` on ancestor chain |
| Chat-in-node rendering + fork ports | Browser / Client | — | React Flow custom node; handles anchored in bubble DOM |
| Handle position sync (edge drift) | Browser / Client | — | `useUpdateNodeInternals` after scroll/segment/fork changes |
| Dagre layout (360×480, mobile active width) | Browser / Client | — | Pure layout; dimensions from UI-SPEC |
| SSE streaming + send | Browser / Client | API / Backend | Existing `POST /branches/{id}/messages` SSE; lock on `is_streaming` |
| Fork / merge mutations | API / Backend | Browser (no optimistic edges) | Phase 3/4 services unchanged |
| Two-column shell layout | Browser / Client | — | CSS grid + drawer; transcript column removed |
| Active branch URL state | Browser / Client | Frontend SSR hydrate | `useActiveBranch` on `/` search params |

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@xyflow/react` | 12.11.0 (pinned in `frontend/package.json`) [VERIFIED: npm registry] | Canvas pan/zoom, custom nodes, handles, minimap | Phase 5 production choice; prototype validated chat nodes |
| `@dagrejs/dagre` | 3.0.0 (pinned) [VERIFIED: npm registry] | L→R tree layout for 360×480 nodes | Same stack as Phase 5; prototype uses `nodesep: 80`, `ranksep: 120` |
| `@tanstack/react-query` | 5.101.0 (registry latest; project uses `latest` range) [VERIFIED: npm registry] | Branches, messages, prefetch, invalidation | Phase 5 D-21 pattern; `useQueries` for ancestor chain |
| `@tanstack/react-router` | latest (Start file routes) | `?thread=&branch=` search state | `useActiveBranch` already on `/` |
| `ai` + `streamdown` + `#/components/ai-elements/message.tsx` | existing | Assistant bubble rendering | Phase 5 D-23; inherited + streaming bubbles |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `vitest` + `@testing-library/react` | ^4.1.5 / ^16.3.0 | Unit + component tests | Move `new-ui` tests to `canvas/chat/` |
| `sonner` | ^2.0.7 | Fork/merge toasts | Reuse Phase 5 envelope handling |
| `lucide-react` | ^0.577.0 | Fork/merge/send icons | UI-SPEC inventory |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Client-composed segments | `include_ancestors` messages API | Deferred Q26-A; client path locked for v1 |
| `useUpdateNodeInternals` polling | Absolute-position edge endpoints | Hand-rolled; React Flow documents internals hook for dynamic handles |
| IntersectionObserver lazy fetch | Activation-only fetch | Deferred; D-02 allows activation-only default |

**Installation:** No new npm packages required — all dependencies already in `frontend/package.json`.

## Package Legitimacy Audit

> slopcheck was unavailable at research time (install blocked in environment). Packages below are **already pinned/used** in the repo — no new installs for Phase 5b.

| Package | Registry | Age | Downloads | Source Repo | slopcheck | Disposition |
|---------|----------|-----|-----------|-------------|-----------|-------------|
| `@xyflow/react` | npm | mature | high | github.com/xyflow/xyflow | not run | Approved — pinned 12.11.0 |
| `@dagrejs/dagre` | npm | mature | high | github.com/dagrejs/dagre | not run | Approved — pinned 3.0.0 |
| `@tanstack/react-query` | npm | mature | very high | github.com/TanStack/query | not run | Approved — existing dep |

**Packages removed due to slopcheck [SLOP] verdict:** none (slopcheck not run)
**Packages flagged as suspicious [SUS]:** none

*No new packages to install — planner should not add checkpoint:human-verify for stack deps unless version bumps are introduced.*

## Project Constraints (from .cursor/rules/)

- Use latest `shadcn@latest` CLI for any new UI primitives (base-nova preset).
- Install AI elements via `pnpm dlx shadcn@latest add @ai-elements/...` when needed.
- Read `DESIGN.md` before visual decisions; tokens/fonts must match Pass 7 contract.
- Never hand-edit `frontend/src/routeTree.gen.ts` — regenerate via dev/build after route changes.
- Prefer `#/*` import alias with explicit `.ts`/`.tsx` extensions and `import type` per project TS config.

## Architecture Patterns

### System Architecture Diagram

```text
User → HistoryRail (thread/branch pick)
         ↓ setActiveBranchId (?thread=&branch=)
       ChatBranchCanvas (React Flow)
         ├─ listThreadBranches → buildChatFlowElements (fork handles)
         ├─ useBranchMessageSegments → per-ancestor listBranchMessages
         ├─ active node only: useMessageStream → SSE POST
         ├─ active node: ForkButton → POST fork → invalidate → re-layout
         └─ child active: MergeBackControl → poll → merge_block in segments

Wave 0 API:
GET /threads/{id}/branches → BranchResponse + fork_source_message_id
                              (LEFT JOIN fork_events ON child_branch_id)
```

### Recommended Project Structure

```text
frontend/src/features/canvas/
├── chat/                          # promoted from new-ui/
│   ├── chat-branch-canvas.tsx     # replaces BranchCanvas in CanvasSlot
│   ├── chat-branch-node.tsx       # 360×480 node + composer + merge header
│   └── lib/
│       ├── branch-display.ts      # segments, forkHandleId, getChildrenByForkMessage
│       └── chat-graph-layout.ts   # dagre 360×480, message-anchored edges
├── hooks/
│   └── use-branch-message-segments.ts   # NEW — ancestor prefetch + segment build
├── app-shell.tsx                  # two-column; remove transcript
├── branch-breadcrumbs.tsx         # reused in canvas overlay
├── fork-button.tsx                # dropped into active assistant rows
├── merge-back-control.tsx         # child node header
└── hooks/use-message-stream.ts    # active branch only

backend/app/
├── schemas/branches.py            # +fork_source_message_id
└── persistence/graph_repository.py  # join on list_branches_keyset

DELETE (Wave 4):
  features/new-ui/**, routes/ui-new.tsx
  branch-canvas.tsx, branch-node.tsx (after swap)
```

### Pattern 1: Backend lineage on branch list (Wave 0)

**What:** Expose `fork_source_message_id` by joining `fork_events` where `fork_events.child_branch_id = branches.id`.
**When to use:** Every branch list response — edges and segment composition depend on it.
**Example:**

```python
# Pattern: LEFT JOIN — root branches have no fork_event → null
# Source: backend/app/models/graph.py ForkEvent.child_branch_id
stmt = (
    select(Branch, ForkEvent.source_message_id)
    .outerjoin(ForkEvent, ForkEvent.child_branch_id == Branch.id)
    .where(Branch.thread_id == thread_id)
    .order_by(Branch.created_at.asc(), Branch.id.asc())
)
# Map to BranchResponse(fork_source_message_id=source_message_id)
```

### Pattern 2: Ancestor chain + hybrid prefetch (`useBranchMessageSegments`)

**What:** Client walks `parent_branch_id` from active branch to root using cached branch list; fetches messages only for branches in that chain (plus lazy fetch on first activation of other nodes).
**When to use:** Every visible chat node needs segments; active branch needs full ancestor chain eagerly (D-01).
**Example:**

```typescript
// Source: [CITED: tanstack.com/query — prefetchQuery / useQueries]
function buildAncestorChain(branchId: number, branches: BranchSummary[]): number[] {
  const chain: number[] = []
  let current = branches.find((b) => b.id === branchId)
  while (current) {
    chain.unshift(current.id)
    current =
      current.parent_branch_id === null
        ? undefined
        : branches.find((b) => b.id === current!.parent_branch_id)
  }
  return chain
}

// On activeBranchId change — prefetch ancestor messages (D-01)
useEffect(() => {
  if (!threadId || activeBranchId === undefined) return
  const chain = buildAncestorChain(activeBranchId, branches)
  for (const id of chain) {
    void queryClient.prefetchQuery({
      queryKey: queryKeys.messages(id),
      queryFn: () => listBranchMessages(id),
    })
  }
}, [activeBranchId, branches, threadId, queryClient])
```

Backend already has `load_branch_ancestry_chain` + `load_messages_for_branches` for server-side context — mirror the **client walk** using branch list fields only (no new API).

### Pattern 3: Message-anchored edges

**What:** Edges use `sourceHandle: fork-{messageId}` matching invisible `<Handle id={forkHandleId(message.id)} />` on assistant bubbles.
**When to use:** Graph build after branch list includes `fork_source_message_id`.
**Example:** Prototype `buildChatFlowElements` in `frontend/src/features/new-ui/lib/chat-graph-layout.ts` — promote verbatim with `BranchSummary.fork_source_message_id`.

### Pattern 4: Handle drift mitigation

**What:** Call `useUpdateNodeInternals(nodeId)` when DOM handle positions change (scroll, new messages, fork ports appear).
**When to use:** Inside `ChatBranchNode` on active/inactive nodes that render fork handles.
**Example:**

```typescript
// Source: [CITED: github.com/xyflow/xyflow — useUpdateNodeInternals]
import { useUpdateNodeInternals } from "@xyflow/react";

const updateNodeInternals = useUpdateNodeInternals();

useEffect(() => {
  updateNodeInternals(String(data.branchId));
}, [segments, childrenByForkMessage, isActive, updateNodeInternals, data.branchId]);

// On scroll — debounce via requestAnimationFrame (MovingHandles pattern)
const onScroll = () => {
  requestAnimationFrame(() => updateNodeInternals(String(data.branchId)));
};
```

### Pattern 5: fitView choreography

**What:** Overview first (`padding: 0.2` all nodes once per thread load); thereafter center single target (`padding: 0.25`, `FIT_VIEW_DURATION_MS` 180ms, 0ms reduced motion).
**When to use:** Thread load (D-05), navigation (D-07), post-fork (D-09).
**Reference:** Prototype `chat-canvas.tsx` uses `hasFitOverview` ref + `hasExplicitBranchParam`; production should key off threadId + branches loaded.

### Pattern 6: Two-column shell cutover

**What:** Replace three-column grid with `grid-cols-[minmax(188px,220px)_minmax(0,1fr)]`; remove transcript panel, sheet, and mobile transcript toggle; keep History drawer on mobile.
**When to use:** Wave 2 — only after ChatBranchCanvas renders live nodes (D-14 atomic cutover).

### Anti-Patterns to Avoid

- **Hand-editing `routeTree.gen.ts`** after deleting `ui-new.tsx` — run dev/build to regenerate.
- **Prefetch all branch messages on thread open** — violates D-01; scales poorly on 30+ branch threads.
- **Optimistic fork edges** — Phase 5 D-12 locked out; wait for API then re-layout.
- **Keeping parallel `/ui-new` production path** — violates D-16; prototype is reference until Wave 4 delete.
- **Parent→child edges without sourceHandle** — Phase 5 compact cards used generic edges; 5b requires message handles (CAN5B-03).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Graph layout | Custom tree layout | `@dagrejs/dagre` via `layoutChatBranchGraph` | Prototype + Phase 5 proven; spacing tuned for node size |
| Handle position recompute | Manual edge path math | `useUpdateNodeInternals` | React Flow queries DOM handle positions [CITED: xyflow docs] |
| SSE parsing | New protocol | `streamBranchMessage` in `api-client.ts` | Phase 4 unified endpoint |
| Merge poll / DLQ UX | New state machine | `useMergePoll`, `MergeDlqBanner` from transcript | MRG-04 parity already implemented |
| Active branch state | New context store | `useActiveBranch` URL search | Deep-linkable; HistoryRail already synced |
| Ancestor messages API | `include_ancestors` endpoint | Client segment builder + per-branch GET | Locked deferred Q26-A |

**Key insight:** The prototype is the UI reference implementation — production work is **wiring + API field + shell surgery**, not redesign.

## Common Pitfalls

### Pitfall 1: Wave 0 skipped — edges attach to missing handles

**What goes wrong:** Without `fork_source_message_id`, `buildChatFlowElements` skips edges or attaches to wrong parent edge.
**Why it happens:** `fork_events.source_message_id` exists in DB but `BranchResponse` omits it today.
**How to avoid:** Wave 0 merge before Wave 1 graph wiring; extend frontend `BranchSummary` in same PR.
**Warning signs:** Edges connect parent→child with default source handle only; Vitest `sourceHandle === fork-{id}` fails.

### Pitfall 2: Handle drift on scroll

**What goes wrong:** Fork ports move inside scrollable message list but edges stay at stale Y coordinates.
**Why it happens:** React Flow caches handle bounds until `updateNodeInternals`.
**How to avoid:** D-18 — call on scroll (rAF), segment changes, fork port mount; add Vitest/DOM test with long message list.
**Warning signs:** Visual edge/port mismatch when scrolling fork-source bubble.

### Pitfall 3: N+1 message fetches

**What goes wrong:** Each node triggers independent ancestor refetch on every render.
**Why it happens:** Naive per-node `useQuery` without shared cache keys.
**How to avoid:** Single `queryKeys.messages(branchId)` per branch; prefetch ancestor chain once on activation; `useQueries` only for visible node IDs needing data.
**Warning signs:** Network tab shows duplicate GETs for same branch messages.

### Pitfall 4: Atomic cutover violated

**What goes wrong:** Transcript removed before composer works in canvas node — users cannot chat.
**Why it happens:** Shell surgery landed before Wave 3.
**How to avoid:** D-14 — keep transcript until SSE+composer verified in active node; merge Waves 1–3 before removing transcript UI.
**Warning signs:** `/` loads two-column shell with read-only nodes and no send path.

### Pitfall 5: Shell/a11y tests stale

**What goes wrong:** `shell.test.tsx` expects Transcript landmark; CI fails after CAN5B-08.
**Why it happens:** Test asserts three-column landmarks.
**How to avoid:** Update test in Wave 2 to `nav` + `main` only; canvas node gets `aria-live` for SSE.
**Warning signs:** `getByRole('complementary', { name: /transcript/i })` failure.

### Pitfall 6: Mobile layout without dagre re-run

**What goes wrong:** Active node expands to ~100vw−32px but siblings overlap.
**Why it happens:** Layout computed at fixed 360px width only.
**How to avoid:** D-19 — pass active branch width into dagre for `<768px` layout pass when `activeBranchId` changes.
**Warning signs:** Active node overlaps siblings on 375px viewport.

## Code Examples

### Branch list schema extension (backend)

```python
# backend/app/schemas/branches.py
class BranchResponse(BaseModel):
    # ... existing fields ...
    fork_source_message_id: uuid.UUID | None = None
```

### Frontend type + segment adapter

```typescript
// frontend/src/lib/api-client.ts
export type BranchSummary = {
  // ... existing ...
  fork_source_message_id: string | null
}

// Adapt branch-display.ts: forkSourceMessageId → fork_source_message_id
export function getChildrenByForkMessage(
  branches: readonly BranchSummary[],
): Map<string, number[]> {
  const map = new Map<string, number[]>()
  for (const branch of branches) {
    if (branch.fork_source_message_id === null) continue
    const list = map.get(branch.fork_source_message_id) ?? []
    list.push(branch.id)
    map.set(branch.fork_source_message_id, list)
  }
  return map
}
```

### Smart scroll during SSE (D-10)

```typescript
// Inside ChatBranchNode — stick to bottom if within 100px
const STICKY_THRESHOLD_PX = 100

function shouldStickToBottom(el: HTMLElement): boolean {
  return el.scrollHeight - el.scrollTop - el.clientHeight <= STICKY_THRESHOLD_PX
}

useEffect(() => {
  const el = scrollRef.current
  if (!isActive || !el) return
  if (shouldStickToBottom(el)) {
    el.scrollTop = el.scrollHeight
  }
}, [segments, streamingText, isActive])
```

### Invalidate on fork (extend ForkButton)

```typescript
// After fork success — also invalidate messages for source branch
onSuccess: async (result) => {
  await queryClient.invalidateQueries({ queryKey: queryKeys.branches(threadId) })
  await queryClient.invalidateQueries({ queryKey: queryKeys.messages(branchId) })
  setActiveBranchId(result.branch.id)
}
```

## File-Level Implementation Notes

| File | Action | Notes |
|------|--------|-------|
| `backend/app/schemas/branches.py` | Modify | Add `fork_source_message_id: UUID \| null` |
| `backend/app/persistence/graph_repository.py` | Modify | `list_branches_keyset`: OUTER JOIN `ForkEvent` on `child_branch_id`; return tuple or enriched model |
| `backend/app/api/branches.py` | Modify | Map join result into `BranchResponse` |
| `backend/tests/test_api_read_routes.py` | Add test | `test_list_branches_includes_fork_source_message_id` using real fork via `fork_from_message` |
| `frontend/src/lib/api-client.ts` | Modify | `BranchSummary.fork_source_message_id` |
| `frontend/src/features/canvas/chat/*` | Create (Wave 1) | Copy from `new-ui/`; swap mock types → API types |
| `frontend/src/features/canvas/hooks/use-branch-message-segments.ts` | Create | Ancestor chain builder + `useQueries` + `buildBranchDisplaySegments` export |
| `frontend/src/features/canvas/app-shell.tsx` | Modify (Wave 2) | Remove transcript column/sheet; two-column grid; `CanvasSlot` → `ChatBranchCanvas` |
| `frontend/src/features/canvas/branch-canvas.tsx` | Delete (Wave 4) | After ChatBranchCanvas swap |
| `frontend/src/features/canvas/branch-node.tsx` | Delete (Wave 4) | Replaced by ChatBranchNode |
| `frontend/src/features/canvas/transcript-panel.tsx` | Delete (Wave 4) | Lift merge header patterns first |
| `frontend/src/routes/ui-new.tsx` | Delete (Wave 4) | Regenerate route tree |
| `frontend/src/features/new-ui/**` | Delete (Wave 4) | After tests migrated |
| `frontend/src/features/canvas/shell.test.tsx` | Update | Remove transcript landmark assertion |
| `frontend/src/features/new-ui/lib/*.test.ts` | Move | → `canvas/chat/lib/*.test.ts`; update imports |
| `frontend/src/routes/index.tsx` | Keep | Already `CanvasHome` → `AppShell`; no route path change |
| `frontend/src/features/canvas/constants.ts` | Extend | Add `CHAT_NODE_W`, `CHAT_NODE_H` or import from `chat/constants` |
| `frontend/src/features/canvas/hooks/use-branch-graph.ts` | Replace usage | Chat canvas uses `chat-graph-layout` + message handles; depth-collapse filter stays |
| `frontend/src/features/canvas/history-rail.tsx` | Keep | Branch default `branches[0]` + invalid param fallback unchanged (D-04, D-06) |
| `frontend/src/features/canvas/fork-button.tsx` | Extend | Invalidate message queries; optional callback for `useUpdateNodeInternals` on parent node |
| `frontend/vite.config.ts` | Keep | `/api/v1` proxy to `:8000` for dev integration |

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| 220×72 compact `BranchNode` | 360×480 `ChatBranchNode` | Phase 5b PRD | Chat content inside canvas |
| Generic parent→child edges | `sourceHandle: fork-{messageId}` | Prototype Q16 | Edges originate at fork port |
| Three-column shell + transcript SSE | Two-column; SSE in active node | Phase 5b UI-SPEC | CAN5B-08 supersedes CAN-01/02 |
| Branch list without lineage | `fork_source_message_id` join | Wave 5b | Unblocks CAN5B-01/03/04 |

**Deprecated/outdated:**
- `features/new-ui/` mock store — delete after promotion (CAN5B-11).
- Phase 5 D-17–D-19 three-column/transcript locks — superseded per PRD §7.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | One `fork_events` row per child branch (unique child) → LEFT JOIN is 1:1 | Pattern 1 | Duplicate edges if multiple events per child |
| A2 | `seed_branch_chain` test helper must fork via API for lineage test | Validation | Test passes without real fork_event row |
| A3 | Activation-only lazy fetch sufficient for v1 (no IntersectionObserver) | User Constraints | Off-screen inactive nodes stay skeleton until clicked |
| A4 | CAN5B-12 = frontend Vitest golden-path (not Playwright) | Validation | User expects browser E2E |

## Open Questions

1. **CAN5B-12 test harness shape**
   - What we know: Backend `test_golden_path.py` covers API-only; requirement text says "on canvas-primary `/`".
   - What's unclear: MSW vs live proxy vs component integration scope.
   - Recommendation: Vitest integration test mounting `CanvasHome` with mocked `listThreadBranches`/`listBranchMessages`/fork/merge/SSE — assert navigation + segment divider + merge_block render; document manual QA checklist for fitView/handle drift.

2. **Branch title in chat node header**
   - What we know: Prototype uses mock `title`; API has `path` only.
   - What's unclear: Whether to derive `Branch {last path segment}` like Phase 5 `graph-layout.ts`.
   - Recommendation: Reuse Phase 5 title derivation from `path` until titled branches API exists.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js + pnpm | Frontend build/test | ✓ | (project standard) | — |
| PostgreSQL | Wave 0 pytest | ✓ (Docker compose) | per FOUND-07 | Tests skip if unavailable |
| Backend ASGI `:8000` | Dev SSE/fork integration | ✓ via `uv run` | FastAPI | Vite proxy `/api/v1` |
| slopcheck CLI | Package audit | ✗ | — | Manual registry verify done |

**Missing dependencies with no fallback:** none blocking — stack already in repo.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest ^4.1.5 (frontend), pytest (backend Wave 0) |
| Config file | `frontend/vite.config.ts` (`test.environment: jsdom`) |
| Quick run command | `cd frontend && pnpm test` |
| Full suite command | `cd frontend && pnpm test` + `cd backend && uv run pytest tests/test_api_read_routes.py -x` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CAN5B-01 | Branch list lineage field | integration | `uv run pytest tests/test_api_read_routes.py::test_list_branches_includes_fork_source_message_id -x` | ❌ Wave 0 |
| CAN5B-03 | Fork handle edges | unit | `pnpm test chat-graph-layout.test` | ✅ (move from new-ui) |
| CAN5B-04 | Inherited segments + divider | unit | `pnpm test branch-display.test` | ✅ (move from new-ui) |
| CAN5B-08 | Two-column landmarks | component | `pnpm test shell.test` | ✅ (update assertions) |
| CAN5B-09 | Nav primitive parity | unit | `pnpm test navigation.test` | ✅ |
| CAN5B-12 | Canvas golden path | integration | `pnpm test canvas-golden-path.test` | ❌ Wave 5 |

### Sampling Rate

- **Per task commit:** `cd frontend && pnpm test` (affected tests)
- **Per wave merge:** frontend full Vitest + backend `test_api_read_routes.py`
- **Phase gate:** CAN5B-12 green + manual QA checklist (multi-fork picker, mobile active width, long-branch handle drift)

### Wave 0 Gaps

- [ ] `backend/tests/test_api_read_routes.py::test_list_branches_includes_fork_source_message_id`
- [ ] `frontend/src/features/canvas/chat/lib/branch-display.test.ts` (migrate from new-ui)
- [ ] `frontend/src/features/canvas/chat/lib/chat-graph-layout.test.ts` (migrate)
- [ ] `frontend/src/features/canvas/canvas-golden-path.test.tsx` — CAN5B-12
- [ ] Update `frontend/src/features/canvas/shell.test.tsx` — remove transcript landmark

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes (existing) | Dev stub `X-User-Id`; no new login UI |
| V4 Access Control | yes | Existing `authorize_thread_owner` / `authorize_branch_owner` on all routes |
| V5 Input Validation | yes | Pydantic `BranchResponse`; Zod home search schema unchanged |
| V6 Cryptography | no new surface | — |

### Known Threat Patterns for stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Cross-user branch/message read | Information disclosure | Server-side ownership checks on list routes (unchanged) |
| Fork during stream lock | Tampering | `409 STREAM_LOCK_ACTIVE` + UI disable (CAN5B-05/06) |
| XSS in streamed markdown | Tampering | Streamdown sanitization in `MessageResponse` (existing) |

## Sources

### Primary (HIGH confidence)

- `/xyflow/xyflow` (Context7) — `useUpdateNodeInternals`, MovingHandles rAF pattern
- `/tanstack/query` (Context7) — `prefetchQuery`, `useQueries` parallel fetch
- `frontend/src/features/new-ui/` — prototype implementation (chat node, layout, segments)
- `frontend/src/features/canvas/` — Phase 5 production hooks (stream, fork, merge, shell)
- `.planning/phases/05b-canvas-chat-node-integration/PRD.md`, `05b-UI-SPEC.md`, `05b-CONTEXT.md`

### Secondary (MEDIUM confidence)

- `backend/app/persistence/graph_repository.py` — `fork_from_message`, `load_branch_ancestry_chain`
- `.planning/phases/05-canvas-ui-shell-topology-navigation/05-RESEARCH.md` — Phase 5 patterns superseded where noted

### Tertiary (LOW confidence)

- CAN5B-12 frontend golden-path exact scope — recommend planner confirm Vitest-only vs Playwright with user

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — pinned deps + prototype validation
- Architecture: HIGH — clear wave split; backend join is straightforward
- Pitfalls: MEDIUM — handle drift and mobile re-layout need manual QA

**Research date:** 2026-06-13
**Valid until:** 2026-07-13 (stable stack); re-check `@tanstack/react-query` if bumping from `latest`

## RESEARCH COMPLETE

**Phase:** 5b - Canvas Chat Node Integration
**Confidence:** HIGH

### Key Findings

- **Wave 0 blocker:** `fork_source_message_id` missing from `BranchResponse` / `BranchSummary` — LEFT JOIN `fork_events.child_branch_id` unblocks edges and segment composition.
- **Promotion path is mechanical:** `new-ui/` → `canvas/chat/` with type swaps; prototype Vitest (`chat-graph-layout.test.ts`, segment tests) moves with it.
- **Reuse Phase 5 hooks:** `useActiveBranch`, `useMessageStream`, `ForkButton`, merge poll/DLQ — lift from transcript into active/child chat nodes.
- **Handle drift is real:** React Flow requires `useUpdateNodeInternals` on scroll/segment/fork changes [CITED: xyflow docs].
- **Atomic cutover:** Remove transcript column only after Waves 1–3 (D-14); update `shell.test.tsx` when landmarks change.

### File Created

`.planning/phases/05b-canvas-chat-node-integration/05b-RESEARCH.md`

### Confidence Assessment

| Area | Level | Reason |
|------|-------|--------|
| Standard Stack | HIGH | All deps pinned; prototype + Phase 5 in production |
| Architecture | HIGH | PRD wave plan matches codebase seams |
| Pitfalls | MEDIUM | Handle drift + mobile dagre need QA verification |

### Open Questions

- CAN5B-12: Vitest integration scope vs browser E2E (recommend Vitest + manual QA per PRD Wave 5).

### Ready for Planning

Research complete. Planner can now create PLAN.md files.
