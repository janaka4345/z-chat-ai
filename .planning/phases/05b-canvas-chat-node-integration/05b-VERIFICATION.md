---
phase: 05b-canvas-chat-node-integration
verified: 2026-06-14T00:35:00Z
status: human_needed
score: 12/12 must-haves verified
overrides_applied: 0
human_verification:
  - test: "Overview fitView (D-05) — open thread with 3+ branches on `/`"
    expected: "All nodes visible with ~0.2 padding overview framing"
    why_human: "fitView animation and viewport padding cannot be asserted in Vitest/jsdom"
  - test: "Single-node fitView (D-07) — click inactive canvas node"
    expected: "URL `?branch=` updates; viewport centers that node with ~0.25 padding"
    why_human: "React Flow fitView timing and visual centering require live browser"
  - test: "Breadcrumb fitView — click non-current breadcrumb segment"
    expected: "URL branch param updates; viewport centers selected node"
    why_human: "Overlay navigation + fitView coupling is visual/runtime"
  - test: "Minimap fitView — click branch dot in minimap"
    expected: "URL sync + centered node same as breadcrumb navigation"
    why_human: "Minimap click-to-jump is visual interaction"
  - test: "Multi-fork port picker (CAN5B-06) — click fork port on message with 2+ siblings"
    expected: "Picker lists sibling branches; selection activates child and centers it"
    why_human: "Picker positioning and sibling list UX need live DOM"
  - test: "Handle drift (D-18) — scroll long message list inside node"
    expected: "Fork edges stay anchored to assistant bubbles during scroll"
    why_human: "Edge/handle alignment is visual; jsdom uses polyfilled DOMMatrix"
  - test: "Mobile active width (Q29) — 375px viewport, activate branch"
    expected: "Active node ≈ 100vw − 32px; siblings do not overlap expanded node"
    why_human: "Responsive dagre re-layout and overlap are visual"
  - test: "Stream lock (CAN5B-05) — send message while SSE streaming"
    expected: "Fork disabled; StreamLockStrip visible until stream completes"
    why_human: "Real SSE timing and hover affordance state need live backend"
  - test: "Merge-back (CAN5B-07) — Merge back on active child branch"
    expected: "Poll progress → success toast; parent shows merge_block in message list"
    why_human: "End-to-end merge poll + toast + parent refetch needs live stack"
  - test: "Two-column shell (CAN5B-08) — desktop `/`"
    expected: "History + Canvas only; no transcript column, drawer, or complementary landmark"
    why_human: "Landmark audit at real breakpoints; Vitest covers absence of transcript role only at default width"
---

# Phase 5b: Canvas Chat Node Integration Verification Report

**Phase Goal:** Canvas Chat Node Integration — promote `/ui-new` chat nodes to production `/` with canvas-primary two-column shell  
**Verified:** 2026-06-14T00:35:00Z  
**Status:** human_needed  
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | GET `/api/v1/threads/{id}/branches` returns `fork_source_message_id` for forked children; root returns `null` (CAN5B-01) | ✓ VERIFIED | `graph_repository.py` OUTER JOIN on `ForkEvent`; `branches.py` maps field; `BranchSummary.fork_source_message_id` in `api-client.ts`; `test_list_branches_includes_fork_source_message_id` defined |
| 2 | Production canvas renders 360×480 chat nodes with dagre L→R layout and depth-collapse (CAN5B-02) | ✓ VERIFIED | `CHAT_NODE_W=360`, `CHAT_NODE_H=480` in `constants.ts`; `layoutVisibleChatBranchGraph`; `filterBranchesForCollapse` + chevron in `chat-branch-node.tsx`; `CANVAS_COLLAPSE_DEPTH=3` |
| 3 | Edges attach via `sourceHandle: fork-{messageId}` on parent assistant fork ports (CAN5B-03) | ✓ VERIFIED | `buildChatFlowElements` uses `forkHandleId(branch.fork_source_message_id)`; unit tests in `chat-graph-layout.test.ts` |
| 4 | Child nodes show inherited prefix + "Continued from fork" divider + local messages (CAN5B-04) | ✓ VERIFIED | `useBranchMessageSegments` + `buildBranchDisplaySegments`; divider `aria-label="Continued from fork"`; golden-path test asserts divider |
| 5 | SSE + composer only on active node; stream lock disables fork/send (CAN5B-05) | ✓ VERIFIED | `useMessageStream` gated by `isActive`; composer wrapped in `isActive ? …`; `StreamLockStrip` + `Composer disabled={streamLocked}`; `ForkButton disabled={isStreaming \|\| pending}` |
| 6 | Fork from assistant → API → re-layout → activate child; port navigates siblings (CAN5B-06) | ✓ VERIFIED | `ForkButton` invalidates branches/messages, `setActiveBranchId`; `onForkSuccess={fitViewToBranch}`; `ForkChildPicker` for multi-sibling ports |
| 7 | Merge-back in active child header with MRG-04 poll/DLQ; merge_block renders (CAN5B-07) | ✓ VERIFIED | `MergeBackControl`, `useMergePoll`, DLQ/retry banners in child header; `MergeBlockMessage` for `kind === 'merge_block'`; golden-path merge test |
| 8 | Two-column shell (History · Canvas); transcript removed (CAN5B-08) | ✓ VERIFIED | `SHELL_LAYOUT = 'two-column'`; `AppShell` renders History + `ChatBranchCanvas` only; `shell.test.tsx` + golden-path assert no transcript landmark |
| 9 | Breadcrumb overlay on canvas; all nav paths sync URL + fitView (CAN5B-09) | ✓ VERIFIED | `CanvasBreadcrumbOverlay` with `data-testid="canvas-breadcrumb-overlay"`; `navigateToBranch` + `registerCanvasFitView`; `useActiveBranch` writes `?thread=&branch=`; HistoryRail uses `navigateToBranch` |
| 10 | Mobile active node width min(360, 100vw − 32px) (CAN5B-10) | ✓ VERIFIED | `computeActiveMobileNodeWidth` in `use-mobile-chat-layout.ts`; dagre `nodeDimensions` pass in `chat-branch-canvas.tsx` |
| 11 | `/ui-new` route and prototype modules deleted (CAN5B-11) | ✓ VERIFIED | `routeTree.gen.ts` registers only `/`; no imports of `new-ui`, `branch-canvas`, or `transcript-panel`; deleted in commit `4bf9c7a` |
| 12 | Golden-path Vitest covers send → fork → child send → merge on `/` (CAN5B-12) | ✓ VERIFIED | `canvas-golden-path.test.tsx` (8 cases); full suite **59/59 passed** |

**Score:** 12/12 truths verified (automated/code evidence)

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `backend/app/schemas/branches.py` | `fork_source_message_id` field | ✓ VERIFIED | Nullable UUID on `BranchResponse` |
| `backend/app/persistence/graph_repository.py` | ForkEvent LEFT JOIN | ✓ VERIFIED | `outerjoin(ForkEvent, ForkEvent.child_branch_id == Branch.id)` |
| `backend/tests/test_api_read_routes.py` | Lineage pytest | ✓ VERIFIED | Test exists; **skipped** without Postgres (env) |
| `frontend/src/lib/api-client.ts` | `BranchSummary.fork_source_message_id` | ✓ VERIFIED | Typed `string \| null` |
| `frontend/src/features/canvas/chat/chat-branch-canvas.tsx` | Live React Flow host | ✓ VERIFIED | 470+ lines; wired to `listThreadBranches`, fitView, breadcrumbs |
| `frontend/src/features/canvas/chat/chat-branch-node.tsx` | Active-node chat UX | ✓ VERIFIED | SSE, composer, fork, merge, collapse chevron |
| `frontend/src/features/canvas/chat/lib/chat-graph-layout.ts` | Message-anchored edges | ✓ VERIFIED | Exports `buildChatFlowElements`, `layoutVisibleChatBranchGraph` |
| `frontend/src/features/canvas/hooks/use-branch-message-segments.ts` | Segment composition hook | ✓ VERIFIED | Ancestor prefetch + segment builder |
| `frontend/src/features/canvas/app-shell.tsx` | Two-column cutover | ✓ VERIFIED | `ChatBranchCanvas` default canvas slot |
| `frontend/src/features/canvas/canvas-golden-path.test.tsx` | CAN5B-12 integration | ✓ VERIFIED | End-to-end mocked golden path |
| `.planning/phases/05b-canvas-chat-node-integration/05b-MANUAL-QA.md` | Manual checklist | ✓ VERIFIED | 10 items; all unchecked pending sign-off |

### Key Link Verification

| From | To | Via | Status | Details |
|------|-----|-----|--------|---------|
| `graph_repository.py` | `ForkEvent` model | OUTER JOIN | ✓ WIRED | Returns `(Branch, source_message_id)` tuples |
| `branches.py` API | `BranchResponse` | `model_copy(update=…)` | ✓ WIRED | Maps join field onto response |
| `chat-graph-layout.ts` | `BranchSummary.fork_source_message_id` | `forkHandleId()` | ✓ WIRED | Edges skip when null |
| `chat-branch-canvas.tsx` | `use-active-branch.ts` | `onActiveBranchChange` / fitView | ✓ WIRED | URL + viewport sync |
| `chat-branch-node.tsx` | `use-message-stream.ts` | `useMessageStream` when active | ✓ WIRED | Undefined branchId when inactive |
| `fork-button.tsx` | `queryKeys.branches` | `invalidateQueries` on success | ✓ WIRED | Re-layout via query refetch |
| `chat-branch-node.tsx` | `merge-back-control.tsx` | Child header when `parent_branch_id` | ✓ WIRED | MRG-04 poll/DLQ stack |
| `canvas-golden-path.test.tsx` | `AppShell` | Full shell mount | ✓ WIRED | Exercises History + Canvas path |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|-------------------|--------|
| `ChatBranchCanvas` | `allBranches` | `listThreadBranches(threadId)` via TanStack Query | Yes (API) | ✓ FLOWING |
| `ChatBranchNodeWithSegments` | `segments` | `useBranchMessageSegments` → `listBranchMessages` per ancestor | Yes (API) | ✓ FLOWING |
| `ChatBranchNode` (active) | stream tokens | `useMessageStream` → SSE `streamBranchMessage` | Yes (API) | ✓ FLOWING |
| `ForkButton` | child branch | `forkBranch` POST → invalidate → re-query | Yes (API) | ✓ FLOWING |
| `MergeBackControl` | poll status | `useMergePoll` → `getMergeEvent` | Yes (API) | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Frontend full Vitest suite | `cd frontend && pnpm test --run` | 17 files, **59/59 passed** | ✓ PASS |
| CAN5B-01 backend pytest | `uv run pytest tests/test_api_read_routes.py::test_list_branches_includes_fork_source_message_id -v` | **SKIPPED** — Database unavailable | ? SKIP |
| `/ui-new` route absent | `routeTree.gen.ts` inspection | Only `/` registered | ✓ PASS |
| Prototype imports absent | `grep new-ui\|branch-canvas\|transcript-panel frontend/src` | No production imports | ✓ PASS |

### Probe Execution

Step 7c: **SKIPPED** — no phase-declared probes or conventional `scripts/*/tests/probe-*.sh` for this phase.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| CAN5B-01 | 05b-01 | Branch list returns `fork_source_message_id` | ✓ SATISFIED | Schema + join + frontend type + pytest (code); runtime test skipped without DB |
| CAN5B-02 | 05b-02 | 360×480 chat nodes, dagre, depth-collapse | ✓ SATISFIED | Constants, layout, collapse chevron |
| CAN5B-03 | 05b-02 | Message-anchored `sourceHandle` edges | ✓ SATISFIED | `buildChatFlowElements` + tests |
| CAN5B-04 | 05b-03 | Inherited prefix + divider + local messages | ✓ SATISFIED | Hook + segment builder + golden-path |
| CAN5B-05 | 05b-05 | Active-node SSE/composer + stream lock | ✓ SATISFIED | Gated hooks + StreamLockStrip |
| CAN5B-06 | 05b-05 | Fork create + re-layout + port navigation | ✓ SATISFIED | ForkButton + picker + fitView |
| CAN5B-07 | 05b-06 | Merge-back in child header + merge_block | ✓ SATISFIED | Header merge stack + MergeBlockMessage |
| CAN5B-08 | 05b-05 | Two-column shell, transcript removed | ✓ SATISFIED | AppShell two-column + tests |
| CAN5B-09 | 05b-04 | Breadcrumb overlay + URL/fitView sync | ✓ SATISFIED | Overlay + navigation helpers |
| CAN5B-10 | 05b-04 | Mobile active node width | ✓ SATISFIED | `computeActiveMobileNodeWidth` |
| CAN5B-11 | 05b-06 | Delete `/ui-new` and prototype paths | ✓ SATISFIED | Route tree + commit `4bf9c7a` deletions |
| CAN5B-12 | 05b-07 | Golden-path test on canvas-primary `/` | ✓ SATISFIED | `canvas-golden-path.test.tsx` green |

**Note:** `REQUIREMENTS.md` still marks CAN5B-01 checkbox `[ ]` and trace table "Pending" — documentation drift only; implementation is present.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| — | — | No TBD/FIXME/XXX/placeholder markers in phase chat modules | — | None |

Scanned: `frontend/src/features/canvas/chat/**`, `app-shell.tsx`, `canvas-golden-path.test.tsx`, backend branch list path.

### Human Verification Required

Manual QA companion `05b-MANUAL-QA.md` (plan 05b-07 Task 3) lists **10 checks** — all unchecked. These cover fitView padding, handle drift, mobile overlap, live SSE stream lock, and end-to-end merge-back — behaviors Vitest cannot fully assert.

**Automated gate (must be green before manual walk):**
```bash
cd frontend && pnpm test
cd backend && uv run pytest tests/test_api_read_routes.py -q
```

**Sign-off:** Record pass/fail per row in `05b-MANUAL-QA.md`; type `approved` in chat when all pass.

### Gaps Summary

No automated gaps blocking phase goal achievement. All 12 CAN5B requirements have substantive, wired implementation in the codebase. Phase completion is blocked on **human sign-off** of the Wave 5 manual QA checklist (ROADMAP notes 05b-07 as `automated complete; human sign-off pending`).

**Advisory (non-blocking):** Backend integration test `test_list_branches_includes_fork_source_message_id` skips when Postgres is unavailable — run with Docker Postgres before production sign-off to confirm runtime API behavior matches static code evidence.

---

_Verified: 2026-06-14T00:35:00Z_  
_Verifier: Claude (gsd-verifier)_
