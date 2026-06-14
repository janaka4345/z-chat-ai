---
phase: 05b-canvas-chat-node-integration
plan: "05b-08"
type: execute
wave: 7
depends_on:
  - 05b-07
files_modified:
  - frontend/src/features/canvas/app-shell.tsx
  - frontend/src/features/canvas/canvas-home.tsx
  - frontend/src/features/canvas/chat/chat-branch-canvas.tsx
  - frontend/src/features/canvas/shell.test.tsx
autonomous: true
requirements:
  - CAN5B-09
  - CAN5B-10
must_haves:
  truths:
    - "Two-column shell (History + Canvas) fills the viewport height with no large empty gray area below content"
    - "React Flow canvas pane has non-zero height so MiniMap renders scaled node rects"
    - "Overview fitView on thread load frames all nodes with padding 0.2 (D-05)"
    - "Node click, breadcrumb, and minimap navigation center target node with padding 0.25 after layout settles (D-07)"
  artifacts:
    - path: frontend/src/features/canvas/app-shell.tsx
      provides: "h-dvh flex height chain from root through grid to canvas panel"
    - path: frontend/src/features/canvas/chat/chat-branch-canvas.tsx
      provides: "h-full ReactFlow + deferred fitView after layoutKey settles"
  key_links:
    - from: frontend/src/features/canvas/app-shell.tsx
      to: frontend/src/features/canvas/chat/chat-branch-canvas.tsx
      via: "CanvasSlot passes h-full min-h-0 flex-1"
      pattern: "ChatBranchCanvas"
    - from: frontend/src/features/canvas/chat/chat-branch-canvas.tsx
      to: "@xyflow/react"
      via: "fitView after layoutKey / requestAnimationFrame"
      pattern: "fitView\\(\\{"
---

<objective>

Close **UAT gaps 1, 2, 3, 4, 10** — fix the broken viewport height chain so the canvas shell fills the screen, MiniMap receives real pane dimensions, and fitView (overview + single-node) runs after dagre layout settles.

**Purpose:** UAT diagnosed root cause: `app-shell.tsx` uses `min-h-screen` without `flex-1 min-h-0` chain; ReactFlow capped at `min-h-[280px]` so canvas occupies ~top third; fitView calls are imperceptible on collapsed viewport and may race pre-layout.

**Output:** Full-viewport shell, working minimap, reliable fitView on all navigation paths.

</objective>

<execution_context>

@D:/z-chat-ai/.cursor/get-shit-done/workflows/execute-plan.md
@D:/z-chat-ai/.cursor/get-shit-done/templates/summary.md

</execution_context>

<context>

@.planning/phases/05b-canvas-chat-node-integration/05b-UAT.md
@.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md
@.planning/phases/05b-canvas-chat-node-integration/05b-UI-SPEC.md
@frontend/src/features/canvas/app-shell.tsx
@frontend/src/features/canvas/chat/chat-branch-canvas.tsx
@frontend/src/features/canvas/canvas-minimap.tsx

</context>

<tasks>

<task type="auto">

<name>Task 1: Wire viewport height chain from shell root to ReactFlow</name>

<files>
frontend/src/features/canvas/app-shell.tsx, frontend/src/features/canvas/canvas-home.tsx, frontend/src/features/canvas/chat/chat-branch-canvas.tsx
</files>

<read_first>

- `frontend/src/features/canvas/app-shell.tsx` — current `min-h-screen` + `py-8` wrapper without flex stretch
- `frontend/src/features/canvas/chat/chat-branch-canvas.tsx` — ReactFlow wrapper at L414–430 with `min-h-[280px] flex-1`
- `.planning/phases/05b-canvas-chat-node-integration/05b-UAT.md` — gaps for tests 1, 4, 10
- `DESIGN.md` — shell background `#F4F5F7`, surface tokens unchanged

</read_first>

<action>

1. In **`AppShellLayout`** root div: replace `min-h-screen` with **`h-dvh flex flex-col overflow-hidden`** (keep font/color/bg styles).
2. Inner wrapper (`mx-auto max-w-[1400px] …`): add **`flex flex-1 min-h-0 flex-col`**; reduce vertical padding to **`py-4 lg:py-6`** so canvas gets more height (keep horizontal `px-6 lg:px-8`).
3. Grid container (`gap-6` + grid classes): add **`flex-1 min-h-0`**.
4. **`canvasPanel` `<main>`**: add **`flex-1 min-h-0`**; inner flex child already has `min-h-0 flex-1` — ensure **`canvasPanel`** itself stretches in grid (both columns same row height on desktop).
5. **`historyPanel`**: add **`min-h-0 overflow-y-auto`** so tall history does not blow grid height.
6. **`CanvasSlot`**: change `ChatBranchCanvas` className from `min-h-[280px] flex-1` to **`h-full min-h-0 flex-1`**.
7. In **`chat-branch-canvas.tsx`**: outer wrapper and ReactFlow `className` use **`h-full min-h-0 flex-1`** (drop standalone `min-h-[280px]` on ReactFlow — parent now supplies height). Keep `min-h-[320px]` only as fallback on `ChatBranchCanvas` root if no className passed.
8. **`BootstrapLoading`** in `canvas-home.tsx`: use **`h-dvh`** instead of `min-h-screen` for consistency.

</action>

<acceptance_criteria>

- `app-shell.tsx` root element className includes `h-dvh` and `flex flex-col`
- `app-shell.tsx` grid div includes `flex-1 min-h-0`
- `CanvasSlot` passes `h-full min-h-0 flex-1` to `ChatBranchCanvas`
- `chat-branch-canvas.tsx` ReactFlow wrapper uses `h-full min-h-0` not `min-h-[280px]` as primary height
- `pnpm test --run frontend/src/features/canvas/shell.test.tsx` exits 0

</acceptance_criteria>

</task>

<task type="auto">

<name>Task 2: Defer fitView until layout settles on all navigation paths</name>

<files>
frontend/src/features/canvas/chat/chat-branch-canvas.tsx
</files>

<read_first>

- `frontend/src/features/canvas/chat/chat-branch-canvas.tsx` — `fitViewToBranch`, `navigateToBranch`, overview effect L340–358
- `.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md` — **D-05** (padding 0.2 overview), **D-07** (padding 0.25 single-node)
- `frontend/src/features/canvas/chat/lib/constants.ts` — `FIT_VIEW_DURATION_MS`

</read_first>

<action>

1. Add helper **`scheduleFitView(fn: () => void)`** that defers via **`requestAnimationFrame` → requestAnimationFrame** (double rAF) so dagre node positions exist before fitView.
2. Refactor **`fitViewToBranch`**: wrap `fitView({ nodes: [{ id }], padding: 0.25, duration })` inside `scheduleFitView`.
3. Refactor overview fitView (first load per threadId): wrap `fitView({ padding: 0.2, duration })` inside `scheduleFitView`.
4. **`navigateToBranch`**: call `onActiveBranchChange(branchId)` only; **remove synchronous `fitViewToBranch`** — rely on effect below to avoid racing layout before active width change.
5. Add effect keyed on **`[activeBranchId, layoutKey, nodes.length, threadId]`** (skip when `nodes.length === 0`): when `overviewFitThreadRef` already set for thread, call **`fitViewToBranch(activeBranchId)`** via scheduleFitView when `activeBranchId` changes.
6. Ensure **`handleNodeClick`**, **`handleMinimapSelect`**, breadcrumb **`onSelectBranch`**, and **`onForkSuccess`** all route through **`navigateToBranch`** (single code path).
7. After height fix, manually verify in dev: click inactive node → URL updates AND viewport visibly centers node.

</action>

<acceptance_criteria>

- `navigateToBranch` does not call `fitView` synchronously before state update
- Overview fitView uses `padding: 0.2`; single-node uses `padding: 0.25`
- Both fitView call sites use double-`requestAnimationFrame` deferral
- `chat-branch-canvas.tsx` contains effect that triggers fitView on `activeBranchId` + `layoutKey` change
- `pnpm test --run` exits 0 (full frontend suite)

</acceptance_criteria>

</task>

<task type="auto">

<name>Task 3: Extend shell tests for viewport height contract</name>

<files>
frontend/src/features/canvas/shell.test.tsx
</files>

<read_first>

- `frontend/src/features/canvas/shell.test.tsx` — existing landmark tests
- `frontend/src/features/canvas/app-shell.tsx` — post Task 1 class names

</read_first>

<action>

1. Add test **`uses viewport-height shell classes`**: render `AppShellLayout`, assert root wrapper has class matching `/h-dvh/` and grid/main descendants include `min-h-0` or `flex-1` (query root via `container.firstChild` className).
2. Keep existing transcript landmark absence test unchanged.

</action>

<acceptance_criteria>

- `shell.test.tsx` includes test asserting root shell uses `h-dvh`
- `cd frontend && pnpm test --run` reports all tests passed

</acceptance_criteria>

</task>

</tasks>

<verification>

1. `cd frontend && pnpm test --run` — full suite green
2. Dev smoke: open `/` with 3+ branches — canvas fills viewport; minimap shows node rects; click node centers it

</verification>

<success_criteria>

- UAT tests 1, 2, 3, 4, 10 root causes addressed in code
- No regression in shell landmark tests or golden-path Vitest
- Canvas + minimap usable at full viewport height

</success_criteria>
