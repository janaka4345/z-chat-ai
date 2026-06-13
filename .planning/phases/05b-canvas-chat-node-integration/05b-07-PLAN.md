---
phase: 05b-canvas-chat-node-integration
plan: "05b-07"
type: execute
wave: 6
depends_on:
  - 05b-06
files_modified:
  - frontend/src/features/canvas/canvas-golden-path.test.tsx
  - frontend/src/features/canvas/shell.test.tsx
  - frontend/src/features/canvas/chat/lib/branch-display.test.ts
  - frontend/src/features/canvas/chat/lib/chat-graph-layout.test.ts
  - .planning/phases/05b-canvas-chat-node-integration/05b-MANUAL-QA.md
autonomous: false
requirements:
  - CAN5B-12
must_haves:
  truths:
    - "Vitest golden-path covers thread → send → fork → send on child → merge back on canvas-primary /"
    - "Segment, graph handle, and shell landmark tests pass"
    - "Manual QA checklist documents fitView, handle drift, mobile width, multi-fork picker"
  artifacts:
    - path: frontend/src/features/canvas/canvas-golden-path.test.tsx
      provides: "CAN5B-12 integration test"
    - path: .planning/phases/05b-canvas-chat-node-integration/05b-MANUAL-QA.md
      provides: "Manual verification checklist for non-automated UX"
  key_links:
    - from: frontend/src/features/canvas/canvas-golden-path.test.tsx
      to: frontend/src/routes/index.tsx
      via: "mount CanvasHome with QueryClient + fixture branches"
      pattern: "CanvasHome|AppShell"
---

<objective>

Deliver **Wave 5 verification**: Vitest golden-path integration test for canvas-primary `/`, confirm migrated unit tests, and produce manual QA checklist for fitView/handle drift/mobile (**CAN5B-12**).

**Purpose:** Phase gate proving end-to-end learner flow works without transcript column; document manual checks automation cannot cover.

**Output:** `canvas-golden-path.test.tsx`, updated shell tests, `05b-MANUAL-QA.md`, human sign-off checkpoint.

</objective>

<execution_context>

@D:/z-chat-ai/.cursor/get-shit-done/workflows/execute-plan.md
@D:/z-chat-ai/.cursor/get-shit-done/templates/summary.md

</execution_context>

<context>

@.planning/phases/05b-canvas-chat-node-integration/05b-RESEARCH.md
@.planning/phases/05b-canvas-chat-node-integration/PRD.md
@frontend/src/features/canvas/branch-canvas.test.tsx
@frontend/src/features/canvas/fork-affordance.test.tsx
@frontend/src/features/canvas/test-fixtures.ts
@frontend/src/routes/index.tsx

</context>

<tasks>

<task type="auto" tdd="true">

<name>Task 1: Create canvas-golden-path Vitest integration test</name>

<files>
frontend/src/features/canvas/canvas-golden-path.test.tsx
</files>

<read_first>

- `frontend/src/features/canvas/branch-canvas.test.tsx` — QueryClient + ResizeObserver mock harness
- `frontend/src/features/canvas/test-fixtures.ts` — synthetic branch trees
- `.planning/phases/05b-canvas-chat-node-integration/05b-RESEARCH.md` — CAN5B-12 scope (Vitest + MSW/fixtures)
- `frontend/src/lib/api-client.ts` — mock fetch patterns from existing tests

</read_first>

<behavior>

- Test 1: Mount canvas-primary shell with fixture thread + branches including fork_source_message_id
- Test 2: Activate branch updates URL search param (?branch=)
- Test 3: Child node renders inherited prefix divider "Continued from fork"
- Test 4: Mock POST send on active node triggers SSE stream chunks and assistant message append
- Test 5: Simulated fork mutation adds child branch; child activated via setActiveBranchId
- Test 6: Second mock POST send on activated child branch streams response in child node only
- Test 7: merge_block message renders in parent segment list after mock merge completion
- Test 8: Send/composer present only on active node (query by aria-label Send message)

</behavior>

<action>

1. Create **`canvas-golden-path.test.tsx`** mounting **`CanvasHome`** or **`AppShell`** with **`QueryClientProvider`**, **`ResizeObserver`** mock, and **`MemoryRouter`** / TanStack Router test wrapper matching project patterns.
2. Mock **`listThreadBranches`**, **`listBranchMessages`**, fork POST, merge POST, SSE stream via **`vi.spyOn(global, 'fetch')`** or existing api-client mock helpers — no Playwright required (RESEARCH A4).
3. Use fixtures with realistic **`fork_source_message_id`** lineage for edge + segment assertions.
4. Assert golden path per **CAN5B-12** / REQUIREMENTS.md: **thread loaded → send on active node (mock POST + SSE) → fork → send on child branch → merge back** (merge_block visible in parent).
5. Keep test runtime under 60s for CI.

</action>

<acceptance_criteria>

- canvas-golden-path.test.tsx passes in isolation
- Test covers thread → send → fork → send on child → merge back narrative
- Mock POST + SSE verified on both parent active node and post-fork child node
- No dependency on live backend for CI

</acceptance_criteria>

<verify>

<automated>cd frontend && pnpm test canvas-golden-path.test</automated>

</verify>

<done>

- CAN5B-12 automated golden-path test green

</done>

</task>

<task type="auto">

<name>Task 2: Run full Vitest suite + backend lineage test regression</name>

<files>
frontend/src/features/canvas/shell.test.tsx, frontend/src/features/canvas/chat/lib/branch-display.test.ts, frontend/src/features/canvas/chat/lib/chat-graph-layout.test.ts
</files>

<read_first>

- `.planning/phases/05b-canvas-chat-node-integration/05b-RESEARCH.md` — Phase Requirements → Test Map
- All prior plan SUMMARYs if available

</read_first>

<action>

1. Confirm **`shell.test.tsx`** asserts two-column landmarks only (no transcript).
2. Run full frontend suite: **`cd frontend && pnpm test`**.
3. Run backend lineage regression: **`cd backend && uv run pytest tests/test_api_read_routes.py -x`**.
4. Fix any failing tests from Waves 0–4 — do not skip or delete tests without fixing root cause.
5. Document any remaining gaps in SUMMARY if manual-only.

</action>

<acceptance_criteria>

- pnpm test exits 0
- Backend read routes pytest exits 0
- All CAN5B unit tests (branch-display, chat-graph-layout, shell) pass

</acceptance_criteria>

<verify>

<automated>cd frontend && pnpm test && cd backend && uv run pytest tests/test_api_read_routes.py -q</automated>

</verify>

<done>

- Full automated verification gate green

</done>

</task>

<task type="checkpoint:human-verify" gate="blocking">

<name>Task 3: Manual QA checklist + human sign-off</name>

<files>
.planning/phases/05b-canvas-chat-node-integration/05b-MANUAL-QA.md
</files>

<read_first>

- `.planning/phases/05b-canvas-chat-node-integration/PRD.md` — Wave 5 manual QA items
- `.planning/phases/05b-canvas-chat-node-integration/05b-UI-SPEC.md` — interaction states
- `.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md` — D-05, D-07, D-10, D-19

</read_first>

<action>

1. Create **`05b-MANUAL-QA.md`** checklist with numbered steps and expected outcomes:
   - First thread load overview fitView (padding 0.2)
   - Single-node fitView on node click / breadcrumb / minimap (padding 0.25)
   - Multi-fork port picker (sibling branches from same message)
   - Long branch scroll + fork port edge alignment (handle drift)
   - Mobile 375px active node width expansion without overlap
   - Stream lock disables fork during SSE
   - Merge-back from child header + merge_block in parent list
2. Start **`pnpm dev`** + backend; walk checklist on `/`.
3. Record pass/fail per item in MANUAL-QA.md with date.

</action>

<acceptance_criteria>

- MANUAL-QA.md exists with all PRD Wave 5 manual items
- Human confirms checklist pass or files issues

</acceptance_criteria>

<what-built>Full canvas-primary `/` with chat nodes, SSE, fork, merge, two-column shell</what-built>

<how-to-verify>
1. From `frontend/`, run `pnpm dev`; ensure backend on `:8000`.
2. Open `http://localhost:3000/` — verify two-column shell, no transcript.
3. Walk each item in `05b-MANUAL-QA.md` — confirm fitView, fork picker, mobile width, handle drift.
4. Run `cd frontend && pnpm test` — all green.
</how-to-verify>

<resume-signal>Type "approved" or list failing checklist items</resume-signal>

<done>

- Phase 5b verification complete with human sign-off

</done>

</task>

</tasks>

<threat_model>

## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| test fixtures | Mock data must not mask real authz bugs — backend pytest covers API |
| manual QA | Human verifies visual edge cases automation misses |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-05b-14 | Repudiation | Golden-path test gaps | mitigate | Manual QA checklist for fitView/handle drift/mobile |
| T-05b-15 | Tampering | Mocked API in tests | accept | Component-level test; backend golden-path exists separately |
| T-05b-SC | Tampering | npm installs | accept | No new packages |

</threat_model>

<verification>

- `pnpm test` full suite passes
- `uv run pytest tests/test_api_read_routes.py` passes
- Manual QA checklist signed off

</verification>

<success_criteria>

- CAN5B-12 golden-path test passes
- Phase 5b success criteria S1–S11 verified

</success_criteria>

<output>

Create `.planning/phases/05b-canvas-chat-node-integration/05b-07-SUMMARY.md` when done

</output>
