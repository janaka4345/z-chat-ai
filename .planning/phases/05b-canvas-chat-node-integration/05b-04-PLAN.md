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
  - frontend/src/features/canvas/chat/chat-branch-canvas.tsx
  - frontend/src/features/canvas/chat/chat-branch-node.tsx
  - frontend/src/features/canvas/chat/lib/chat-graph-layout.ts
  - frontend/src/features/canvas/branch-breadcrumbs.tsx
  - frontend/src/features/canvas/history-rail.tsx
autonomous: true
requirements:
  - CAN5B-09
  - CAN5B-10
must_haves:
  truths:
    - "Two-column shell grid CSS prepared in AppShell — transcript column and BranchCanvas still active until 05b-05 cutover (D-14)"
    - "Breadcrumb strip overlays ChatBranchCanvas panel top; clicks sync URL and fitView"
    - "HistoryRail branch selection triggers fitView on target node (D-07, CAN5B-09)"
    - "Mobile active node width is min(360px, calc(100vw - 32px)) with dagre re-layout"
  artifacts:
    - path: frontend/src/features/canvas/app-shell.tsx
      provides: "Two-column grid CSS tokens/classes prepared — three-column layout retained"
    - path: frontend/src/features/canvas/chat/chat-branch-canvas.tsx
      provides: "CanvasBreadcrumbOverlay + mobile width layout pass"
  key_links:
    - from: frontend/src/features/canvas/chat/chat-branch-canvas.tsx
      to: frontend/src/features/canvas/hooks/use-active-branch.ts
      via: "setActiveBranchId on breadcrumb/minimap/node click"
      pattern: "setActiveBranchId"
    - from: frontend/src/features/canvas/chat/chat-branch-canvas.tsx
      to: frontend/src/features/canvas/hooks/use-active-branch.ts
      via: "setActiveBranchId on breadcrumb/minimap/node click"
      pattern: "setActiveBranchId"
---

<objective>

Prepare shell layout, breadcrumb overlay, and mobile active-node width for **Waves 1–3** integration — **without** user-facing cutover yet (**CAN5B-09**, **CAN5B-10**, **D-14**, **D-19**).

**Purpose:** Per **D-14**, user-facing cutover (transcript removal + **`ChatBranchCanvas`** swap + live SSE/fork) is atomic across Waves 1–3. This plan lands prep work only; **`05b-04` and `05b-05` MUST merge in the same PR** before `/` ships without transcript column.

**Output:** Two-column grid CSS prepared (three-column still active), breadcrumb overlay on **`ChatBranchCanvas`**, mobile dagre re-layout, HistoryRail fitView.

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

<name>Task 1: Prepare two-column shell grid CSS — keep transcript + BranchCanvas active</name>

<files>
frontend/src/features/canvas/app-shell.tsx
</files>

<read_first>

- `frontend/src/features/canvas/app-shell.tsx` — three-column grid, TranscriptSlot, mobile sheet
- `.planning/phases/05b-canvas-chat-node-integration/05b-UI-SPEC.md` — Layout & Responsive, landmarks
- `.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md` — **D-14**, **D-15**

</read_first>

<action>

1. Extract/prepare two-column grid CSS for future cutover: **`lg:grid-cols-[minmax(188px,220px)_minmax(0,1fr)]`**, tablet variant without transcript third column per UI-SPEC — e.g. named constant, CSS variable, or `SHELL_LAYOUT` flag defaulting to **`three-column`**.
2. **Do NOT** remove **`transcript`** prop/slot, **`TranscriptSlot`**, **`transcriptOpen`** state, mobile transcript **`Sheet`**, or toolbar toggle — transcript column stays functional on `/` until **05b-05 Task 4** (**D-14**).
3. **Do NOT** swap **`BranchCanvas`** → **`ChatBranchCanvas`** in **`CanvasSlot`** — production canvas remains Phase 5 shell until live SSE/fork wired.
4. **Do NOT** update **`shell.test.tsx`** transcript landmark assertions yet — cutover tests land in **05b-05 Task 4**.
5. Keep History drawer on mobile unchanged.

</action>

<acceptance_criteria>

- Two-column grid classes/tokens exist and are documented or gated
- Three-column shell with transcript still renders on `/`
- No user-facing transcript removal in this plan

</acceptance_criteria>

<verify>

<automated>cd frontend && pnpm exec tsc --noEmit && rg "minmax\(188px,220px\)|SHELL_LAYOUT|three-column" frontend/src/features/canvas/app-shell.tsx</automated>

</verify>

<done>

- Shell grid CSS prepared for D-14 cutover without breaking current three-column UX

</done>

</task>

<task type="auto">

<name>Task 2: Breadcrumb canvas overlay + HistoryRail fitView + unified navigation</name>

<files>
frontend/src/features/canvas/chat/chat-branch-canvas.tsx, frontend/src/features/canvas/branch-breadcrumbs.tsx, frontend/src/features/canvas/history-rail.tsx
</files>

<read_first>

- `frontend/src/features/canvas/branch-breadcrumbs.tsx` — segment click handlers
- `.planning/phases/05b-canvas-chat-node-integration/05b-UI-SPEC.md` — CanvasBreadcrumbOverlay z-index, copy
- `.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md` — **D-07**, **D-06**

</read_first>

<action>

1. Add **`CanvasBreadcrumbOverlay`** wrapper inside canvas panel: absolute top strip **`z-20`**, **`#FFFFFF`** background, border-bottom **`#E2E5EA`**, padding **16px** per UI-SPEC.
2. Render existing **`BranchBreadcrumbs`** with **`threadId`**, **`activeBranchId`**, **`onBranchSelect`** → **`setActiveBranchId`** + **`fitView({ nodes: [target], padding: 0.25 })`** (**D-07**, **CAN5B-09**).
3. **`HistoryRail`**: on branch row select, call **`setActiveBranchId`** then **`fitView({ nodes: [targetNodeId], padding: 0.25, duration: FIT_VIEW_DURATION_MS })`** (**D-07**, **CAN5B-09**) — wire via callback prop from canvas host or shared navigation helper.
4. Ensure minimap click, node click, fork-port jump (stub OK until 05b-05), breadcrumb, and History row all use same **`setActiveBranchId`** + fitView path — invalid **`?branch=`** falls back to root/first branch (**D-06**).
5. Do **not** dual-case parent+child fitView framing (**D-08**).

</action>

<acceptance_criteria>

- Breadcrumbs visible above React Flow field
- Breadcrumb segment click updates URL search param and centers node
- HistoryRail branch selection triggers fitView on target node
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
| shell layout | Transcript retained until 05b-05 Task 4; prep-only changes in this plan |
| URL state | branch param drives active node; invalid ids fall back safely |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-05b-07 | Tampering | URL branch param | mitigate | Validate branch exists in thread list; fallback to first branch (D-06) |
| T-05b-08 | Repudiation | Transcript removal | accept | Intentional product cutover (D-14); chat moves to canvas node |
| T-05b-SC | Tampering | npm installs | accept | No new packages |

</threat_model>

<verification>

- Two-column grid CSS present in AppShell; three-column still functional
- Breadcrumb overlay renders on ChatBranchCanvas (dev route or gated)
- HistoryRail branch select triggers fitView

</verification>

<success_criteria>

- Shell layout prep complete without D-14 cutover
- Breadcrumb overlay + HistoryRail fitView navigation (CAN5B-09)
- Mobile active width (CAN5B-10)

</success_criteria>

<merge_gate>

**D-14:** Plans **05b-04** and **05b-05** MUST land in the **same PR** for user-facing cutover. Do not merge 05b-04 alone if it would ship partial shell state without live SSE/fork.

</merge_gate>

<output>

Create `.planning/phases/05b-canvas-chat-node-integration/05b-04-SUMMARY.md` when done

</output>
