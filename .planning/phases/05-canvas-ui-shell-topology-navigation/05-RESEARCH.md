# Phase 5: Canvas UI — Shell, Topology, Navigation - Research

**Researched:** 2026-06-03
**Domain:** React canvas UI (React Flow + dagre), responsive three-column shell, TanStack Query/SSE client, merge UX polling
**Confidence:** HIGH (stack/patterns); MEDIUM (API read-surface gaps — see Open Questions)

## Summary

Phase 5 is the first user-facing product layer: evolve `home-shell.tsx` into a responsive History · Canvas · Transcript shell, render branch topology with `@xyflow/react` + dagre L→R auto-layout, wire TanStack Query to Phase 3/4 write APIs, and implement SSE streaming, fork/merge UX, and navigation affordances per locked CONTEXT/UI-SPEC decisions.

**Primary recommendation:** Build a `frontend/src/features/canvas/` module with (1) pure graph builders (`branches → nodes/edges`, depth filter, dagre layout) tested without React Flow, (2) `BranchCanvas` using `@xyflow/react` with `onlyRenderVisibleElements`, `nodesDraggable={false}`, memoized `BranchNode`, and `fitView({ nodes, duration: 180 })` on active-branch change, (3) `activeBranchId` (+ `threadId`) in TanStack Router search params as single source of truth, and (4) **Wave 0 backend read routes** for thread list + branch messages — these do not exist today and block History/Transcript/MRG-04 polling.

The roadmap’s 100+ node render-count criterion is satisfied by combining **application depth-collapse** (exclude deep branches from the `nodes` array before React Flow) with **`onlyRenderVisibleElements={true}`** (React Flow’s built-in viewport culling). Test with a synthetic 120-node fixture, mocked viewport, and a render counter on `BranchNode`.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Area 1: Canvas engine & node layout
- **D-01:** Use **`@xyflow/react` (React Flow)** for the canvas — pan/zoom, edges, selection, and minimap plugin; custom node components styled to `DESIGN.md` tokens.
- **D-02:** **Auto layout only** on load/update — **left→right tree** via **dagre** (or `@xyflow/react` layout helper); **no freeform drag** in v1 (reduces orientation loss).
- **D-03:** **Viewport culling** — only mount nodes/edges intersecting the viewport (+ margin). **Depth-collapse** hides branches deeper than a default threshold (**depth 3**, named constant) by excluding them from the rendered graph until expanded; no “+N aggregate chip” nodes in v1.
- **D-04:** On **active branch change**, **animate pan+zoom** to center the active node (**150–220ms**, `ease-out` per `DESIGN.md`).

#### Area 2: Active branch & re-entry (≤2 interactions)
- **D-05:** **Single source of truth** `activeBranchId` (React context or route search param — planner picks); **History row, canvas node click, minimap click, and breadcrumb segment** all read/write this state.
- **D-06:** After **successful fork**, **auto-switch** `activeBranchId` to the **new child** and center canvas (CEO journey step 2 — agency).
- **D-07:** **Minimap click-to-jump** sets active branch and centers viewport — counts as one interaction toward the ≤2-interaction re-entry criterion (second interaction = open History if needed, or dismiss sheet on mobile).
- **D-08:** **Breadcrumbs** show root→…→active path; **clicking any segment** switches `activeBranchId` and syncs History highlight + transcript.

#### Area 3: Fork affordance & stream-lock UX
- **D-09:** **Fork control on assistant messages only** — icon button visible on **hover and keyboard focus** (not always-on chrome); respect API forkable roles (assistant/system).
- **D-10:** While **`is_streaming`** on active branch: fork control **disabled**; show **tooltip** (“Finish the current response before forking”) and a slim **“Response in progress”** strip above the composer.
- **D-11:** On **`409 STREAM_LOCK_ACTIVE`**, show **toast** using API envelope `message` + `details.hint` (map `code` from Phase 3 envelope).
- **D-12:** **No optimistic fork edge** in v1 — fork button shows **spinner** until API returns, then **refetch branch list / graph** and apply D-06.

#### Area 4: Merge-back states (MRG-04)
- **D-13:** **“Merge back”** primary action in the **transcript header** when the active branch has a **parent** (hidden on root).
- **D-14:** On merge request: show **inline progress** (“Merging insights…”) in transcript; **poll** for completion every **2s** (invalidate messages on parent + merge queue status) until success, terminal failure, or user navigates away.
- **D-15:** **Success:** brief **success toast** + reload parent transcript so **merge block** (`kind: merge_block`) appears; optional **amber accent** cue on the block per `DESIGN.md` merge semantics.
- **D-16:** **Failure:** **inline error** with **retry countdown** when backend exposes attempt/backoff metadata; if event is in **DLQ**, show persistent **“Merge queued for retry”** banner until cleared or user dismisses (session-only dismiss ok).

#### Area 5: Responsive shell (tablet band)
- **D-17:** **`<768px`:** History → **overlay drawer**; canvas **full width**; Transcript → **bottom sheet** (peek + expand, default peek for reading, dismissible for canvas work) per CEO Pass 7.
- **D-18:** **`768px–1023px`:** **Compressed three-column** when viewport **height ≥600px**; otherwise **same as mobile** (drawer + sheet).
- **D-19:** **`≥1024px`:** Full **three-column** shell per ASCII IA in `CEO-REVIEW.md` / `DESIGN.md`.
- **D-20:** Drawer and bottom sheet **trap focus** while open; **`Esc`** closes overlay and returns focus to the control that opened it (History launcher / transcript toggle).

#### Cross-cutting client architecture
- **D-21:** **TanStack Query** for threads, branch lists, and per-branch messages; **invalidate** on fork, merge completion, and stream `done`.
- **D-22:** Streaming via **`fetch` + ReadableStream** on `POST /api/v1/branches/{id}/messages` (existing unified endpoint); append tokens to in-flight assistant bubble; **`aria-live="polite"`** on transcript region.
- **D-23:** Reuse **`#/components/ai-elements/message.tsx`** (Streamdown) for assistant rendering; user bubbles simpler (no Streamdown required for plain text v1).
- **D-24:** Composer **send-only**: **`Enter`** send, **`Shift+Enter`** newline, **`Esc`** dismiss overlays — per roadmap CAN-08.

#### User directive
- **D-25:** User asked Claude to **apply recommended defaults** for all discuss-phase questions (Areas 1–5) without per-question back-and-forth.

### Claude's Discretion
- Exact dagre node spacing, edge routing, and minimap corner (default bottom-right).
- Whether `activeBranchId` lives in URL search params vs context-only (prefer URL if shareable deep-link is cheap).
- Poll backoff fine-tuning and merge banner copy tone (must stay within Pass 2 table semantics).
- Collapse/expand affordance on depth-hidden nodes (chevron vs double-click).

### Deferred Ideas (OUT OF SCOPE)
- **Freeform node drag** and persisted manual layout — future polish phase.
- **“+N branches” collapsed aggregate nodes** on canvas — nicer orientation UX, not required for v1 collapse semantics.
- **Optimistic fork edges (dashed)** — Pass 2 “partial” row; deferred for simpler idempotency handling.
- **Attachment / emoji composer** — explicitly out of scope per Pass 7.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| CAN-01 | Three-column shell at ≥1024px | Evolve `home-shell.tsx` grid `grid-cols-[minmax(188px,220px)_minmax(0,1fr)_minmax(280px,360px)]`; landmarks per UI-SPEC |
| CAN-02 | `<768px` drawer + bottom sheet | Install shadcn `drawer` + `sheet`; focus trap + Esc (D-20); tablet band D-18 via `matchMedia` |
| CAN-03 | Branch nodes + edges, teal active ring | Custom `BranchNode`; edges from `parent_branch_id`; `fitView` on select (D-04) |
| CAN-04 | Viewport virtualization + depth-collapse | `onlyRenderVisibleElements` + pre-filter nodes by `CANVAS_COLLAPSE_DEPTH`; render-count Vitest |
| CAN-05 | Minimap click-to-jump | `@xyflow/react` `<MiniMap />` + sync `activeBranchId` (D-07) |
| CAN-06 | Breadcrumbs root→active | Derive from branch `path` (ltree) or parent chain; segment click (D-08) |
| CAN-07 | Re-entry ≤2 interactions | URL-synced `activeBranchId`; minimap/breadcrumb/canvas/History unified (D-05–D-08) |
| CAN-08 | Send-only composer | Textarea + Send; no attach/emoji/avatars; Enter/Shift+Enter (D-24) |
| CAN-09 | ARIA landmarks + focus order | `nav`/`main`/`aside`; `aria-live="polite"` on transcript; keyboard order per UI-SPEC |
| MRG-04 | Merge progress/success/failure/DLQ UX | Poll merge status + invalidate parent messages; toast/inline/banner copy locked in UI-SPEC |
</phase_requirements>

**Primary recommendation:** Wave 0 adds missing **read APIs** (`GET /threads`, `GET /branches/{id}/messages`, optional `GET /merge-events/{id}`), then implement canvas feature module with React Flow performance defaults and URL-synced navigation state.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Three-column responsive shell | Browser / Client | — | Pure layout/CSS + shadcn drawer/sheet; no server rendering of canvas state |
| Branch topology graph (nodes/edges/layout) | Browser / Client | API (branch list) | Layout/dagre/culling are client-side; API supplies flat branch records |
| Active branch navigation state | Browser / Client | Frontend SSR (URL hydrate) | `activeBranchId` in router search params; all surfaces subscribe |
| Transcript message list + SSE stream | Browser / Client | API / Backend | Client reads history via GET; streams via POST SSE; persistence is server-side |
| Fork / merge mutations | API / Backend | Browser (optimistic none) | Phase 3/4 own business rules; UI calls existing POST endpoints |
| Merge queue status polling | Browser / Client | API / Backend | Client polls read endpoint or infers from parent messages; worker runs server-side |
| History thread list | Browser / Client | API / Backend | Requires thread listing endpoint (missing today) |
| Auth header (`X-User-Id`) | Browser / Client | API middleware | `api-client.ts` already attaches header |

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| `@xyflow/react` | **12.11.0** [VERIFIED: npm registry] | Infinite canvas, pan/zoom, edges, MiniMap | Locked D-01; official React Flow v12 package; documented performance APIs |
| `@dagrejs/dagre` | **3.0.0** [VERIFIED: npm registry] | L→R tree auto-layout on load/update | React Flow docs recommend dagre for trees [CITED: reactflow.dev/layouting] |
| `@tanstack/react-query` | latest (repo) | Thread/branch/message cache + invalidation | Locked D-21; already wired in router context |
| `@tanstack/react-router` | latest (repo) | `activeBranchId` search params, deep links | Cheap shareable state vs context-only (discretion favors URL) |
| `fetch` + `ReadableStream` | platform | SSE consumer for `POST .../messages` | Locked D-22; mirrors backend test `consume_sse` pattern |
| shadcn `drawer`, `sheet`, `sonner`, `textarea` | base-nova | Mobile History overlay, transcript sheet, toasts, composer | UI-SPEC component inventory |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `@types/dagre` | 0.7.54 [VERIFIED: npm registry] | TS types if using legacy `dagre` package | Only if planner picks `dagre@0.8.5` over `@dagrejs/dagre` |
| `lucide-react` | ^0.577 (repo) | Fork, merge, send icons | UI-SPEC |
| `ai` + `streamdown` | repo | Assistant bubble rendering | Locked D-23 via `message.tsx` |
| Vitest + Testing Library | ^4.1.5 / ^16.3 (repo) | Render-count + graph pure-function tests | Roadmap criterion 3 |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| `@dagrejs/dagre` | `dagre@0.8.5` | Legacy CJS package; React Flow older examples use it — prefer `@dagrejs/dagre` for ESM/TS [CITED: reactflow.dev/layouting] |
| URL search params | React context only | Context loses deep-link/share; URL adds trivial TanStack Router boilerplate |
| React Flow built-in culling only | Custom quadtree culling | Built-in `onlyRenderVisibleElements` sufficient for v1 100–300 nodes [CITED: reactflow.dev/api-reference] |
| Admin DLQ list for merge poll | Dedicated merge status GET | Admin routes exist but are operator-shaped; prefer user-scoped read endpoint |

**Installation:**

```bash
cd frontend
pnpm add @xyflow/react @dagrejs/dagre
pnpm dlx shadcn@latest add drawer sheet sonner textarea
```

Import React Flow styles once (e.g. in canvas route or `BranchCanvas`):

```typescript
import '@xyflow/react/dist/style.css'
```

## Package Legitimacy Audit

> slopcheck defaults to PyPI and flagged npm packages as `[SLOP]` — incorrect for this Node phase. Verification below uses **npm registry + official GitHub repos**.

| Package | Registry | Version | Source Repo | slopcheck | Disposition |
|---------|----------|---------|-------------|-----------|-------------|
| `@xyflow/react` | npm | 12.11.0 | github.com/xyflow/xyflow | N/A (PyPI mismatch) | Approved |
| `@dagrejs/dagre` | npm | 3.0.0 | github.com/dagrejs/dagre | N/A | Approved |
| `dagre` (legacy) | npm | 0.8.5 | github.com/dagrejs/dagre | N/A | Approved — use only if not adopting `@dagrejs/dagre` |
| `@types/dagre` | npm | 0.7.54 | DefinitelyTyped | N/A | Approved — optional |

**postinstall scripts:** `npm view @xyflow/react scripts.postinstall` and `npm view dagre scripts.postinstall` returned empty — no suspicious postinstall [VERIFIED: npm registry].

**Packages removed due to slopcheck [SLOP] verdict:** none (PyPI false positives ignored).

**Packages flagged as suspicious [SUS]:** none.

## Architecture Patterns

### System Architecture Diagram

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                         Browser (TanStack Start)                        │
│  ┌──────────────┐  ┌────────────────────────────┐  ┌─────────────────┐ │
│  │ HistoryRail  │  │ BranchCanvas (@xyflow/react)│  │ TranscriptPanel│ │
│  │ (threads Q)  │  │  dagre layout → nodes/edges │  │ messages Q     │ │
│  │              │  │  depth filter + culling     │  │ SSE stream hook│ │
│  └──────┬───────┘  └─────────────┬──────────────┘  │ merge poll     │ │
│         │                        │                  └────────┬────────┘ │
│         └────────────┬───────────┴──────────────────────────┘          │
│                      │ activeBranchId / threadId (router search)       │
│                      │ TanStack Query cache + invalidation             │
└──────────────────────┼──────────────────────────────────────────────────┘
                       │ apiFetch (+ X-User-Id)
                       ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                    FastAPI /api/v1 (Phase 3/4)                          │
│  GET threads* │ GET branches │ GET messages* │ POST fork/merge/messages │
│  (* Wave 0 — not implemented yet)                                       │
└─────────────────────────────────────────────────────────────────────────┘
```

### Recommended Project Structure

```text
frontend/src/
├── features/canvas/
│   ├── app-shell.tsx              # Evolved HomeShell + responsive breakpoints
│   ├── history-rail.tsx
│   ├── branch-canvas.tsx          # ReactFlow host
│   ├── branch-node.tsx            # Memoized custom node
│   ├── canvas-minimap.tsx
│   ├── branch-breadcrumbs.tsx
│   ├── transcript-panel.tsx
│   ├── composer.tsx
│   ├── fork-button.tsx
│   ├── merge-block.tsx
│   ├── merge-progress.tsx
│   ├── stream-lock-strip.tsx
│   ├── hooks/
│   │   ├── use-active-branch.ts   # Router search param R/W
│   │   ├── use-branch-graph.ts    # branches → layout → filtered nodes
│   │   ├── use-message-stream.ts  # fetch SSE reader
│   │   └── use-merge-poll.ts
│   ├── lib/
│   │   ├── graph-layout.ts        # dagre L→R pure functions
│   │   ├── depth-collapse.ts      # CANVAS_COLLAPSE_DEPTH filter
│   │   └── branch-path.ts         # breadcrumbs from ltree path
│   └── constants.ts               # CANVAS_COLLAPSE_DEPTH, CULL_MARGIN_PX
├── lib/
│   ├── api-client.ts              # + streamBranchMessage(), parse SSE
│   └── query-keys.ts
└── routes/index.tsx               # Compose AppShell + providers
```

### Pattern 1: Dagre L→R layout (pure function)

**What:** Map API `BranchResponse[]` + edges (`parent_branch_id`) through dagre; run only when branch set changes (not on pan/zoom).

**When to use:** Initial load, after fork refetch, thread switch.

**Example:**

```typescript
// Source: https://reactflow.dev/learn/layouting/layouting (dagre section)
import { layout, Graph } from '@dagrejs/dagre'
import type { Node, Edge } from '@xyflow/react'

const NODE_W = 220
const NODE_H = 72

export function layoutBranchGraph(
  nodes: Node[],
  edges: Edge[],
  direction: 'LR' | 'TB' = 'LR',
) {
  const g = new Graph()
  g.setDefaultEdgeLabel(() => ({}))
  g.setGraph({ rankdir: direction, nodesep: 48, ranksep: 64, marginx: 32, marginy: 32 })

  nodes.forEach((node) => {
    g.setNode(node.id, { width: NODE_W, height: NODE_H })
  })
  edges.forEach((edge) => {
    g.setEdge(edge.source, edge.target)
  })

  layout(g)

  return {
    nodes: nodes.map((node) => {
      const pos = g.node(node.id)
      return {
        ...node,
        position: { x: pos.x - NODE_W / 2, y: pos.y - NODE_H / 2 },
        sourcePosition: direction === 'LR' ? 'right' : 'bottom',
        targetPosition: direction === 'LR' ? 'left' : 'top',
        draggable: false,
      }
    }),
    edges,
  }
}
```

### Pattern 2: React Flow performance defaults

**What:** Enable viewport culling, disable drag, memoize nodes, avoid subscribing to full `nodes` in chrome components.

**When to use:** Always on `BranchCanvas`.

**Example:**

```tsx
// Source: https://reactflow.dev/api-reference/react-flow#onlyrendervisibleelements
// Source: https://reactflow.dev/learn/advanced-use/performance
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

### Pattern 3: Center active node (D-04)

**What:** On `activeBranchId` change, animate viewport to node.

**Example:**

```tsx
// Source: https://reactflow.dev/learn/tutorials/slide-shows-with-react-flow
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

### Pattern 4: Depth collapse (application layer)

**What:** Before layout/render, exclude branches deeper than `CANVAS_COLLAPSE_DEPTH` unless ancestor expanded. Depth from ltree `path` segment count (`"1.2.3"` → depth 3).

**When to use:** CAN-04; independent of React Flow culling.

**Example:**

```typescript
export const CANVAS_COLLAPSE_DEPTH = 3

export function branchDepth(path: string): number {
  return path.split('.').filter(Boolean).length
}

export function filterBranchesForCollapse<T extends { id: number; path: string }>(
  branches: T[],
  expandedBranchIds: ReadonlySet<number>,
): T[] {
  return branches.filter((b) => {
    const depth = branchDepth(b.path)
    if (depth <= CANVAS_COLLAPSE_DEPTH) return true
    // show deep branch if any ancestor on path is expanded (implement via path prefix check)
    return [...expandedBranchIds].some((id) => isAncestorOf(id, b, branches))
  })
}
```

### Pattern 5: SSE client (`fetch` + ReadableStream)

**What:** Extend `api-client.ts` with stream reader matching backend `data: {...}\n\n` frames.

**Example:**

```typescript
// Source: backend/tests/conftest.py consume_sse (project)
export async function* readSseJson(response: Response): AsyncGenerator<Record<string, unknown>> {
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  let buffer = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) break
    buffer += decoder.decode(value, { stream: true })
    while (buffer.includes('\n\n')) {
      const [block, rest] = buffer.split('\n\n', 2)
      buffer = rest
      for (const line of block.split('\n')) {
        if (line.startsWith('data: ')) {
          yield JSON.parse(line.slice(6)) as Record<string, unknown>
        }
      }
    }
  }
}
```

Event types from Phase 4: `{ type: 'token', delta }`, `{ type: 'done', message_id, warning?, error? }`.

### Pattern 6: TanStack Query keys + invalidation (D-21)

```typescript
export const queryKeys = {
  threads: ['threads'] as const,
  branches: (threadId: string) => ['threads', threadId, 'branches'] as const,
  messages: (branchId: number) => ['branches', branchId, 'messages'] as const,
  mergeEvent: (id: number) => ['merge-events', id] as const,
}

// Invalidate on: fork success → branches; stream done → messages(branchId); merge success → messages(parentId)
```

### Pattern 7: URL-synced active branch (recommended discretion)

Use TanStack Router search on `/`:

```typescript
// ?thread=<uuid>&branch=<id>
validateSearch: z.object({
  thread: z.string().uuid().optional(),
  branch: z.coerce.number().optional(),
})
```

All navigation handlers call `navigate({ search: (prev) => ({ ...prev, branch: id }) })`.

### Anti-Patterns to Avoid

- **Re-layout on every pan/zoom:** dagre runs on branch list changes only.
- **Subscribing to `useNodes()` in shell/transcript:** causes full-tree re-renders [CITED: reactflow.dev/performance].
- **Heavy node CSS (`backdrop-filter`, large shadows):** documented pan/zoom jank [CITED: github.com/xyflow/xyflow#4711].
- **Polling merge via admin DLQ list in production UX:** wrong authorization shape; add user-scoped read or poll parent messages.
- **Optimistic fork edges:** explicitly deferred (D-12).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Pan/zoom/viewport math | Custom canvas transform | `@xyflow/react` | Edge cases, a11y, MiniMap integration |
| Tree layout | Manual x/y assignment | `@dagrejs/dagre` | Rank assignment, spacing, L→R `rankdir: 'LR'` |
| Viewport DOM culling | Custom quadtree (v1) | `onlyRenderVisibleElements` | Maintained by React Flow; default off — must enable |
| SSE framing parser | Ad-hoc string splits in components | Shared `readSseJson` in `api-client.ts` | Matches backend test contract |
| Toast/tooltip/focus trap | Custom overlay stack | shadcn sonner, tooltip, drawer, sheet | Pass 6/7 a11y requirements |
| Markdown assistant render | New markdown pipeline | `#/components/ai-elements/message.tsx` | Locked D-23 |

**Key insight:** Orientation UX is the product — invest in graph pure functions + navigation sync, not canvas engine primitives.

## Common Pitfalls

### Pitfall 1: Missing read APIs block the whole phase

**What goes wrong:** History rail and transcript cannot load; merge success cannot refresh parent merge blocks.

**Why it happens:** Phase 3/4 shipped write/stream routes only (`backend/README.md` table has no GET messages/threads).

**How to avoid:** Wave 0 backend tasks: `GET /threads`, `GET /branches/{id}/messages` (cursor paginated), optional `GET /merge-events/{id}` for MRG-04 polling metadata.

**Warning signs:** Planner assigns transcript tasks without backend dependency.

### Pitfall 2: `onlyRenderVisibleElements` left at default `false`

**What goes wrong:** 100+ nodes all mount; roadmap render-count test fails.

**Why it happens:** API default is `false` [CITED: reactflow.dev/api-reference/react-flow#onlyrendervisibleelements].

**How to avoid:** Explicit prop + Vitest assertion on mounted `[data-branch-node]` count with off-screen layout coordinates.

### Pitfall 3: Layout thrash on streaming/polling

**What goes wrong:** Canvas re-layouts while user reads transcript; janky pan.

**Why it happens:** Invalidating branch query on every token.

**How to avoid:** Invalidate branches only on fork; update messages locally during SSE; layout effect deps = branch IDs/topology only.

### Pitfall 4: Depth-collapse confused with React Flow `hidden`

**What goes wrong:** Collapsed nodes still participate in layout or minimap counts incorrectly.

**Why it happens:** Using `hidden: true` without removing from dagre input.

**How to avoid:** Filter branch list **before** dagre; keep separate `expandedBranchIds` state for chevron affordance.

### Pitfall 5: Stream lock UX desync

**What goes wrong:** Fork enabled while API returns 409.

**Why it happens:** Relying on stale `is_streaming` from branch list without local streaming flag.

**How to avoid:** Local `isStreaming` true from SSE start until `done` event; disable fork on `branch.is_streaming || localStreaming`.

### Pitfall 6: Merge poll without terminal states

**What goes wrong:** Infinite spinner if worker slow or DLQ.

**Why it happens:** No poll stop condition.

**How to avoid:** Stop on `status in ('succeeded','dlq')` or merge_block present on parent; show DLQ banner using `next_retry_at` / admin metadata.

## Code Examples

### Render-count test (roadmap criterion 3)

```typescript
// frontend/src/features/canvas/branch-canvas.test.tsx
import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ReactFlowProvider } from '@xyflow/react'
import { BranchCanvas } from './branch-canvas.tsx'
import { buildSyntheticBranchTree } from './test-fixtures.ts'

describe('BranchCanvas virtualization', () => {
  it('mounts only viewport-visible nodes for 120-node fixture', async () => {
    const branches = buildSyntheticBranchTree(120)
    render(
      <ReactFlowProvider>
        <div style={{ width: 800, height: 600 }}>
          <BranchCanvas
            branches={branches}
            activeBranchId={branches[0].id}
            expandedBranchIds={new Set()}
          />
        </div>
      </ReactFlowProvider>,
    )
    const mounted = await screen.findAllByTestId('branch-node')
    expect(mounted.length).toBeLessThan(30)
    expect(mounted.length).toBeGreaterThan(0)
  })
})
```

Combine with unit test on `filterBranchesForCollapse` asserting deep nodes excluded when depth > 3.

### Merge poll hook sketch

```typescript
export function useMergePoll(mergeEventId: number | null, parentBranchId: number | null) {
  return useQuery({
    queryKey: queryKeys.mergeEvent(mergeEventId!),
    enabled: mergeEventId != null,
    refetchInterval: (query) => {
      const status = query.state.data?.status
      if (status === 'succeeded' || status === 'dlq') return false
      return 2000
    },
    queryFn: () => apiFetch(`/api/v1/merge-events/${mergeEventId}`).then((r) => r.json()),
    onSuccess: (data) => {
      if (data.status === 'succeeded' && parentBranchId) {
        queryClient.invalidateQueries({ queryKey: queryKeys.messages(parentBranchId) })
      }
    },
  })
}
```

*(Requires Wave 0 read endpoint — see Open Questions.)*

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| `reactflow` package | `@xyflow/react` | v11→v12 rebrand | Import path + CSS path change |
| `dagre` CJS | `@dagrejs/dagre` ESM | dagre 3.x | Prefer scoped package in new code |
| Separate stream/start/end client flow | Unified `POST .../messages` SSE | Phase 4 D-01 | Client must not call stub start/end in normal UX |
| Static `home-shell.tsx` placeholder | Live data shell | Phase 5 | Evolve landmarks, don't rewrite grid blind |

**Deprecated/outdated:**
- Calling `POST /stream/start|end` from UI for chat — internal support only (Phase 4 D-02).
- Inter as primary sans — DESIGN.md retired.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Branch depth = dot-segment count of ltree `path` string | Depth collapse | Wrong collapse threshold behavior |
| A2 | Wave 0 will add GET threads + GET messages (not in locked out-of-scope) | Open Questions | Phase blocked without user approval to extend API |
| A3 | `GET /merge-events/{id}` is acceptable small addition for MRG-04 | Merge poll | Must fall back to admin routes or message inference |
| A4 | TanStack Start dev proxy serves `/api/v1` same-origin | SSE client | CORS/stream issues if proxy missing |
| A5 | `@dagrejs/dagre` import API matches Context7 examples | Standard Stack | Import path mismatch — verify at install time |

## Open Questions

1. **Read API surface for History + Transcript**
   - What we know: Only `POST /threads`, `GET .../branches`, `POST .../messages` (SSE) exist in `backend/README.md`. No list threads, no list messages.
   - What's unclear: Whether Phase 5 plan should include backend Wave 0 or assume parallel workstream.
   - Recommendation: **Add Wave 0 plans** — `GET /api/v1/threads` (owner-scoped, paginated), `GET /api/v1/branches/{branch_id}/messages` (cursor by `created_at`, includes `kind: merge_block` + metadata_json). Repository method `load_messages_for_branches` already exists server-side.

2. **Merge status polling endpoint**
   - What we know: `MergeResponse` returns `{ merge_event_id, status, existing }`; admin has `GET /admin/merge-queue/pending|dlq` with `MergeEventAdminItem` (`attempt_count`, `next_retry_at`, `last_error`).
   - What's unclear: User-scoped GET single merge event vs polling parent messages for merge_block.
   - Recommendation: **`GET /api/v1/merge-events/{id}`** (owner-checked) returning `MergeEventAdminItem` fields needed for D-14–D-16; alternatively poll parent messages every 2s until `merge_block.metadata.merge_event_id` matches (works once messages GET exists, weaker for DLQ countdown).

3. **Thread picker when multiple threads**
   - What we know: History rail shows threads; create via POST returns one thread.
   - Recommendation: `activeThreadId` alongside `activeBranchId` in search params; default to most recently created thread.

4. **Vite API proxy for local dev**
   - What we know: `api-client.ts` uses `window.location.origin` in browser.
   - Recommendation: Confirm TanStack Start/Vite proxy forwards `/api/v1` → `127.0.0.1:8000` in Wave 0 if not already configured.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js | frontend build/test | ✓ | v22.22.0 | — |
| pnpm | frontend packages | ✓ | 11.4.0 | npm |
| Vitest/jsdom | CAN-04 render test | ✓ (config in vite.config.ts) | vitest ^4.1.5 | — |
| `@xyflow/react` | Canvas | ✗ (not in package.json) | — | Install Wave 0 |
| `@dagrejs/dagre` | Layout | ✗ | — | Install Wave 0 |
| shadcn drawer/sheet/sonner | CAN-02 mobile | ✗ | — | `pnpm dlx shadcn@latest add ...` |
| Backend API | All data | ✓ (Phases 3–4) | FastAPI | Requires read routes for full UX |
| Postgres | API persistence | ✓ (docker compose) | — | — |

**Missing dependencies with no fallback:**
- Read list endpoints for threads/messages (blocks History + Transcript + merge success refresh until implemented).

**Missing dependencies with fallback:**
- shadcn components — install at phase start per UI-SPEC registry table.

## Validation Architecture

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest ^4.1.5 + @testing-library/react ^16.3.0 |
| Config file | `frontend/vite.config.ts` (`test.environment: jsdom`, `setupFiles: ['./src/test/setup.ts']`) |
| Quick run command | `cd frontend && pnpm vitest run src/features/canvas` |
| Full suite command | `cd frontend && pnpm test` |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| CAN-04 | Off-screen nodes not mounted (100+ fixture) | unit/integration | `pnpm vitest run src/features/canvas/branch-canvas.test.tsx -x` | ❌ Wave 0 |
| CAN-04 | Depth collapse excludes depth > 3 | unit | `pnpm vitest run src/features/canvas/depth-collapse.test.ts -x` | ❌ Wave 0 |
| CAN-07 | Breadcrumb → active branch (≤2 clicks) | unit | `pnpm vitest run src/features/canvas/navigation.test.ts -x` | ❌ Wave 0 |
| CAN-08 | Enter sends, Shift+Enter newline | unit | `pnpm vitest run src/features/canvas/composer.test.tsx -x` | ❌ Wave 0 |
| D-22 | SSE parser frames | unit | `pnpm vitest run src/lib/api-client.stream.test.ts -x` | ❌ Wave 0 |
| MRG-04 | Merge poll stops on succeeded/dlq | unit | `pnpm vitest run src/features/canvas/use-merge-poll.test.ts -x` | ❌ Wave 0 |
| CAN-01/02 | Responsive landmarks | component | Manual / future Playwright | ❌ |
| CAN-09 | a11y landmarks/focus | manual | UAT checklist | ❌ |

### Sampling Rate

- **Per task commit:** `pnpm vitest run src/features/canvas/<changed>.test.ts -x`
- **Per wave merge:** `cd frontend && pnpm test`
- **Phase gate:** Full frontend suite green + roadmap render-count test passing before `/gsd-verify-work`

### Wave 0 Gaps

- [ ] `frontend/src/features/canvas/` test fixtures (`buildSyntheticBranchTree`)
- [ ] `branch-canvas.test.tsx` — render-count assertion (roadmap criterion 3)
- [ ] `depth-collapse.test.ts` — pure function coverage
- [ ] `api-client` SSE reader + tests (mirror `consume_sse`)
- [ ] Backend read routes + pytest contract tests (if Wave 0 includes API)
- [ ] Optional: `@testing-library/user-event` for keyboard composer tests

## Security Domain

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes (dev stub) | Continue `X-User-Id` via `api-client.ts`; no login UI |
| V3 Session Management | no | N/A v1 |
| V4 Access Control | yes | All new GET routes must call `authorize_thread_owner` / `authorize_branch_owner` |
| V5 Input Validation | yes | Zod search params; Pydantic response models for new endpoints |
| V6 Cryptography | no | No new crypto in UI phase |

### Known Threat Patterns for stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Cross-user thread/message read | Information disclosure | Server-side ownership checks on every new GET (IDEN-02) |
| SSE injection via unsanitized tokens | Tampering/spoofing | Render assistant text through Streamdown; treat SSE as data not HTML |
| Fork spam / merge replay | Denial of service | Existing idempotency keys; UI disables fork while streaming |
| XSS in merge_block content | Tampering | Streamdown/sanitize; merge blocks are server-generated structured content |
| Leaking merge DLQ details | Information disclosure | User-scoped merge status only; do not expose other users' events in admin shape |

## Project Constraints (from workspace rules)

- Read `DESIGN.md` before UI decisions; Phase 5 UI-SPEC already locked to Pass 7 tokens/fonts/motion.
- Use `#/*` imports with explicit `.ts`/`.tsx` extensions and `import type` per `verbatimModuleSyntax`.
- Do not edit `routeTree.gen.ts`.
- GSD workflow: plans should flow through `/gsd-plan-phase`; research does not implement.
- No `.cursor/rules/` directory present — constraints sourced from `CLAUDE.md` / `AGENTS.md`.

## Sources

### Primary (HIGH confidence)

- Context7 `/xyflow/web` — MiniMap, `useReactFlow`, `fitView`, performance, dagre layout tutorial
- Context7 `/dagrejs/dagre` — `rankdir: 'LR'`, graph options, TypeScript API
- https://reactflow.dev/api-reference/react-flow#onlyrendervisibleelements — `onlyRenderVisibleElements` default `false`
- https://reactflow.dev/learn/advanced-use/performance — memoization, avoid `useNodes` in chrome, depth hide pattern
- Project `backend/README.md`, `backend/app/api/branches.py`, `backend/tests/conftest.py` (`consume_sse`)

### Secondary (MEDIUM confidence)

- npm registry: `@xyflow/react@12.11.0`, `@dagrejs/dagre@3.0.0`, `dagre@0.8.5`, `@types/dagre@0.7.54`
- `05-UI-SPEC.md`, `05-CONTEXT.md`, `DESIGN.md` — locked visual/interaction contract

### Tertiary (LOW confidence)

- WebSearch on React Flow 100+ node performance — community patterns align with official perf guide; canvas renderer still future work (xyflow#5442)

## Metadata

**Confidence breakdown:**
- Standard stack: **HIGH** — locked decisions + Context7 + npm verification
- Architecture: **HIGH** for client patterns; **MEDIUM** for API read-gap resolution
- Pitfalls: **HIGH** — verified against codebase (missing GET routes, React Flow defaults)

**Research date:** 2026-06-03
**Valid until:** 2026-07-03 (stable stack); re-check `@xyflow/react` minor releases if upgrading during execution

## RESEARCH COMPLETE

**Phase:** 5 - Canvas UI — Shell, Topology, Navigation
**Confidence:** HIGH (client stack); MEDIUM (API read surface)

### Key Findings

- Locked stack: `@xyflow/react` + `@dagrejs/dagre`, TanStack Query/Router, fetch SSE — no alternatives per CONTEXT.
- CAN-04 needs **two layers**: depth pre-filter (app) + `onlyRenderVisibleElements={true}` (React Flow); default culling is off.
- **Critical gap:** no `GET /threads` or `GET /branches/{id}/messages` — Wave 0 backend read routes required for History, Transcript, and merge success refresh.
- Recommend URL search params for `activeBranchId` + `threadId` (cheap deep links, satisfies D-05 discretion).
- Roadmap render-count test: synthetic 120-node fixture + `findAllByTestId('branch-node')` assertion with fixed viewport.

### File Created

`D:/z-chat-ai/.planning/phases/05-canvas-ui-shell-topology-navigation/05-RESEARCH.md`

### Confidence Assessment

| Area | Level | Reason |
|------|-------|--------|
| Standard Stack | HIGH | Locked + Context7 + npm versions |
| Architecture | MEDIUM | Client patterns verified; read API shape needs plan decision |
| Pitfalls | HIGH | Confirmed missing routes and React Flow defaults in docs/code |

### Open Questions

- Wave 0 scope for backend read routes (`threads`, `messages`, optional `merge-events/{id}`)
- Vite `/api/v1` proxy confirmation for browser SSE

### Ready for Planning

Research complete. Planner can now create PLAN.md files with Wave 0 read API tasks before canvas UI waves.
