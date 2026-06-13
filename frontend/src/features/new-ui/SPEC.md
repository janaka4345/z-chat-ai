# New UI Prototype — Canvas Chat Nodes Specification

**Created:** 2026-06-06  
**Source:** `/grill-me` session (15 locked decisions + 1 default)  
**Route:** `/ui-new`  
**Status:** Ready for implementation  
**Ambiguity score:** 0.05 (gate: ≤ 0.20)

---

## Goal

Deliver a **mock-data prototype** on `/ui-new` where each **branch** in a fork tree renders as a **full chat UI node** (~360×480px) on a **pan/zoom React Flow canvas**, so a user can overview multiple chats, click to focus one, and continue messaging locally — validating the “chat-on-canvas” hypothesis before changing the production Phase 5 shell.

---

## Background

### What exists today

| Area | State |
|------|--------|
| Route | `frontend/src/routes/ui-new.tsx` → `NewUiPage` placeholder |
| Dependencies | `@xyflow/react@12.11.0`, `@dagrejs/dagre@3.0.0` already in `frontend/package.json` |
| Phase 5 canvas | `frontend/src/features/canvas/` — compact **branch cards** (220×72px), transcript in **side panel**, three-column shell |
| Reference image | `ref_docs/ui-reference-chat.png` — multiple full chat windows connected left→right |
| Design system | `DESIGN.md` — Manrope/Fraunces/IBM Plex Mono, teal accent `#0D9488` |

### What this prototype tests (not production)

Phase 5 locked **compact nodes + side transcript**. This prototype inverts the hero surface: **the chat UI lives inside the canvas node**. Production `/` must not change until this prototype is reviewed.

---

## Locked decisions (grill-me)

| # | Topic | Decision |
|---|--------|----------|
| 1 | Scope | Experimental prototype on `/ui-new`; mock data only; no backend |
| 2 | Topology | One mock thread; each node = one **branch**; edges = `parent → child` fork lineage |
| 3 | Interaction | **Zoom-to-interact** — only one **active** branch is fully interactive |
| 4 | Activation | **Single click** on node → set active branch + `fitView` center that node |
| 5 | Node size | **Fixed 360×480px**; message list scrolls inside; composer pinned at bottom |
| 6 | Inactive nodes | **Muted** (~0.85 opacity), read-only, `pointer-events: none` on inner body; click on node wrapper still activates |
| 7 | Visual | **Hybrid** — `DESIGN.md` tokens + reference **layout** (card, bubble column, composer row) |
| 8 | Layout | **Dagre L→R** auto-layout; `nodesDraggable={false}` (mirror Phase 5) |
| 9 | Mock data | **Rich tree** — root + 3–4 forks, one nested fork (~5–6 nodes), varied message lengths, one branch with long thread |
| 10 | Send | **Local mock** — append user message; fake assistant reply after ~800ms delay (no SSE) |
| 11 | Chrome | **Zoom controls + fit-view + minimap** (click-to-jump); no history rail, no side transcript |
| 12 | Fork | **Skip v0** — static tree only |
| 13 | Initial view | **`fitView` all nodes** on first load |
| 14 | URL state | **`branch` search param** syncs active branch (e.g. `/ui-new?branch=2`) |
| 15 | Composer extras | **Decorative** paperclip + emoji icons (no-op); working send |
| 16 | Dimensions (default) | **360×480px** unless implementer documents a change |

---

## Requirements

### R1 — Canvas host

- **Current:** No React Flow on `/ui-new`.
- **Target:** Full-viewport canvas with pan, pinch/zoom, `onlyRenderVisibleElements={true}`, background `#F4F5F7`.
- **Acceptance:** User can pan and zoom; canvas fills viewport below any minimal page chrome.

### R2 — Chat branch custom node

- **Current:** Phase 5 `BranchNode` is a compact title card only.
- **Target:** `ChatBranchNode` custom node type containing:
  - Scrollable message list (user + assistant bubbles)
  - Pinned composer row: text input, decorative attach + emoji (disabled/no-op), send button
  - Teal focus ring when active; muted when inactive
- **Acceptance:** Node renders at 360×480px; active node allows scroll + typing; inactive node does not.

### R3 — Branch topology + dagre layout

- **Current:** Phase 5 `graph-layout.ts` uses `NODE_W=220`, `NODE_H=72`.
- **Target:** New layout module (or fork of graph-layout) with **constant** `CHAT_NODE_W=360`, `CHAT_NODE_H=480`, dagre `rankdir: 'LR'`, `nodesep`/`ranksep` tuned for wide nodes.
- **Acceptance:** Mock tree lays out left→right without overlap; re-layout stable when messages append (node size constant).

### R4 — Mock data store

- **Current:** No mock branch/message data for new-ui.
- **Target:** In-memory store (React state or small hook) with:
  - ~5–6 branches with `id`, `path`, `parentBranchId`
  - Messages per `branchId`: `{ id, role: 'user' | 'assistant', content }`
  - Pre-seeded varied content; **one branch** has 8+ messages for scroll stress test
- **Acceptance:** Page loads with full tree visible; each node shows correct branch messages.

### R5 — Active branch + URL sync

- **Current:** `ui-new` route has no search validation.
- **Target:** TanStack Router search param `branch?: number`; clicking node updates URL; loading `/ui-new?branch=N` sets active branch N and `fitView` that node.
- **Acceptance:** Click node → URL updates; refresh with `?branch=2` opens with branch 2 active and centered.

### R6 — Activation + fitView

- **Current:** N/A.
- **Target:** On `branch` change (click or minimap): `fitView({ nodes: [{ id }], padding: 0.2, duration: 180 })`; respect `prefers-reduced-motion` (duration 0).
- **Acceptance:** Single click centers active chat; reduced-motion users get instant jump.

### R7 — Mock send pipeline

- **Current:** N/A.
- **Target:** Send appends user message to active branch; after ~800ms appends canned assistant reply (e.g. echo or lorem); scroll message list to bottom on send.
- **Acceptance:** Typing + send works only on active branch; inactive composers disabled; assistant reply appears without API.

### R8 — Canvas chrome

- **Current:** Phase 5 has minimap in `canvas-minimap.tsx` (branch-colored).
- **Target:** React Flow `<Controls />` (zoom in/out, fit view) + `<MiniMap />` bottom-right; minimap click sets active `branch` (same as node click).
- **Acceptance:** Controls visible; minimap click jumps to branch and updates URL.

### R9 — Initial viewport

- **Current:** N/A.
- **Target:** On first mount (no specific branch focus yet), `fitView` all nodes with padding.
- **Acceptance:** First visit to `/ui-new` shows entire mock tree overview.

### R10 — Visual contract

- **Current:** `DESIGN.md` + reference layout hybrid not implemented on new-ui.
- **Target:**
  - Fonts: Manrope body 15px, Fraunces for optional branch label, IBM Plex Mono for path metadata if shown
  - Colors: surface `#FFFFFF`, border `#E2E5EA`, accent `#0D9488`, field `#F4F5F7`, text `#0F1419` / muted `#5C6B7A`
  - Bubbles: user right-aligned, assistant left-aligned; accent stripe (teal left for assistant, slate right for user) per reference **structure**, not reference blue
  - Import `@xyflow/react/dist/style.css` once in canvas entry component
- **Acceptance:** Visual review against `DESIGN.md` tokens; layout matches reference card-in-node pattern.

---

## Boundaries

### In scope

- All files under `frontend/src/features/new-ui/` (canvas, nodes, mock data, hooks)
- `frontend/src/routes/ui-new.tsx` — wire page + `validateSearch` for `branch`
- Vitest tests for: mock store send, layout dimensions, URL/active-branch hook (co-located)
- Reuse **patterns** from `frontend/src/features/canvas/` (not replace production canvas)

### Out of scope

| Item | Reason |
|------|--------|
| Backend / API / SSE | Prototype is mock-only (decision #1, #10) |
| Fork creation UI | Deferred to v1 of prototype (decision #12) |
| History rail, transcript column, breadcrumbs | Chrome minimal (decision #11) |
| Changes to `/` or `app-shell.tsx` | Prototype isolated on `/ui-new` |
| Freeform node drag | Locked out (decision #8) |
| Functional attach / emoji | Decorative only (decision #15) |
| `routeTree.gen.ts` hand-edits | Regenerated by TanStack Router |

---

## Constraints

- **Stack:** TanStack Start/Router, React 19, Tailwind v4, `#/*` imports, explicit `.ts`/`.tsx` extensions, `import type` per `verbatimModuleSyntax`.
- **React Flow:** `nodesDraggable={false}`, `nodesConnectable={false}`, `onlyRenderVisibleElements={true}`.
- **Dagre:** Use `@dagrejs/dagre` (not legacy `dagre` package).
- **Pointer events:** Inactive nodes must not steal pan gestures — use `nodrag nopan` classes on interactive inner elements when active (React Flow convention).
- **Design:** Read `DESIGN.md` before visual work; flag divergence in PR notes.

---

## Suggested module layout

```text
frontend/src/features/new-ui/
├── SPEC.md                          # This file
├── new-ui-page.tsx                  # Page shell → ChatCanvas
├── chat-canvas.tsx                  # ReactFlowProvider + ReactFlow + chrome
├── chat-branch-node.tsx             # Custom node: messages + composer
├── constants.ts                     # CHAT_NODE_W, CHAT_NODE_H, FIT_VIEW_DURATION_MS
├── mock-data.ts                     # Static branches + seed messages
├── hooks/
│   ├── use-mock-chat-store.ts       # branches, messages, sendMessage()
│   └── use-new-ui-branch.ts         # URL ↔ branch sync (mirror use-active-branch)
└── lib/
    └── chat-graph-layout.ts         # branches → nodes/edges → dagre layout
```

---

## Mock data schema

```typescript
type MockBranch = {
  id: number
  path: string           // e.g. "root", "root.a", "root.a.1"
  parentBranchId: number | null
  title: string          // display label on node header (optional)
}

type MockMessage = {
  id: string
  branchId: number
  role: 'user' | 'assistant'
  content: string
  createdAt?: string     // optional ISO for ordering
}
```

### Minimum tree shape (decision #9)

```text
root (id: 1)
├── fork-a (id: 2)
│   └── fork-a-1 (id: 4)    # nested fork
├── fork-b (id: 3)
└── fork-c (id: 5)          # optional 5th–6th node if needed for sibling stress
```

Seed **fork-a** or **fork-a-1** with 8+ messages for internal scroll testing.

---

## Route contract

**Path:** `/ui-new`

**Search params:**

| Param | Type | Description |
|-------|------|-------------|
| `branch` | `number` (optional) | Active branch id; drives focus ring, interactivity, fitView |

**Example:** `/ui-new?branch=4`

Implement `validateSearch` with Zod on `ui-new.tsx` route (mirror `frontend/src/routes/index.tsx` home search pattern).

---

## Reuse map (Phase 5)

| Borrow | From | Adapt |
|--------|------|-------|
| Dagre L→R layout flow | `features/canvas/lib/graph-layout.ts` | New constants 360×480; new node type |
| fitView on branch change | `features/canvas/branch-canvas.tsx` | Same effect; different node dimensions |
| Minimap click-to-jump | `features/canvas/canvas-minimap.tsx` | Copy or thin wrapper for new-ui |
| URL branch param pattern | `features/canvas/hooks/use-active-branch.ts` | Simpler: `branch` only (no `thread`) |
| Reduced motion | `branch-canvas.tsx` `prefersReducedMotion()` | Reuse helper |

**Do not** swap production `BranchNode` or wire new-ui into `app-shell.tsx`.

---

## Acceptance criteria (verifier checklist)

- [ ] `/ui-new` renders full-viewport React Flow canvas with 5–6 chat nodes
- [ ] Dagre lays out nodes left→right; nodes are not draggable
- [ ] First load shows `fitView` of entire tree
- [ ] Clicking a node sets `?branch=N`, centers node, enables composer + scroll
- [ ] Inactive nodes are muted and non-interactive inside (pan still works on canvas)
- [ ] Send on active branch adds user message + delayed fake assistant reply
- [ ] One branch has enough messages to scroll inside the 360×480 card
- [ ] Zoom controls and minimap work; minimap click activates branch
- [ ] Attach and emoji icons visible but do nothing
- [ ] No network calls to backend from this route
- [ ] Production `/` route unchanged
- [ ] Vitest: at least mock send + layout node dimensions covered

---

## Implementation notes for agents

1. **Start** by replacing `new-ui-page.tsx` placeholder with full-height `ChatCanvas`.
2. **Register** custom node type (e.g. `chatBranch`) in `nodeTypes`; set dagre node dimensions to 360×480 before `layout()`.
3. **Stop propagation** on composer clicks when active (`event.stopPropagation()`) so React Flow does not treat send as canvas click.
4. **Active node** inner scroll: apply `nodrag` class on message list container; when inactive, `pointer-events-none` on entire node content except wrapper click target.
5. **Edges:** `#94A3B8`, 2px; handles left (target) / right (source) like Phase 5 `BranchNode`.
6. **Fake assistant reply:** keep trivial — e.g. `"Got it — this is a mock reply on branch {path}."`
7. **Tests:** co-locate under `features/new-ui/**/*.test.ts(x)`.

---

## Open questions (none blocking)

All grill-me branches resolved. If implementer changes node dimensions from 360×480, document in commit/PR and update `constants.ts` + this spec.

---

## References

- Reference layout: `ref_docs/ui-reference-chat.png`
- Design tokens: `DESIGN.md`
- Phase 5 canvas (production, do not modify for this work): `frontend/src/features/canvas/`
- Phase 5 UI contract (contrast only): `.planning/phases/05-canvas-ui-shell-topology-navigation/05-UI-SPEC.md`
