---
phase: 05b-canvas-chat-node-integration
plan: "05b-09"
type: execute
wave: 7
depends_on:
  - 05b-07
files_modified:
  - frontend/src/features/canvas/fork-button.tsx
  - frontend/src/features/canvas/chat/chat-branch-node.tsx
  - frontend/src/features/canvas/fork-affordance.test.tsx
  - frontend/src/features/canvas/chat/lib/fork-handle-clamp.ts
autonomous: true
requirements:
  - CAN5B-05
  - CAN5B-06
must_haves:
  truths:
    - "Fork icon appears on hover/focus over local assistant message bubbles (not only when streaming pending)"
    - "Fork edges stay visually anchored when source bubble scrolls partially out of node message viewport (D-18)"
  artifacts:
    - path: frontend/src/features/canvas/fork-button.tsx
      provides: "group/bubble hover selectors aligned with ChatMessageBubble"
    - path: frontend/src/features/canvas/chat/lib/fork-handle-clamp.ts
      provides: "scrollport-relative handle Y clamping utility"
  key_links:
    - from: frontend/src/features/canvas/chat/chat-branch-node.tsx
      to: frontend/src/features/canvas/chat/lib/fork-handle-clamp.ts
      via: "scroll listener updates handle style + updateNodeInternals"
      pattern: "clampForkHandle"
---

<objective>

Close **UAT gaps 5 and 6** — restore fork hover affordance and implement scroll-clamped fork handle positioning so edges do not shoot to off-screen bubble coordinates.

**Purpose:** UAT root causes: (1) `ForkButton` uses `group-hover/message` but bubble wrapper is `group/bubble`; (2) `updateNodeInternals` on scroll updates coords but handle stays on off-screen bubble — edges extend to top of screen.

**Output:** Visible fork on hover; edges anchor to visible node border when bubble scrolls out of view.

</objective>

<execution_context>

@D:/z-chat-ai/.cursor/get-shit-done/workflows/execute-plan.md
@D:/z-chat-ai/.cursor/get-shit-done/templates/summary.md

</execution_context>

<context>

@.planning/phases/05b-canvas-chat-node-integration/05b-UAT.md
@.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md
@frontend/src/features/canvas/fork-button.tsx
@frontend/src/features/canvas/chat/chat-branch-node.tsx
@frontend/src/features/canvas/fork-affordance.test.tsx

</context>

<tasks>

<task type="auto">

<name>Task 1: Align fork hover group name with message bubble wrapper</name>

<files>
frontend/src/features/canvas/fork-button.tsx, frontend/src/features/canvas/fork-affordance.test.tsx
</files>

<read_first>

- `frontend/src/features/canvas/fork-button.tsx` L98 — `group-hover/message`
- `frontend/src/features/canvas/chat/chat-branch-node.tsx` L162 — `group/bubble`
- `frontend/src/features/canvas/fork-affordance.test.tsx` — test harness uses `group/message`

</read_first>

<action>

1. In **`fork-button.tsx`**, replace `group-hover/message` and `group-focus-within/message` with **`group-hover/bubble`** and **`group-focus-within/bubble`**.
2. In **`fork-affordance.test.tsx`**, change wrapper div class from **`group/message`** to **`group/bubble`** to match production DOM.
3. Optionally add test: fork button has **`opacity-0`** by default and parent with **`group/bubble`** + hover simulation — if jsdom cannot hover, assert className includes `group-hover/bubble:opacity-100`.

</action>

<acceptance_criteria>

- `fork-button.tsx` className contains `group-hover/bubble:opacity-100` (not `group-hover/message`)
- `fork-affordance.test.tsx` wrapper uses `group/bubble`
- `pnpm test --run frontend/src/features/canvas/fork-affordance.test.tsx` exits 0

</acceptance_criteria>

</task>

<task type="auto">

<name>Task 2: Implement D-18 scroll-clamped fork handle positioning</name>

<files>
frontend/src/features/canvas/chat/lib/fork-handle-clamp.ts, frontend/src/features/canvas/chat/chat-branch-node.tsx
</files>

<read_first>

- `frontend/src/features/canvas/chat/chat-branch-node.tsx` — Handle on bubble L194–199; scroll listener L383–408
- `.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md` — **D-18**
- `@xyflow/react` Handle docs — position accepts style top override

</read_first>

<action>

1. Create **`frontend/src/features/canvas/chat/lib/fork-handle-clamp.ts`** exporting:
   - **`clampBubbleToScrollport(bubbleEl: HTMLElement, scrollEl: HTMLElement): 'visible' | 'above' | 'below'`** — compare `bubbleEl.getBoundingClientRect()` to scroll container visible rect.
   - **`forkHandleTopPercent(clamp: 'visible' | 'above' | 'below'): string`** — return `'50%'` when visible; `'0%'` when above (clamp to top of scrollport); `'100%'` when below.
2. In **`ChatMessageBubble`** (or parent scroll region): track **`handleClamp`** state per message with fork port; on scroll/resize/segment change, recompute clamp for each visible fork handle.
3. Apply clamp to **React Flow `<Handle>`** via **`style={{ top: forkHandleTopPercent(clamp) }}`** (keep `position={Position.Right}`).
4. Keep existing **`updateNodeInternals(nodeId)`** call after clamp recalc on scroll.
5. When bubble is **`above`** or **`below`**, edge should visually exit from top/bottom of node message window — verify in dev with long thread scrolled mid-list.

</action>

<acceptance_criteria>

- File `fork-handle-clamp.ts` exports `clampBubbleToScrollport` and `forkHandleTopPercent`
- `chat-branch-node.tsx` Handle elements for fork ports use dynamic `style.top` based on scroll clamp
- Scroll listener still calls `updateNodeInternals(String(data.branchId))` after clamp update
- `pnpm test --run` exits 0

</acceptance_criteria>

</task>

<task type="auto">

<name>Task 3: Unit tests for fork-handle clamp utility</name>

<files>
frontend/src/features/canvas/chat/lib/fork-handle-clamp.test.ts
</files>

<read_first>

- `frontend/src/features/canvas/chat/lib/fork-handle-clamp.ts` — functions under test
- `frontend/src/features/canvas/chat/lib/chat-graph-layout.test.ts` — colocated test style

</read_first>

<action>

1. Add **`fork-handle-clamp.test.ts`** with jsdom:
   - Bubble fully inside scrollport → `'visible'` → top `'50%'`
   - Bubble rect above scrollport top → `'above'` → top `'0%'`
   - Bubble rect below scrollport bottom → `'below'` → top `'100%'`
2. Use synthetic DOM elements with mocked `getBoundingClientRect`.

</action>

<acceptance_criteria>

- `fork-handle-clamp.test.ts` exists with at least 3 cases covering visible/above/below
- `pnpm test --run frontend/src/features/canvas/chat/lib/fork-handle-clamp.test.ts` exits 0

</acceptance_criteria>

</task>

</tasks>

<verification>

1. `cd frontend && pnpm test --run` — full suite green
2. Dev smoke: hover assistant message → fork icon visible; scroll long list → fork edge stays at node edge not screen top

</verification>

<success_criteria>

- UAT test 5 (fork hover) and test 6 (handle drift) root causes fixed
- Fork affordance tests pass with production-aligned group name
- Clamp utility covered by unit tests

</success_criteria>
