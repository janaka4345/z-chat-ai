---
status: human_needed
phase: 05b-canvas-chat-node-integration
source: [05b-01-SUMMARY.md, 05b-02-SUMMARY.md, 05b-03-SUMMARY.md, 05b-04-SUMMARY.md, 05b-05-SUMMARY.md, 05b-06-SUMMARY.md, 05b-07-SUMMARY.md, 05b-MANUAL-QA.md]
started: 2026-06-14T12:00:00Z
updated: 2026-12-03T09:39:00Z
---

## Current Test

[testing complete]

## Tests

### 1. Overview fitView (D-05)
expected: All nodes visible with ~0.2 padding overview framing on thread with 3+ branches
result: issue
reported: "Layout not covering the full screen in fullscreen view — canvas/shell only occupies top portion of viewport"
severity: major

### 2. Single-node fitView (D-07)
expected: URL ?branch= updates; viewport centers clicked node with ~0.25 padding
result: issue
reported: "URL changes but viewport does not focus and center the selected node"
severity: major

### 3. Breadcrumb fitView
expected: Breadcrumb click updates URL and centers selected node
result: issue
reported: "URL is updating but viewport does not center the selected node"
severity: major

### 4. Minimap fitView
expected: Minimap dot click syncs URL and centers node
result: issue
reported: "Minimap shows empty white space — no scaled representation of nodes"
severity: major

### 5. Multi-fork port picker (CAN5B-06)
expected: Picker lists sibling branches; selection activates and centers child
result: issue
reported: "No fork icon visible when hovering over assistant message bubbles"
severity: major

### 6. Handle drift (D-18)
expected: Fork edges stay anchored during in-node scroll
result: issue
reported: "When scrolled down in node, fork edge extends all the way to top of screen instead of connecting to top/bottom of node chat window relative to visible bubble"
severity: major

### 7. Mobile active width (Q29)
expected: Active node ≈ 100vw − 32px at 375px; no sibling overlap
result: skipped
reason: User will check later

### 8. Stream lock (CAN5B-05)
expected: Fork disabled and StreamLockStrip visible during SSE
result: skipped
reason: User skipped

### 9. Merge-back (CAN5B-07)
expected: Poll → success toast; parent shows merge_block
result: skipped
reason: User skipped

### 10. Two-column shell (CAN5B-08)
expected: History + Canvas only; no transcript column or landmark
result: issue
reported: "Shell layout does not fill the full viewport height — large empty gray area below content"
severity: major

## Summary

total: 10
passed: 0
issues: 7
pending: 0
skipped: 3
blocked: 0

## Gaps

- truth: "Canvas shell fills the viewport; overview fitView frames all branch nodes on load"
  status: failed
  reason: "User reported: layout not covering the full screen in fullscreen view — content only in top portion"
  severity: major
  test: 1
  root_cause: "App shell uses min-h-screen but inner grid/canvas lack h-full/flex-1 chain; ReactFlow capped at min-h-[280px] so canvas occupies ~top third of viewport"
  artifacts:
    - path: "frontend/src/features/canvas/app-shell.tsx"
      issue: "No h-screen/flex-1 min-h-0 height chain from root to canvas panel"
    - path: "frontend/src/features/canvas/chat/chat-branch-canvas.tsx"
      issue: "ReactFlow className uses min-h-[280px] flex-1 without parent flex height"
  missing:
    - "Wire shell grid + canvas panel to fill viewport height (h-dvh or h-screen flex column)"
    - "Pass h-full min-h-0 through ChatBranchCanvas → ReactFlow wrapper"
  debug_session: ""

- truth: "Minimap renders scaled node positions for branch navigation"
  status: failed
  reason: "User reported: minimap shows empty white space"
  severity: major
  test: 4
  root_cause: "MiniMap renders but React Flow pane has collapsed/near-zero effective height due to broken height chain; minimap viewport has no visible node rects"
  artifacts:
    - path: "frontend/src/features/canvas/canvas-minimap.tsx"
      issue: "Minimap config OK; upstream pane dimensions likely zero/too small"
    - path: "frontend/src/features/canvas/app-shell.tsx"
      issue: "Same height chain gap as layout issue"
  missing:
    - "Fix canvas height chain first; verify MiniMap nodeComponent receives non-zero width/height"
  debug_session: ""

- truth: "Fork affordance visible on hover over local assistant message bubbles"
  status: failed
  reason: "User reported: no fork icon visible when hover over the message"
  severity: major
  test: 5
  root_cause: "ForkButton uses group-hover/message:opacity-100 but parent bubble wrapper is group/bubble — Tailwind group name mismatch keeps fork button at opacity-0"
  artifacts:
    - path: "frontend/src/features/canvas/fork-button.tsx"
      issue: "Hover selector group-hover/message does not match any group/message ancestor"
    - path: "frontend/src/features/canvas/chat/chat-branch-node.tsx"
      issue: "ChatMessageBubble root uses group/bubble not group/message"
  missing:
    - "Align group name: change bubble to group/message or fork button to group-hover/bubble"
  debug_session: ""

- truth: "Fork edges stay anchored to assistant bubble handles during in-node scroll"
  status: failed
  reason: "User reported: forked message edge extends all the way to top of screen when scrolled down; should connect to top or bottom of node chat window based on scroll position"
  severity: major
  test: 6
  root_cause: "Handle is anchored to bubble DOM position; when bubble scrolls out of visible node viewport, edge still routes to off-screen handle. updateNodeInternals on scroll updates handle coords but does not clamp edge endpoint to node visible bounds"
  artifacts:
    - path: "frontend/src/features/canvas/chat/chat-branch-node.tsx"
      issue: "Handle on bubble at top-1/2; scroll listener calls updateNodeInternals but no viewport-clamped handle strategy"
  missing:
    - "Clamp fork handle Y to visible scrollport top/bottom when source bubble is outside view (D-18 enhancement)"
    - "Or use fixed edge anchor on node border keyed to scroll position"
  debug_session: ""

- truth: "Two-column shell (History + Canvas) fills available viewport"
  status: failed
  reason: "User reported: layout not covering full screen — large empty area below"
  severity: major
  test: 10
  root_cause: "Same as test 1 — shell content box-sized not viewport-stretched; max-w-[1400px] wrapper with py-8 padding and no flex-1 on main grid"
  artifacts:
    - path: "frontend/src/features/canvas/app-shell.tsx"
      issue: "Lines 132-138: flex-col gap-4 without flex-1 height fill"
  missing:
    - "Apply flex-1 min-h-0 h-full to grid and canvasPanel; consider reducing py-8 or using h-dvh layout"
  debug_session: ""

- truth: "Clicking inactive canvas node updates URL and centers that node with ~0.25 padding fitView"
  status: failed
  reason: "User reported: URL changes but not focusing and center the selected node"
  severity: major
  test: 2
  root_cause: "fitViewToBranch runs but React Flow viewport is too small (height chain) so centering is imperceptible; possible race calling fitView before dagre relayout completes on activeBranchId change"
  artifacts:
    - path: "frontend/src/features/canvas/chat/chat-branch-canvas.tsx"
      issue: "fitViewToBranch at L223-235; navigateToBranch at L238-244; effect at L340-358 may race layout"
  missing:
    - "Fix canvas height chain so fitView has meaningful viewport"
    - "Defer fitViewToBranch until after layout nodes settle (requestAnimationFrame or layout effect on layoutKey)"
  debug_session: ""

- truth: "Breadcrumb click updates URL and centers selected node with fitView"
  status: failed
  reason: "User reported: URL is updating but viewport does not center the selected node"
  severity: major
  test: 3
  root_cause: "Same root cause as test 2 — navigateToBranch → fitViewToBranch with collapsed viewport and/or pre-layout timing"
  artifacts:
    - path: "frontend/src/features/canvas/chat/chat-branch-canvas.tsx"
      issue: "CanvasBreadcrumbOverlay onSelectBranch={navigateToBranch}"
  missing:
    - "Shared fix with test 2: height chain + deferred fitView after layout"
  debug_session: ""


## Gap Closure Re-test (05b-10)

retest_date: 2026-12-03T09:39:00Z
automated_gate:
  frontend_vitest: "passed (18 files, 71 tests)"
  backend_pytest: "exited 0 (8 skipped — no Postgres)"
manual_qa_status: skipped (localhost:3000 not running; user opted to skip live browser walk)

- Test 1 (Overview fitView): result: skipped — localhost not running; user skipped
- Test 2 (Single-node fitView): result: skipped — localhost not running; user skipped
- Test 3 (Breadcrumb fitView): result: skipped — localhost not running; user skipped
- Test 4 (Minimap fitView): result: skipped — localhost not running; user skipped
- Test 5 (Multi-fork port picker): result: skipped — localhost not running; user skipped
- Test 6 (Handle drift): result: skipped — localhost not running; user skipped
- Test 10 (Two-column shell): result: skipped — localhost not running; user skipped
