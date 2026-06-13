---
phase: 05b-canvas-chat-node-integration
reviewed: 2026-06-14T12:00:00Z
depth: standard
files_reviewed: 16
files_reviewed_list:
  - backend/app/schemas/branches.py
  - backend/app/persistence/graph_repository.py
  - backend/app/api/branches.py
  - frontend/src/lib/api-client.ts
  - frontend/src/features/canvas/constants.ts
  - frontend/src/features/canvas/app-shell.tsx
  - frontend/src/features/canvas/history-rail.tsx
  - frontend/src/features/canvas/fork-button.tsx
  - frontend/src/features/canvas/lib/branch-navigation.ts
  - frontend/src/features/canvas/hooks/use-branch-message-segments.ts
  - frontend/src/features/canvas/hooks/use-mobile-chat-layout.ts
  - frontend/src/features/canvas/chat/chat-branch-canvas.tsx
  - frontend/src/features/canvas/chat/chat-branch-node.tsx
  - frontend/src/features/canvas/chat/lib/branch-display.ts
  - frontend/src/features/canvas/chat/lib/chat-graph-layout.ts
  - frontend/src/features/canvas/test-fixtures.ts
findings:
  critical: 1
  warning: 4
  info: 2
  total: 7
status: issues_found
---

# Phase 5b: Code Review Report

**Reviewed:** 2026-06-14T12:00:00Z  
**Depth:** standard  
**Files Reviewed:** 16  
**Status:** issues_found

## Summary

Phase 05b delivers branch lineage on the list API, promotes 360×480 chat nodes to the production shell, wires inherited segments, SSE/fork/merge-back, and depth-collapse. Backend join mapping and frontend graph layout are structurally sound; merge parent invalidation is correctly handled in `useMergePoll`.

The main defects are **client state that survives thread switches** (expanded-branch IDs keyed only by numeric branch id) and **depth-collapse UI that can expand but not re-collapse**. Segment composition and fitView choreography have edge cases worth fixing before sign-off.

## Critical Issues

### CR-01: `expandedBranchIds` leaks across thread switches

**File:** `frontend/src/features/canvas/chat/chat-branch-canvas.tsx:439-466`  
**Issue:** `expandedBranchIds` lives in `ChatBranchCanvas` state and is never cleared when `threadId` changes. Branch ids are global (DB auto-increment), so expanding branch `5` in thread A leaves `5` in the set when the user selects thread B via History. `filterBranchesForCollapse` then treats branch `5` in thread B as expanded, revealing descendants that should stay collapsed.

**Fix:**
```tsx
// Inside ChatBranchCanvas, reset expansion when thread changes
useEffect(() => {
  setExpandedBranchIds(new Set())
}, [props.threadId])
```

Alternatively, key the canvas subtree on `threadId` so all local state remounts: `<ChatBranchCanvasViewport key={threadId} ... />`.

## Warnings

### WR-01: Depth-collapse chevron cannot collapse after expand

**File:** `frontend/src/features/canvas/chat/chat-branch-node.tsx:462-470`  
**Issue:** The chevron renders only when `data.hasCollapsedChildren` is true. After the user expands, descendants become visible, `hasCollapsedChildren` flips false, and the control disappears—while `onToggleExpand` still supports removal from `expandedBranchIds`. Plan 05b-06 acceptance criteria require “toggle expand/collapse”; users cannot re-collapse without a full reload.

**Fix:** Show the chevron when the branch has any hidden descendants **or** is present in `expandedBranchIds` (pass `isExpanded` on node data). Rotate the icon and update `aria-label` to “Collapse nested branches” when expanded.

### WR-02: Fork message missing from cache yields wrong inherited prefix

**File:** `frontend/src/features/canvas/chat/lib/branch-display.ts:96-101`  
**Issue:** When `fork_source_message_id` is not found in the flattened parent messages (`forkIndex < 0`), the code sets `prefix = parentFull` (entire parent thread) and still appends the fork divider plus local messages. That can duplicate content or show an inherited block that includes messages after the fork point if ancestor pages are incomplete or still loading.

**Fix:** If `forkIndex < 0`, either treat as loading (return empty segments while ancestor queries pending) or use prefix `[]` and omit the divider until the fork anchor message is present:
```ts
if (forkIndex < 0) {
  return ownMessages.map((message) => ({
    kind: 'message' as const,
    message,
    inherited: false,
  }))
}
```

### WR-03: Invalid `activeBranchId` correction does not fitView

**File:** `frontend/src/features/canvas/chat/chat-branch-canvas.tsx:250-262`  
**Issue:** When the URL branch id is stale (deleted branch, bad deep link), the effect calls `onActiveBranchChange(allBranches[0]!.id)` but never `fitViewToBranch`. The viewport can stay centered on a node that no longer exists while the URL already points at the fallback branch.

**Fix:** After correcting the branch id, call `fitViewToBranch(allBranches[0]!.id)` (or reuse `navigateToBranch` if URL is updated synchronously).

### WR-04: Inactive nodes share `queryKeys.messages(0)` in `useMessageStream`

**File:** `frontend/src/features/canvas/hooks/use-message-stream.ts:68-72`  
**Issue:** Every inactive `ChatBranchNode` calls `useMessageStream(undefined, …)`, which registers `useQuery` with key `queryKeys.messages(0)` (`branchId ?? 0`). Queries are disabled today, but all inactive nodes share one cache slot. A future change that enables the hook without a guard, or a legitimate branch id `0`, would cross-contaminate message caches across nodes.

**Fix:** Use a sentinel that cannot collide with real branches, e.g. `queryKeys.messages(-1)` or skip `useQuery` entirely when `branchId === undefined` (split into `useActiveMessageStream` / no-op stub for inactive nodes).

## Info

### IN-01: `SHELL_LAYOUT` export is unused

**File:** `frontend/src/features/canvas/app-shell.tsx:19`  
**Issue:** `SHELL_LAYOUT = 'two-column'` is exported as the D-14 cutover flag but nothing reads it; layout is driven solely by `useShellLayoutMode()`. Dead export may mislead future cutover work.

**Fix:** Remove the constant or wire tests/docs to assert against it in `shell.test.tsx`.

### IN-02: Duplicate invalidation on merge success

**File:** `frontend/src/features/canvas/chat/chat-branch-node.tsx:306-318`  
**Issue:** Merge success invalidates child messages and branch list here, while `useMergePoll` already invalidates parent messages. Redundant work only; not incorrect because parent invalidation is covered.

**Fix:** Drop child-message invalidation from the node effect and rely on `useMergePoll` + branch list invalidation, or add a one-shot ref guard like `useMergePoll` uses.

---

_Reviewed: 2026-06-14T12:00:00Z_  
_Reviewer: Claude (gsd-code-reviewer)_  
_Depth: standard_
