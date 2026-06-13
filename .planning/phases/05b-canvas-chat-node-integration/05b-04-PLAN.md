---
phase: 05b-canvas-chat-node-integration
plan: "05b-04"
type: execute
wave: 3
depends_on:
  - 05b-02
  - 05b-03
files_modified:
  - frontend/src/features/canvas/app-shell.tsx
  - frontend/src/features/canvas/shell.test.tsx
  - frontend/src/features/canvas/chat/chat-branch-canvas.tsx
  - frontend/src/features/canvas/chat/chat-branch-node.tsx
  - frontend/src/features/canvas/chat/lib/chat-graph-layout.ts
  - frontend/src/features/canvas/branch-breadcrumbs.tsx
autonomous: true
requirements:
  - CAN5B-08
  - CAN5B-09
  - CAN5B-10
must_haves:
  truths:
    - "Shell is two-column History · Canvas only — no transcript column or mobile sheet"
    - "CanvasSlot renders ChatBranchCanvas instead of BranchCanvas"
    - "Breadcrumb strip overlays canvas panel top; clicks sync URL and fitView"
    - "Mobile active node width is min(360px, calc(100vw - 32px)) with dagre re-layout"
  artifacts:
    - path: frontend/src/features/canvas/app-shell.tsx
      provides: "Two-column grid without transcript"
    - path: frontend/src/features/canvas/chat/chat-branch-canvas.tsx
      provides: "CanvasBreadcrumbOverlay + mobile width layout pass"
  key_links:
    - from: frontend/src/features/canvas/app-shell.tsx
      to: frontend/src/features/canvas/chat/chat-branch-canvas.tsx
      via: "CanvasSlot imports ChatBranchCanvas"
      pattern: "ChatBranchCanvas"
    - from: frontend/src/features/canvas/chat/chat-branch-canvas.tsx
      to: frontend/src/features/canvas/hooks/use-active-branch.ts
      via: "setActiveBranchId on breadcrumb/minimap/node click"
      pattern: "setActiveBranchId"
---

<objective>

Cut over shell to **two-column History · Canvas**, swap production canvas to **`ChatBranchCanvas`**, add breadcrumb overlay, and implement mobile active-node responsive width with dagre re-layout (**CAN5B-08**, **CAN5B-09**, **CAN5B-10**, **D-14**, **D-19**).

**Purpose:** Atomic user-facing cutover only after chat nodes render live topology (Waves 0–1 complete). Transcript column removed; breadcrumbs move to canvas overlay per PRD Q27.

**Output:** Updated AppShell, landmark tests, mobile layout pass.

</objective>

<execution_context>

@D:/z-chat-ai/.cursor/get-shit-done/workflows/execute-plan.md
@D:/z-chat-ai/.cursor/get-shit-done/templates/summary.md

</execution_context>

<context>

@.planning/phases/05b-canvas-chat-node-integration/05b-UI-SPEC.md
@.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md
@.planning/phases/05b-canvas-chat-node-integration/PRD.md
@frontend/src/features/canvas/app-shell.tsx
@frontend/src/features/canvas/branch-breadcrumbs.tsx
@frontend/src/features/canvas/shell.test.tsx
@frontend/src/routes/index.tsx

</context>

<tasks>

<task type="auto">

<name>Task 1: Two-column shell surgery — remove transcript column/sheet</name>

<files>
frontend/src/features/canvas/app-shell.tsx, frontend/src/features/canvas/shell.test.tsx
</files>

<read_first>

- `frontend/src/features/canvas/app-shell.tsx` — three-column grid, TranscriptSlot, mobile sheet
- `.planning/phases/05b-canvas-chat-node-integration/05b-UI-SPEC.md` — Layout & Responsive, landmarks
- `.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md` — **D-14**, **D-15**
- `frontend/src/features/canvas/shell.test.tsx` — transcript landmark assertions

</read_first>

<action>

1. Replace grid classes with two-column layout: **`lg:grid-cols-[minmax(188px,220px)_minmax(0,1fr)]`**, tablet variant without transcript third column per UI-SPEC.
2. Remove **`transcript`** prop/slot, **`TranscriptSlot`**, **`transcriptOpen`** state, mobile transcript **`Sheet`**, toolbar toggle for transcript.
3. **`CanvasSlot`**: swap **`BranchCanvas`** → **`ChatBranchCanvas`** with **`useActiveBranch`** props (**D-16**).
4. Remove **`useMessageStream`** / **`Composer`** from shell — they move to active node in plan 05b-05 (leave stub or read-only nodes until Wave 3 if 05b-04 lands first; coordinate: shell must not reference deleted transcript paths).
5. Update **`shell.test.tsx`**: assert **`nav` History + `main` canvas only** — remove **`complementary` transcript** expectations (**CAN5B-08**).
6. Keep History drawer on mobile unchanged.

</action>

<acceptance_criteria>

- No transcript column, slot, or mobile sheet in AppShell
- shell.test.tsx passes with two-column landmarks
- `/` renders ChatBranchCanvas in main region

</acceptance_criteria>

<verify>

<automated>cd frontend && pnpm test shell.test</automated>

</verify>

<done>

- CAN5B-08: two-column canvas-primary shell

</done>

</task>

<task type="auto">

<name>Task 2: Breadcrumb canvas overlay + unified navigation fitView</name>

<files>
frontend/src/features/canvas/chat/chat-branch-canvas.tsx, frontend/src/features/canvas/branch-breadcrumbs.tsx
</files>

<read_first>

- `frontend/src/features/canvas/branch-breadcrumbs.tsx` — segment click handlers
- `.planning/phases/05b-canvas-chat-node-integration/05b-UI-SPEC.md` — CanvasBreadcrumbOverlay z-index, copy
- `.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md` — **D-07**, **D-06**

</read_first>

<action>

1. Add **`CanvasBreadcrumbOverlay`** wrapper inside canvas panel: absolute top strip **`z-20`**, **`#FFFFFF`** background, border-bottom **`#E2E5EA`**, padding **16px** per UI-SPEC.
2. Render existing **`BranchBreadcrumbs`** with **`threadId`**, **`activeBranchId`**, **`onBranchSelect`** → **`setActiveBranchId`** + **`fitView({ nodes: [target], padding: 0.25 })`** (**D-07**, **CAN5B-09**).
3. Ensure minimap click, node click, fork-port jump (stub OK until 05b-05), and History row all use same **`setActiveBranchId`** path — invalid **`?branch=`** falls back to root/first branch (**D-06**).
4. Do **not** dual-case parent+child fitView framing (**D-08**).

</action>

<acceptance_criteria>

- Breadcrumbs visible above React Flow field
- Breadcrumb segment click updates URL search param and centers node
- All nav paths share useActiveBranch state

</acceptance_criteria>

<verify>

<automated>cd frontend && pnpm test navigation.test 2>/dev/null || cd frontend && pnpm exec tsc --noEmit</automated>

</verify>

<done>

- CAN5B-09: breadcrumb overlay with synced navigation

</done>

</task>

<task type="auto">

<name>Task 3: Mobile active node width + dagre re-layout (D-19)</name>

<files>
frontend/src/features/canvas/chat/chat-branch-node.tsx, frontend/src/features/canvas/chat/lib/chat-graph-layout.ts, frontend/src/features/canvas/chat/chat-branch-canvas.tsx
</files>

<read_first>

- `.planning/phases/05b-canvas-chat-node-integration/05b-UI-SPEC.md` — mobile active width Q29
- `.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md` — **D-19**
- `frontend/src/features/canvas/chat/lib/chat-graph-layout.ts` — dagre node dimensions

</read_first>

<action>

1. Detect **`<768px`** viewport (matchMedia or existing shell layoutMode) — active node only gets width **`min(360px, calc(100vw - 32px))`**; inactive stay **360px** (**CAN5B-10**).
2. Parameterize **`layoutChatBranchGraph`** to accept per-node width map: active branch id → computed mobile width when breakpoint matches.
3. Re-run layout when **`activeBranchId`** changes on mobile — prevent sibling overlap at 375px viewport.
4. Active node height cap **480px**; internal message list scrolls.
5. Trigger **`useUpdateNodeInternals`** for affected nodes after layout pass (prep **D-18** full wiring in 05b-05).

</action>

<acceptance_criteria>

- Active node expands on mobile; inactive nodes remain 360px wide
- Dagre re-layout runs on active branch change below 768px
- No node overlap at 375px width in manual check

</acceptance_criteria>

<verify>

<automated>cd frontend && pnpm exec tsc --noEmit && rg "100vw|768|activeBranchId" frontend/src/features/canvas/chat/ | head -5</automated>

</verify>

<done>

- CAN5B-10: mobile responsive active node width

</done>

</task>

</tasks>

<threat_model>

## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| shell layout | Removing transcript eliminates secondary chat surface — single composer entry in active node (Wave 3) |
| URL state | branch param drives active node; invalid ids fall back safely |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-05b-07 | Tampering | URL branch param | mitigate | Validate branch exists in thread list; fallback to first branch (D-06) |
| T-05b-08 | Repudiation | Transcript removal | accept | Intentional product cutover (D-14); chat moves to canvas node |
| T-05b-SC | Tampering | npm installs | accept | No new packages |

</threat_model>

<verification>

- `pnpm test shell.test` passes
- `/` shows two columns without transcript landmark
- Breadcrumb overlay renders above canvas

</verification>

<success_criteria>

- Two-column shell (CAN5B-08)
- Breadcrumb overlay navigation (CAN5B-09)
- Mobile active width (CAN5B-10)

</success_criteria>

<output>

Create `.planning/phases/05b-canvas-chat-node-integration/05b-04-SUMMARY.md` when done

</output>
