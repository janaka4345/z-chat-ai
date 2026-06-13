---
phase: 05b-canvas-chat-node-integration
plan: "05b-05"
type: execute
wave: 4
depends_on:
  - 05b-04
files_modified:
  - frontend/src/features/canvas/chat/chat-branch-node.tsx
  - frontend/src/features/canvas/chat/chat-branch-canvas.tsx
  - frontend/src/features/canvas/fork-button.tsx
  - frontend/src/features/canvas/hooks/use-message-stream.ts
  - frontend/src/features/canvas/hooks/use-branch-message-segments.ts
autonomous: true
requirements:
  - CAN5B-05
  - CAN5B-06
must_haves:
  truths:
    - "SSE send/stream runs only on active branch node with composer pinned at bottom"
    - "StreamLockStrip disables fork and send while is_streaming"
    - "ForkButton on assistant rows creates child via API, activates child, re-layouts graph"
    - "useUpdateNodeInternals keeps fork port edges aligned on scroll/segment changes"
  artifacts:
    - path: frontend/src/features/canvas/chat/chat-branch-node.tsx
      provides: "Active node composer + SSE + ForkButton + handle drift mitigation"
  key_links:
    - from: frontend/src/features/canvas/chat/chat-branch-node.tsx
      to: frontend/src/features/canvas/hooks/use-message-stream.ts
      via: "useMessageStream when isActive"
      pattern: "useMessageStream"
    - from: frontend/src/features/canvas/fork-button.tsx
      to: frontend/src/lib/query-keys.ts
      via: "invalidate branches + messages on fork success"
      pattern: "invalidateQueries"
---

<objective>

Wire **live SSE + composer** into active chat node, integrate **ForkButton** with stream lock UX, and implement **`useUpdateNodeInternals`** handle drift mitigation (**CAN5B-05**, **CAN5B-06**, **D-03**, **D-09**, **D-10**, **D-12**, **D-18**).

**Purpose:** Complete atomic cutover chat capability — users can send, stream, and fork from canvas-primary `/` without transcript column.

**Output:** Active-node chat controls, fork create flow, edge/handle sync.

</objective>

<execution_context>

@D:/z-chat-ai/.cursor/get-shit-done/workflows/execute-plan.md
@D:/z-chat-ai/.cursor/get-shit-done/templates/summary.md

</execution_context>

<context>

@.planning/phases/05b-canvas-chat-node-integration/05b-UI-SPEC.md
@.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md
@frontend/src/features/canvas/hooks/use-message-stream.ts
@frontend/src/features/canvas/fork-button.tsx
@frontend/src/features/canvas/transcript-panel.tsx
@frontend/src/features/canvas/stream-lock-strip.tsx
@frontend/src/features/canvas/app-shell.tsx

</context>

<tasks>

<task type="auto">

<name>Task 1: SSE + composer + stream lock in active ChatBranchNode only</name>

<files>
frontend/src/features/canvas/chat/chat-branch-node.tsx, frontend/src/features/canvas/hooks/use-message-stream.ts
</files>

<read_first>

- `frontend/src/features/canvas/hooks/use-message-stream.ts` — SSE hook + invalidation on done
- `frontend/src/features/canvas/transcript-panel.tsx` — composer + StreamLockStrip wiring reference
- `.planning/phases/05b-canvas-chat-node-integration/05b-UI-SPEC.md` — Composer copy, stream strip
- `.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md` — **D-10**, **D-11**, **D-12**

</read_first>

<action>

1. When **`isActive`**: call **`useMessageStream({ branchId, threadId })`** inside node (or pass stream handle from canvas for single active instance).
2. Embed **`ComposerRow`**: placeholder **"Message this branch…"**, decorative attach/emoji disabled per PRD Q15; **`Enter`** send, **`Shift+Enter`** newline; Send **`aria-label="Send message"`**.
3. Render **`StreamLockStrip`** above composer when **`is_streaming`** / stream active — **"Response in progress"** copy.
4. Disable send + fork while streaming (**CAN5B-05**).
5. **Smart auto-scroll during SSE** (**D-10**): stick to bottom only if within **100px** of scroll bottom; no jump chip (deferred).
6. **On send** (**D-12**): scroll to bottom immediately.
7. **`aria-live="polite"`** on active message scroll region during SSE append (UI-SPEC a11y).
8. Extend stream **`done`** handler to invalidate messages + branches per **D-03** (inherit Phase 5 D-21).

</action>

<acceptance_criteria>

- Send posts message and streams assistant response in active node only
- Inactive nodes have no composer
- Stream lock disables send during is_streaming
- Smart scroll preserves position when user scrolled up

</acceptance_criteria>

<verify>

<automated>cd frontend && pnpm exec tsc --noEmit && rg "useMessageStream|StreamLockStrip" frontend/src/features/canvas/chat/chat-branch-node.tsx</automated>

</verify>

<done>

- CAN5B-05: SSE + composer active-only with stream lock UX

</done>

</task>

<task type="auto">

<name>Task 2: ForkButton in assistant rows + post-fork activate and fitView</name>

<files>
frontend/src/features/canvas/fork-button.tsx, frontend/src/features/canvas/chat/chat-branch-node.tsx, frontend/src/features/canvas/chat/chat-branch-canvas.tsx
</files>

<read_first>

- `frontend/src/features/canvas/fork-button.tsx` — mutation + 409 toast handling
- `.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md` — **D-09**, Phase 5 D-06 post-fork
- `.planning/phases/05b-canvas-chat-node-integration/05b-UI-SPEC.md` — fork tooltips, port labels

</read_first>

<action>

1. Render **`ForkButton`** on **local** assistant message rows when **`isActive`** — hover/focus visible; hidden on inherited prefix rows (**CAN5B-06**).
2. Extend **`ForkButton` `onSuccess`**: invalidate **`queryKeys.branches(threadId)`** AND **`queryKeys.messages(branchId)`** (**D-03**); **`setActiveBranchId(result.branch.id)`**; callback for canvas **`fitView`** child node (**D-09**).
3. **No optimistic fork edges** — wait for API, invalidate, re-layout graph (Phase 5 D-12).
4. Fork port + branch-point styling when **`childrenByForkMessage`** has entries — teal **`#0D9488`**, micro-label **"⤳ branched"**.
5. Fork port click: single child → jump; multiple → **`ForkChildPicker`** popover (**PRD Q22**).
6. Handle **`409 STREAM_LOCK_ACTIVE`** toast with API message + hint per UI-SPEC.

</action>

<acceptance_criteria>

- Fork from assistant message creates child branch via API
- Child activated and fitView centered after fork
- Fork ports appear after children exist; navigation works
- Stream lock blocks fork with visible feedback

</acceptance_criteria>

<verify>

<automated>cd frontend && pnpm test fork-affordance.test 2>/dev/null || cd frontend && pnpm exec tsc --noEmit</automated>

</verify>

<done>

- CAN5B-06: fork create + navigate from active node

</done>

</task>

<task type="auto">

<name>Task 3: useUpdateNodeInternals for handle drift (D-18)</name>

<files>
frontend/src/features/canvas/chat/chat-branch-node.tsx
</files>

<read_first>

- `.planning/phases/05b-canvas-chat-node-integration/05b-RESEARCH.md` — Pattern 4 (handle drift)
- `.planning/phases/05b-canvas-chat-node-integration/05b-UI-SPEC.md` — handle drift mitigation
- `@xyflow/react` useUpdateNodeInternals docs (Context7)

</read_first>

<action>

1. Import **`useUpdateNodeInternals`** from **`@xyflow/react`** in **`ChatBranchNode`**.
2. Call **`updateNodeInternals(String(branchId))`** when **`segments`**, **`childrenByForkMessage`**, **`isActive`**, or fork port mount state changes (**D-18**).
3. On message list **scroll**: debounce via **`requestAnimationFrame`** (MovingHandles pattern).
4. Pass optional **`onForkSuccess`** from canvas to refresh parent node internals after fork.
5. Verify long message list manually — edges track fork port Y position (document in SUMMARY).

</action>

<acceptance_criteria>

- updateNodeInternals invoked on segment change and scroll
- Fork handle edges visually align with ports after scroll in manual QA

</acceptance_criteria>

<verify>

<automated>cd frontend && rg "useUpdateNodeInternals" frontend/src/features/canvas/chat/chat-branch-node.tsx</automated>

</verify>

<done>

- Handle drift mitigation implemented per D-18

</done>

</task>

</tasks>

<threat_model>

## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| client→API SSE | POST /branches/{id}/messages streams untrusted model output — rendered via Streamdown |
| fork mutation | Server enforces stream lock; client must not bypass disabled state |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-05b-09 | Tampering | Fork during stream | mitigate | Disable ForkButton + show 409 toast; server STREAM_LOCK_ACTIVE |
| T-05b-10 | Tampering | XSS in streamed markdown | mitigate | Existing MessageResponse/Streamdown sanitization |
| T-05b-11 | Denial of service | Rapid fork clicks | mitigate | Mutation pending state disables button |
| T-05b-SC | Tampering | npm installs | accept | No new packages |

</threat_model>

<verification>

- Active node send + SSE works on `/` with backend running
- Fork creates child and activates it
- useUpdateNodeInternals present in chat-branch-node.tsx

</verification>

<success_criteria>

- CAN5B-05 and CAN5B-06 complete
- D-14 atomic cutover chat path functional

</success_criteria>

<output>

Create `.planning/phases/05b-canvas-chat-node-integration/05b-05-SUMMARY.md` when done

</output>
