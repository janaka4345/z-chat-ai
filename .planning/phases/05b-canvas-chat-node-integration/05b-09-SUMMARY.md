---
phase: 05b-canvas-chat-node-integration
plan: "05b-09"
subsystem: ui
tags: [react-flow, fork, canvas, scroll-clamp, tailwind-groups]

requires:
  - phase: 05b-07
    provides: ChatBranchNode with fork ports and scroll listener calling updateNodeInternals
provides:
  - Fork hover affordance aligned with group/bubble wrapper
  - Scroll-clamped fork handle positioning (D-18) preventing edge drift
  - Unit tests for clamp utility and updated fork affordance tests
affects:
  - 05b-canvas-chat-node-integration
  - UAT tests 5 and 6

tech-stack:
  added: []
  patterns:
    - "Parent-managed fork bubble ref map with per-message clamp state"
    - "Handle style.top override via forkHandleTopPercent on scroll/resize"

key-files:
  created:
    - frontend/src/features/canvas/chat/lib/fork-handle-clamp.ts
    - frontend/src/features/canvas/chat/lib/fork-handle-clamp.test.ts
  modified:
    - frontend/src/features/canvas/fork-button.tsx
    - frontend/src/features/canvas/fork-affordance.test.tsx
    - frontend/src/features/canvas/chat/chat-branch-node.tsx

key-decisions:
  - "Parent ChatBranchNode owns fork bubble refs and clamp Map; bubbles register via callback"
  - "Clamp recomputes on scroll, resize, and segment/children changes before updateNodeInternals"

patterns-established:
  - "Tailwind group/bubble must match between ForkButton hover selectors and ChatMessageBubble wrapper"
  - "Off-screen fork bubbles clamp handle to 0%/100% so edges anchor to node message viewport edge"

requirements-completed: [CAN5B-05, CAN5B-06]

duration: 8min
completed: 2026-06-14
---

# Phase 5b Plan 09: Fork Hover & Handle Clamp Summary

**Fork hover restored via group/bubble alignment; scroll-clamped handle Y prevents fork edges drifting to off-screen bubble coordinates**

## Performance

- **Duration:** 8 min
- **Started:** 2026-06-14T08:34:00Z
- **Completed:** 2026-06-14T08:42:00Z
- **Tasks:** 3
- **Files modified:** 5

## Accomplishments

- Fixed UAT gap 5: `ForkButton` now uses `group-hover/bubble` matching `ChatMessageBubble`'s `group/bubble` wrapper
- Fixed UAT gap 6: fork handles clamp to top/bottom of message scrollport when source bubble scrolls out of view (D-18)
- Added `clampBubbleToScrollport` / `forkHandleTopPercent` utility with 3-case unit coverage

## Task Commits

Each task was committed atomically:

1. **Task 1: Align fork hover group name with message bubble wrapper** - `bf3564c` (feat)
2. **Task 2: Implement D-18 scroll-clamped fork handle positioning** - `f629723` (feat)
3. **Task 3: Unit tests for fork-handle clamp utility** - `ddc2fae` (test)

## Files Created/Modified

- `frontend/src/features/canvas/fork-button.tsx` - Switched hover/focus selectors to `group-hover/bubble`
- `frontend/src/features/canvas/fork-affordance.test.tsx` - Test harness uses `group/bubble`; asserts hover class names
- `frontend/src/features/canvas/chat/lib/fork-handle-clamp.ts` - Scrollport-relative bubble clamp + handle top percent
- `frontend/src/features/canvas/chat/chat-branch-node.tsx` - Ref map, clamp state, dynamic Handle `style.top`, resize listener
- `frontend/src/features/canvas/chat/lib/fork-handle-clamp.test.ts` - visible/above/below cases with mocked DOM rects

## Decisions Made

- Parent node centralizes fork bubble refs and clamp recomputation to keep a single scroll listener coordinating with `updateNodeInternals`
- Partially visible bubbles remain `'visible'` (50% handle); only fully above/below scrollport clamp to 0%/100%

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

None

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- UAT tests 5 (fork hover) and 6 (handle drift) root causes addressed; ready for manual dev smoke verification
- Full frontend suite green (63 tests across 18 files after this plan)

## Self-Check: PASSED

- FOUND: frontend/src/features/canvas/chat/lib/fork-handle-clamp.ts
- FOUND: frontend/src/features/canvas/chat/lib/fork-handle-clamp.test.ts
- FOUND: bf3564c, f629723, ddc2fae

---
*Phase: 05b-canvas-chat-node-integration*
*Completed: 2026-06-14*
