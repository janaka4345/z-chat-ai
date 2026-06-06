---
status: complete
phase: 05-canvas-ui-shell-topology-navigation
source: 05-01-SUMMARY.md, 05-02-SUMMARY.md, 05-03-SUMMARY.md, 05-04-SUMMARY.md, 05-05-SUMMARY.md, 05-VERIFICATION.md
started: 2026-06-05T12:00:00Z
updated: 2026-06-05T13:20:00Z
---

## Current Test

[testing complete]

## Tests

### 1. Cold Start Smoke Test
expected: With Postgres running, start backend + `pnpm dev`; homepage loads canvas shell; History rail shows threads or empty state via API proxy.
result: pass

### 2. Desktop three-column shell
expected: At viewport ≥1024px, you see three regions side by side — History (nav), Canvas (main), Transcript (complementary). Landmarks are visible without opening mobile overlays.
result: pass

### 3. URL-synced navigation
expected: Selecting a thread and branch updates the URL to `/?thread={uuid}&branch={id}`. Refreshing the page restores the same thread/branch. Invalid branch in URL clears when not in the loaded branch list.
result: pass

### 4. History rail and new thread
expected: History lists threads with nested branches; active row uses teal accent. "New thread" creates a thread and selects it.
result: pass

### 5. Branch canvas topology
expected: Canvas shows branch nodes and edges in left-to-right layout. Active branch has teal focus ring. Nodes are not freely draggable.
result: pass

### 6. Depth collapse and expand
expected: On a deep branch tree, distant branches collapse; chevron on a node with hidden descendants expands that subtree. Pan/zoom remains smooth with many nodes.
result: pass

### 7. Minimap and breadcrumb re-entry
expected: Clicking a node in the minimap or a breadcrumb segment sets the active branch in one click (re-locate a branch in ≤2 interactions). URL updates accordingly.
result: pass

### 8. Transcript streaming and header
expected: Transcript lists user/assistant messages; sending a message streams an assistant reply with visible token growth. Breadcrumbs appear above the message list. Streaming region is announced politely (no silent failure).
result: pass

### 9. Send-only composer
expected: Composer has Send only — no attach, emoji, or avatar controls. Enter sends; Shift+Enter inserts a newline.
result: pass

### 10. Fork affordance and stream lock
expected: Fork control appears on assistant messages. While a response streams, fork and composer are disabled with a clear "response in progress" indicator. Forking during stream shows STREAM_LOCK toast (409), not a silent failure.
result: pass

### 11. Merge back flow
expected: On a child branch, "Merge back" starts merge; progress shows while pending; on success a toast appears and parent transcript gains an amber-bordered merge_block. Navigating to parent shows merged content.
result: pass

### 12. Mobile drawer and transcript sheet
expected: Below 768px (or DevTools mobile), History opens as a drawer overlay and Transcript as a bottom sheet. Dismissing transcript leaves canvas usable. Esc closes each overlay and returns focus to the launcher/toggle.
result: pass

### 13. Keyboard focus order (desktop)
expected: At ≥1024px with a loaded thread, Tab order is History → active canvas node → transcript scroll region → composer → fork/merge controls (per 05-UI-SPEC accessibility).
result: pass

### 14. Tablet breakpoint band
expected: At 768–1023px with height ≥600px, compressed three-column layout appears; below ~600px height, mobile drawer/sheet fallback applies.
result: pass

## Summary

total: 14
passed: 14
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps

[none yet]
