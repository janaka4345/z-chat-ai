---
phase: 05b-canvas-chat-node-integration
plan: "05b-02"
type: execute
wave: 1
depends_on:
  - 05b-01
files_modified:
  - frontend/src/features/canvas/chat/chat-branch-canvas.tsx
  - frontend/src/features/canvas/chat/chat-branch-node.tsx
  - frontend/src/features/canvas/chat/lib/branch-display.ts
  - frontend/src/features/canvas/chat/lib/chat-graph-layout.ts
  - frontend/src/features/canvas/chat/lib/branch-display.test.ts
  - frontend/src/features/canvas/chat/lib/chat-graph-layout.test.ts
  - frontend/src/features/canvas/constants.ts
autonomous: true
requirements:
  - CAN5B-02
  - CAN5B-03
must_haves:
  truths:
    - "ChatBranchCanvas renders 360×480 nodes from live listThreadBranches data"
    - "Dagre L→R layout uses CHAT_NODE_W=360 and CHAT_NODE_H=480"
    - "Edges use sourceHandle fork-{messageId} when fork_source_message_id is present"
    - "Depth-collapse filters branches at CANVAS_COLLAPSE_DEPTH threshold"
  artifacts:
    - path: frontend/src/features/canvas/chat/chat-branch-canvas.tsx
      provides: "React Flow host with live branch query"
      min_lines: 80
    - path: frontend/src/features/canvas/chat/lib/chat-graph-layout.ts
      provides: "buildChatFlowElements with message-anchored edges"
      exports: ["buildChatFlowElements", "layoutChatBranchGraph"]
    - path: frontend/src/features/canvas/constants.ts
      provides: "CHAT_NODE_W, CHAT_NODE_H constants"
  key_links:
    - from: frontend/src/features/canvas/chat/lib/chat-graph-layout.ts
      to: frontend/src/lib/api-client.ts
      via: "BranchSummary.fork_source_message_id for edges"
      pattern: "fork_source_message_id"
    - from: frontend/src/features/canvas/chat/chat-branch-canvas.tsx
      to: frontend/src/features/canvas/hooks/use-active-branch.ts
      via: "props threadId activeBranchId onActiveBranchChange"
      pattern: "activeBranchId"
---

<objective>

Promote **`features/new-ui/`** → **`features/canvas/chat/`** and wire **`ChatBranchCanvas`** to live **`listThreadBranches`** with 360×480 dagre layout and message-anchored edges (**CAN5B-02**, **CAN5B-03**, **D-16**).

**Purpose:** Replace compact `BranchCanvas` graph model with chat-in-node topology backed by API lineage from Wave 0.

**Output:** Production chat canvas module (mock hooks removed), migrated Vitest for layout/edges, dagre constants in `constants.ts`.

</objective>

<execution_context>

@D:/z-chat-ai/.cursor/get-shit-done/workflows/execute-plan.md
@D:/z-chat-ai/.cursor/get-shit-done/templates/summary.md

</execution_context>

<context>

@.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md
@.planning/phases/05b-canvas-chat-node-integration/05b-UI-SPEC.md
@.planning/phases/05b-canvas-chat-node-integration/05b-PATTERNS.md
@frontend/src/features/new-ui/chat-canvas.tsx
@frontend/src/features/new-ui/chat-branch-node.tsx
@frontend/src/features/new-ui/lib/chat-graph-layout.ts
@frontend/src/features/new-ui/lib/branch-display.ts
@frontend/src/features/canvas/branch-canvas.tsx
@frontend/src/features/canvas/lib/depth-collapse.ts
@frontend/src/features/canvas/constants.ts

</context>

<tasks>

<task type="auto">

<name>Task 1: Promote chat module files and swap mock types to BranchSummary</name>

<files>
frontend/src/features/canvas/chat/chat-branch-canvas.tsx, frontend/src/features/canvas/chat/chat-branch-node.tsx, frontend/src/features/canvas/chat/lib/branch-display.ts, frontend/src/features/canvas/chat/lib/chat-graph-layout.ts, frontend/src/features/canvas/constants.ts
</files>

<read_first>

- `frontend/src/features/new-ui/chat-canvas.tsx` — prototype React Flow host
- `frontend/src/features/new-ui/chat-branch-node.tsx` — 360×480 node anatomy
- `frontend/src/features/new-ui/lib/branch-display.ts` — `forkHandleId`, segment helpers
- `frontend/src/features/new-ui/lib/chat-graph-layout.ts` — dagre + edges
- `.planning/phases/05b-canvas-chat-node-integration/05b-PATTERNS.md` — type swap patterns
- `DESIGN.md` — tokens for node styling

</read_first>

<action>

1. Create **`frontend/src/features/canvas/chat/`** tree by copying/adapting from **`features/new-ui/`** per **D-16** — use **`#/*`** imports with **`.ts`/`.tsx`** extensions and **`import type`** per project conventions.
2. Replace all **`MockBranch`/`MockMessage`** with **`BranchSummary`** / API message types from **`#/lib/api-client.ts`**; rename **`forkSourceMessageId`** → **`fork_source_message_id`** in **`getChildrenByForkMessage`** (**D-17**).
3. Add **`CHAT_NODE_W = 360`**, **`CHAT_NODE_H = 480`** to **`frontend/src/features/canvas/constants.ts`** (keep existing **`NODE_W`/`NODE_H`** until Wave 4 delete).
4. **`ChatBranchNode`**: implement inactive **0.85 opacity**, fixed **360×480** dimensions, header title from path (`Branch {last segment}` per PATTERNS), target handle id **`"target"`**, **`data-testid="chat-branch-node"`** — segments prop placeholder acceptable until plan 05b-03 wires hook.
5. Do **not** swap **`AppShell`** yet (Wave 2); do **not** delete **`new-ui/`** yet (**D-15**).

</action>

<acceptance_criteria>

- `features/canvas/chat/` exists with canvas + node + lib files
- No imports from `features/new-ui/` in promoted files
- Constants CHAT_NODE_W/H exported
- `pnpm exec tsc --noEmit` passes

</acceptance_criteria>

<verify>

<automated>cd frontend && pnpm exec tsc --noEmit 2>&1 | tail -5; test -f frontend/src/features/canvas/chat/chat-branch-canvas.tsx && test -f frontend/src/features/canvas/chat/lib/chat-graph-layout.ts</automated>

</verify>

<done>

- Chat module promoted with API types
- Node renders at 360×480 per UI-SPEC

</done>

</task>

<task type="auto">

<name>Task 2: Wire ChatBranchCanvas to live branches, depth-collapse, fitView overview</name>

<files>
frontend/src/features/canvas/chat/chat-branch-canvas.tsx
</files>

<read_first>

- `frontend/src/features/canvas/branch-canvas.tsx` — production wiring pattern (ReactFlow props, minimap, depth-collapse)
- `frontend/src/features/canvas/hooks/use-branch-graph.ts` — branch list query pattern
- `.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md` — **D-04**, **D-05**, **D-07**
- `frontend/src/features/canvas/canvas-minimap.tsx`

</read_first>

<action>

1. **`ChatBranchCanvas`** accepts **`threadId`**, **`activeBranchId`**, **`onActiveBranchChange`** (mirror **`BranchCanvasProps`**) — shell passes from **`useActiveBranch`** later.
2. Fetch branches via TanStack Query **`queryKeys.branches(threadId)`** + **`listThreadBranches`** (same as **`use-branch-graph.ts`**).
3. Apply **`filterBranchesForCollapse`** with **`CANVAS_COLLAPSE_DEPTH`** before **`buildChatFlowElements`** + **`layoutChatBranchGraph`** (**CAN5B-02**).
4. **`nodesDraggable={false}`**, **`onlyRenderVisibleElements`**, reuse **`CanvasMinimap`** with click → **`onActiveBranchChange`** + fitView (**D-07** prep).
5. Node click → set active branch + **`fitView({ nodes: [{ id: String(branchId) }], padding: 0.25, duration })`** (**D-07**).
6. First thread load overview: **`fitView({ padding: 0.2 })`** on all nodes once per thread (**D-05**); use ref keyed by **`threadId`**; respect **`prefers-reduced-motion`** → **0ms** duration.
7. Keep **`BranchCanvas`** in production shell for now — expose **`ChatBranchCanvas`** for dev wiring only if needed; full shell swap is Wave 2 (**D-14**).

</action>

<acceptance_criteria>

- Live branch list drives React Flow nodes/edges
- Overview fitView fires once on thread load with padding 0.2
- Single-node fitView on activation with padding 0.25
- Depth-collapse chevron state preserved in canvas host

</acceptance_criteria>

<verify>

<automated>cd frontend && pnpm exec tsc --noEmit</automated>

</verify>

<done>

- ChatBranchCanvas connected to live API topology
- fitView choreography matches D-05/D-07

</done>

</task>

<task type="auto" tdd="true">

<name>Task 3: Migrate layout + edge Vitest; assert fork handle edges</name>

<files>
frontend/src/features/canvas/chat/lib/chat-graph-layout.test.ts, frontend/src/features/canvas/chat/lib/branch-display.test.ts
</files>

<read_first>

- `frontend/src/features/new-ui/lib/chat-graph-layout.test.ts` — edge handle assertions
- `frontend/src/features/new-ui/lib/branch-display.test.ts` — segment/fork map tests
- `.planning/phases/05b-canvas-chat-node-integration/05b-RESEARCH.md` — CAN5B-03 test map

</read_first>

<behavior>

- Test 1: `buildChatFlowElements` edge has `sourceHandle === forkHandleId(parentMessageId)` when child has `fork_source_message_id`
- Test 2: Root branch produces no parent edge requiring fork handle
- Test 3: `getChildrenByForkMessage` groups siblings by `fork_source_message_id`
- Test 4: Dagre layout positions nodes with width 360 height 480

</behavior>

<action>

1. Move tests from **`new-ui/lib/*.test.ts`** → **`canvas/chat/lib/`**; update imports to **`#/features/canvas/chat/lib/...`**.
2. Fixtures must include **`fork_source_message_id`** on **`BranchSummary`** objects (CAN5B-03).
3. Run tests — all green before marking complete.

</action>

<acceptance_criteria>

- All migrated Vitest tests pass
- Edge sourceHandle pattern verified automatically

</acceptance_criteria>

<verify>

<automated>cd frontend && pnpm test chat-graph-layout.test branch-display.test</automated>

</verify>

<done>

- CAN5B-02 and CAN5B-03 graph/edge behavior covered by unit tests

</done>

</task>

</tasks>

<threat_model>

## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| browser→API | Branch list fetched with owner headers via existing api-client |
| React Flow DOM | Custom nodes render thread data; no HTML injection from API (Streamdown deferred to Wave 3) |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-05b-03 | Information disclosure | listThreadBranches | mitigate | Rely on server ownership checks; no client-side thread id guessing |
| T-05b-04 | Spoofing | Mock data in promoted module | mitigate | Remove all mock store references; live query only |
| T-05b-SC | Tampering | npm installs | accept | No new packages — pinned @xyflow/react, @dagrejs/dagre already in repo |

</threat_model>

<verification>

- `pnpm test chat-graph-layout.test branch-display.test` passes
- `pnpm exec tsc --noEmit` passes
- ChatBranchCanvas renders live nodes in dev when mounted with valid threadId

</verification>

<success_criteria>

- 360×480 chat nodes with dagre L→R layout (CAN5B-02)
- Message-anchored edges from fork ports (CAN5B-03)

</success_criteria>

<output>

Create `.planning/phases/05b-canvas-chat-node-integration/05b-02-SUMMARY.md` when done

</output>
