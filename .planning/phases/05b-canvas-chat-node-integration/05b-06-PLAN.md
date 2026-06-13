---
phase: 05b-canvas-chat-node-integration
plan: "05b-06"
type: execute
wave: 5
depends_on:
  - 05b-05
files_modified:
  - frontend/src/features/canvas/chat/chat-branch-node.tsx
  - frontend/src/features/canvas/chat/chat-branch-canvas.tsx
  - frontend/src/features/canvas/transcript-panel.tsx
  - frontend/src/features/canvas/branch-canvas.tsx
  - frontend/src/features/canvas/branch-node.tsx
  - frontend/src/routes/ui-new.tsx
  - frontend/src/features/new-ui
autonomous: true
requirements:
  - CAN5B-07
  - CAN5B-11
must_haves:
  truths:
    - "Active child node header shows MergeBackControl with MRG-04 poll/DLQ parity"
    - "merge_block messages render in chat node segment list"
    - "Depth-collapse chevron works on chat node headers at threshold 3"
    - "/ui-new route and features/new-ui/ deleted; routeTree regenerated via build"
  artifacts:
    - path: frontend/src/features/canvas/chat/chat-branch-node.tsx
      provides: "Child header merge stack + depth-collapse chevron"
  key_links:
    - from: frontend/src/features/canvas/chat/chat-branch-node.tsx
      to: frontend/src/features/canvas/merge-back-control.tsx
      via: "MergeBackControl when parent_branch_id present"
      pattern: "MergeBackControl"
---

<objective>

Add **merge-back** to child node header with full MRG-04 parity, enable **depth-collapse** on chat nodes, and **delete** deprecated `/ui-new` sandbox + compact canvas modules (**CAN5B-07**, **CAN5B-11**, **D-15**).

**Purpose:** Complete merge UX migration from transcript to canvas; remove parallel prototype paths.

**Output:** Merge in child header, depth-collapse on chat nodes, cleanup deletes.

</objective>

<execution_context>

@D:/z-chat-ai/.cursor/get-shit-done/workflows/execute-plan.md
@D:/z-chat-ai/.cursor/get-shit-done/templates/summary.md

</execution_context>

<context>

@.planning/phases/05b-canvas-chat-node-integration/05b-UI-SPEC.md
@.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md
@frontend/src/features/canvas/transcript-panel.tsx
@frontend/src/features/canvas/merge-back-control.tsx
@frontend/src/features/canvas/lib/depth-collapse.ts
@frontend/src/features/canvas/branch-node.tsx
@frontend/src/routes/ui-new.tsx

</context>

<tasks>

<task type="auto">

<name>Task 1: Merge-back control stack in child node header</name>

<files>
frontend/src/features/canvas/chat/chat-branch-node.tsx
</files>

<read_first>

- `frontend/src/features/canvas/transcript-panel.tsx` — useMergePoll, MergeBackControl, DLQ banner patterns (lines ~50–100)
- `frontend/src/features/canvas/merge-back-control.tsx`
- `.planning/phases/05b-canvas-chat-node-integration/05b-UI-SPEC.md` — merge copy table
- `.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md` — **D-03** merge invalidation

</read_first>

<action>

1. When **`branch.parent_branch_id !== null`** and node is **active child**: render header row with **`MergeBackControl`**, **`useMergePoll`**, **`MergeDlqBanner`**, **`MergeFailureInline`** — lift from **`TranscriptPanel`** without copying business logic (**CAN5B-07**).
2. Merge poll interval inherit **`MERGE_POLL_INTERVAL_MS` (2000ms)** (Claude discretion).
3. On merge completion: invalidate **`queryKeys.messages`** for parent + child and **`queryKeys.branches`** (**D-03**); toast **"Merge complete"** per UI-SPEC.
4. Render **`merge_block`** messages in segment list with **"Merged from branch"** label + mono metadata.
5. Hidden on root branch; amber **`#CA8A04`** for merge cues only — never fork teal.

</action>

<acceptance_criteria>

- Child active node shows Merge back button
- merge_block rows appear in message list after merge completes
- DLQ/retry UX matches Phase 5 MRG-04 behavior

</acceptance_criteria>

<verify>

<automated>cd frontend && pnpm exec tsc --noEmit && rg "MergeBackControl|merge_block" frontend/src/features/canvas/chat/chat-branch-node.tsx</automated>

</verify>

<done>

- CAN5B-07: merge-back in child node header

</done>

</task>

<task type="auto">

<name>Task 2: Depth-collapse chevron on chat node headers</name>

<files>
frontend/src/features/canvas/chat/chat-branch-canvas.tsx, frontend/src/features/canvas/chat/chat-branch-node.tsx
</files>

<read_first>

- `frontend/src/features/canvas/branch-node.tsx` — collapse chevron button (lines ~40–48)
- `frontend/src/features/canvas/lib/depth-collapse.ts`
- `.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md` — Claude discretion chevron placement

</read_first>

<action>

1. Reuse **`expandedBranchIds`** state pattern from **`branch-canvas.tsx`** in **`ChatBranchCanvas`**.
2. Add chevron on parent chat node header when branch has hidden descendants at **`CANVAS_COLLAPSE_DEPTH`** threshold (**CAN5B-02** depth-collapse requirement).
3. Toggle expand/collapse → filter branches via **`filterBranchesForCollapse`** → re-layout graph.
4. Chevron placement: reuse Phase 5 pattern on header right (Claude discretion).

</action>

<acceptance_criteria>

- Branches beyond depth 3 collapse by default
- Chevron toggles reveal hidden descendants
- Graph re-layouts after expand/collapse

</acceptance_criteria>

<verify>

<automated>cd frontend && pnpm test depth-collapse.test</automated>

</verify>

<done>

- Depth-collapse applies to 360×480 chat nodes

</done>

</task>

<task type="auto">

<name>Task 3: Delete deprecated modules and /ui-new route</name>

<files>
frontend/src/features/canvas/branch-canvas.tsx, frontend/src/features/canvas/branch-node.tsx, frontend/src/features/canvas/transcript-panel.tsx, frontend/src/routes/ui-new.tsx, frontend/src/features/new-ui
</files>

<read_first>

- `.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md` — **D-15**, **D-16**
- `.planning/phases/05b-canvas-chat-node-integration/PRD.md` — R-F9, Q28
- Project conventions: never hand-edit `routeTree.gen.ts`

</read_first>

<action>

1. Delete **`frontend/src/features/new-ui/**`** entirely (**CAN5B-11**).
2. Delete **`frontend/src/routes/ui-new.tsx`**.
3. Delete **`branch-canvas.tsx`**, **`branch-node.tsx`**, **`transcript-panel.tsx`** — ensure no remaining imports (grep codebase first; fix any stragglers).
4. Run **`pnpm dev`** or **`pnpm build`** briefly to regenerate **`routeTree.gen.ts`** — **never hand-edit** generated file.
5. Remove unused **`NODE_W`/`NODE_H`** from constants if no references remain (optional cleanup).
6. Verify **`/`** still renders **`CanvasHome` → AppShell → ChatBranchCanvas**.

</action>

<acceptance_criteria>

- No imports from features/new-ui or deleted canvas modules
- ui-new route absent from generated route tree
- tsc and vitest pass after deletes

</acceptance_criteria>

<verify>

<automated>cd frontend && pnpm exec tsc --noEmit && ! rg -l "features/new-ui|branch-canvas|transcript-panel" frontend/src --glob '!*.gen.ts' 2>/dev/null; cd frontend && pnpm test 2>&1 | tail -3</automated>

</verify>

<done>

- CAN5B-11: prototype sandbox removed
- Deprecated Phase 5 compact canvas + transcript deleted

</done>

</task>

</tasks>

<threat_model>

## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| merge mutation | Owner-scoped merge API; poll status via authenticated GET |
| file deletion | Ensure no production imports break build |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-05b-12 | Tampering | Merge-back action | mitigate | Server-side ownership on merge endpoints unchanged |
| T-05b-13 | Information disclosure | DLQ banner | accept | Shows merge retry state to owner only |
| T-05b-SC | Tampering | npm installs | accept | No new packages |

</threat_model>

<verification>

- Merge-back flow works on child node
- depth-collapse.test passes
- No references to deleted modules; build succeeds

</verification>

<success_criteria>

- CAN5B-07 and CAN5B-11 complete
- Single production canvas path at `/`

</success_criteria>

<output>

Create `.planning/phases/05b-canvas-chat-node-integration/05b-06-SUMMARY.md` when done

</output>
