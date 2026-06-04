---
phase: 05-canvas-ui-shell-topology-navigation
verified: 2026-06-04T20:45:00Z
status: human_needed
score: 16/16
overrides_applied: 0
human_verification:
  - test: "Resize viewport to <768px (or DevTools mobile). Open History drawer and Transcript sheet; confirm overlay behavior, Esc closes each overlay and returns focus to the launcher/toggle."
    expected: "History is a drawer overlay; Transcript is a bottom sheet; canvas remains usable when transcript is dismissed; Esc restores focus per D-20."
    why_human: "Shell tests mock desktop ≥1024px only; drawer/sheet trap and peek behavior are not asserted in Vitest."
  - test: "At ≥1024px with a loaded thread, Tab through the shell: History first interactive → active canvas node → transcript scroll region → composer → fork/merge controls."
    expected: "Focus order matches 05-UI-SPEC §Accessibility (History → canvas active node → transcript → composer)."
    why_human: "Only active branch nodes expose tabIndex=0; full tab order chain is not unit-tested and cannot be inferred from grep alone."
  - test: "At 768–1023px with viewport height ≥600px vs <600px, confirm compressed three-column vs mobile drawer/sheet fallback (D-18)."
    expected: "Tablet band uses three-column when tall enough; short tablet height falls back to mobile chrome."
    why_human: "useShellLayoutMode logic exists but no automated breakpoint matrix test."
---

# Phase 5: Canvas UI — Shell, Topology, Navigation Verification Report

**Phase Goal:** Land the user-facing product — three-column responsive shell, infinite canvas with virtualization + depth-collapse, minimap + breadcrumbs, send-only composer, streaming UX, and merge-state UI — consuming Phase 3/4 API.

**Verified:** 2026-06-04T20:45:00Z  
**Status:** human_needed  
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | At ≥1024px three-column shell (History · Canvas · Transcript) | ✓ VERIFIED | `app-shell.tsx` desktop grid `lg:grid-cols-[minmax(188px,220px)_minmax(0,1fr)_minmax(280px,360px)]`; `shell.test.tsx` asserts `nav`/`main`/`complementary` at mocked ≥1024px |
| 2 | At <768px History drawer + Transcript bottom sheet | ✓ VERIFIED | `useShellLayoutMode()` returns `mobile` below 1024 without tablet band; `Drawer` + `Sheet` with Esc focus return in `app-shell.tsx` (lines 67–87, 123–171) |
| 3 | Active branch teal focus ring; canvas + minimap navigation | ✓ VERIFIED | `branch-node.tsx` `ring-[#0D9488]` when active; `branch-canvas.tsx` `onNodeClick` + `CanvasMinimap` `onNodeClick` → `onActiveBranchChange` |
| 4 | 100+ nodes: depth collapse + viewport culling; render-count test | ✓ VERIFIED | `onlyRenderVisibleElements` on `ReactFlow`; `filterBranchesForCollapse` + `CANVAS_COLLAPSE_DEPTH=3`; `branch-canvas.test.tsx` 120 nodes → `<30` `branch-node` mounts |
| 5 | Minimap click-to-jump sets active branch | ✓ VERIFIED | `canvas-minimap.tsx` `onNodeClick` → `onBranchSelect`; wired in `branch-canvas.tsx` `handleMinimapSelect` |
| 6 | Breadcrumbs above transcript, root→active | ✓ VERIFIED | `transcript-panel.tsx` `TranscriptHeader` mounts `BranchBreadcrumbs` above message list |
| 7 | Re-locate branch in ≤2 interactions | ✓ VERIFIED | `navigation.test.ts` minimap/breadcrumb single-click via shared `setActiveBranchId`; URL sync in `use-active-branch.ts` + `index.tsx` `validateSearch` |
| 8 | Send-only composer; Enter/Shift+Enter | ✓ VERIFIED | `composer.tsx` no attach/emoji/avatar; `composer.test.tsx` 4/4 pass |
| 9 | Landmarks + `aria-live="polite"` streaming | ✓ VERIFIED | `nav`/`main`/`aside role=complementary`; transcript scroll `aria-live="polite"`; `stream-lock-strip` + `merge-progress` polite regions |
| 10 | MRG-04 merge progress/success/failure/DLQ | ✓ VERIFIED | `use-merge-poll.ts` 2000ms poll; `MergeProgress`, toast on success, `MergeFailureInline` countdown, `MergeDlqBanner` verbatim copy; `use-merge-poll.test.ts` + `merge-block.test.tsx` pass |
| 11 | GET threads/messages/merge-events read surface | ✓ VERIFIED | `backend/app/api/threads.py` `GET /threads`; `branches.py` `GET .../messages`; `merge_events.py` `GET /merge-events/{id}` with owner check |
| 12 | `activeBranchId` + `threadId` in URL search params | ✓ VERIFIED | `routes/index.tsx` zod `thread`/`branch`; `use-active-branch.ts` read/write search |
| 13 | dagre L→R layout; nodes not draggable | ✓ VERIFIED | `lib/graph-layout.ts` `@dagrejs/dagre`; `branch-canvas.tsx` `nodesDraggable={false}` |
| 14 | Transcript SSE streaming + message query | ✓ VERIFIED | `use-message-stream.ts` `streamBranchMessage` + `listBranchMessages`; wired in `app-shell.tsx` `TranscriptSlot` |
| 15 | Fork disabled while streaming; 409 STREAM_LOCK toast | ✓ VERIFIED | `fork-button.tsx` disabled + tooltip; 409 handler with message+hint; `fork-affordance.test.tsx` pass |
| 16 | Merge POST with client `idempotency_key` UUID | ✓ VERIFIED | `use-merge-back.ts` `crypto.randomUUID()` on `startMerge` |

**Score:** 16/16 truths verified (automated/code + unit tests)

### Deferred Items

None — no failed truths deferred to later phases.

### Required Artifacts

| Artifact | Expected | Status | Details |
| -------- | ----------- | ------ | ------- |
| `frontend/src/features/canvas/app-shell.tsx` | Responsive three-region shell | ✓ VERIFIED | 260 lines; wires History/Canvas/Transcript; mobile drawer/sheet |
| `frontend/src/features/canvas/branch-canvas.tsx` | React Flow + culling + fitView | ✓ VERIFIED | `onlyRenderVisibleElements`, `FIT_VIEW_DURATION_MS` 180ms |
| `frontend/src/features/canvas/lib/depth-collapse.ts` | Depth filter | ✓ VERIFIED | Used by `use-branch-graph.ts` |
| `frontend/src/features/canvas/lib/graph-layout.ts` | dagre layout | ✓ VERIFIED | `layoutVisibleBranchGraph` |
| `frontend/src/features/canvas/transcript-panel.tsx` | Messages + merge UX | ✓ VERIFIED | Breadcrumbs, merge poll, aria-live region |
| `frontend/src/features/canvas/composer.tsx` | Send-only | ✓ VERIFIED | Tests confirm keyboard + no extra controls |
| `frontend/src/features/canvas/hooks/use-merge-poll.ts` | 2s poll | ✓ VERIFIED | `MERGE_POLL_INTERVAL_MS = 2000` |
| `backend/app/api/threads.py` | GET threads | ✓ VERIFIED | `list_threads_keyset` |
| `backend/tests/test_api_read_routes.py` | Read route contracts | ⚠️ SKIPPED | `pytest` reported 7 skipped (DB/env); routes exist in code |

### Key Link Verification

| From | To | Via | Status | Details |
| ---- | --- | --- | ------ | ------- |
| `history-rail.tsx` | `GET /api/v1/threads` | `useQuery` + `listThreads` | ✓ WIRED | `queryKeys.threads` |
| `use-branch-graph.ts` | `GET .../threads/{id}/branches` | `listThreadBranches` | ✓ WIRED | Feeds layout pipeline |
| `use-message-stream.ts` | `POST .../messages` SSE | `streamBranchMessage` | ✓ WIRED | Async generator in send |
| `fork-button.tsx` | `POST .../fork` | `forkBranch` mutation | ✓ WIRED | Invalidates branches + `setActiveBranchId` |
| `use-merge-poll.ts` | `GET /merge-events/{id}` | `getMergeEvent` + `refetchInterval` | ✓ WIRED | Stops on `succeeded`/`dlq` |
| `index.tsx` | `use-active-branch.ts` | `validateSearch` | ✓ WIRED | Route renders `AppShell` |
| `vite.config.ts` | backend | `/api/v1` proxy | ✓ WIRED | Dev same-origin for SSE |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
| -------- | ------------- | ------ | ------------------ | ------ |
| `HistoryRail` | `threadsQuery.data` | `listThreads()` API | Yes (when backend up) | ✓ FLOWING |
| `BranchCanvas` | `nodes`/`edges` | `useBranchGraph` → branches API or override | Yes | ✓ FLOWING |
| `TranscriptPanel` | `messages` | `useMessageStream` → `listBranchMessages` + SSE | Yes | ✓ FLOWING |
| `useMergePoll` | `pollData` | `getMergeEvent(mergeEventId)` | Yes | ✓ FLOWING |

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
| -------- | ------- | ------ | ------ |
| Canvas feature tests | `pnpm vitest run src/features/canvas` | 25/25 passed | ✓ PASS |
| Read API tests | `uv run pytest tests/test_api_read_routes.py -q` | 7 skipped (no DB run) | ? SKIP |

**Step 7b note:** Backend read-route tests require live Postgres; code paths verified statically. Frontend canvas suite is the primary behavioral gate for Phase 5.

### Probe Execution

Step 7c: SKIPPED — no phase-declared `probe-*.sh` scripts.

### Requirements Coverage

| Requirement | Source Plan | Description | Status | Evidence |
| ----------- | ---------- | ----------- | ------ | -------- |
| CAN-01 | 05-02 | Three-column ≥1024px | ✓ SATISFIED | Grid + shell test |
| CAN-02 | 05-02 | <768 drawer + sheet | ✓ SATISFIED | Drawer/Sheet in `app-shell.tsx` (UAT for breakpoints: human) |
| CAN-03 | 05-03 | Nodes, edges, teal ring | ✓ SATISFIED | `branch-node.tsx`, edges in `graph-layout.ts` |
| CAN-04 | 05-03 | Virtualization + depth collapse | ✓ SATISFIED | Tests + `onlyRenderVisibleElements` |
| CAN-05 | 05-03 | Minimap click-to-jump | ✓ SATISFIED | `canvas-minimap.tsx` |
| CAN-06 | 05-04 | Breadcrumbs above transcript | ✓ SATISFIED | `transcript-panel.tsx` header |
| CAN-07 | 05-02, 05-03 | ≤2 interaction re-entry | ✓ SATISFIED | URL + navigation tests |
| CAN-08 | 05-04 | Send-only composer | ✓ SATISFIED | `composer.test.tsx` |
| CAN-09 | 05-04 | Landmarks + aria-live + focus order | ✓ SATISFIED (partial) | Landmarks/live region in code; **focus order needs human walkthrough** |
| MRG-04 | 05-05 | Merge state table UX | ✓ SATISFIED | Poll, toast, inline failure, DLQ banner, merge_block |

No orphaned Phase 5 requirements in `REQUIREMENTS.md`.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
| ---- | ---- | ------- | -------- | ------ |
| `frontend/src/features/canvas/constants.ts` | 2 | `CULL_MARGIN_PX` exported but unused | ℹ️ Info | React Flow built-in culling used instead; no functional gap |
| `frontend/src/features/canvas/app-shell.tsx` | 99 | `<main>` without `aria-label="Branch canvas"` per UI-SPEC | ⚠️ Warning | Minor CAN-09 deviation; landmark role present |
| `frontend/src/features/canvas/canvas-minimap.tsx` | — | No `aria-label="Branch minimap"` on minimap wrapper | ⚠️ Warning | UI-SPEC §Accessibility; click behavior works |

No `TBD`/`FIXME`/`XXX` debt markers in `frontend/src/features/canvas/**`.

### Human Verification Required

1. **Mobile/tablet responsive matrix** — See frontmatter `human_verification[0]` and tablet item [3].
2. **Keyboard focus order** — See frontmatter `human_verification[1]`.

### Gaps Summary

No blocking gaps. Phase 5 implementation is present, wired, and covered by 25 passing Vitest tests in `src/features/canvas`. Automated verification is complete; **status is `human_needed`** because responsive breakpoint UX and keyboard focus order require manual UAT per `05-VALIDATION.md` and `05-UI-SPEC.md` §Accessibility.

---

_Verified: 2026-06-04T20:45:00Z_  
_Verifier: Claude (gsd-verifier)_
