---
phase: 05b-canvas-chat-node-integration
plan: "05b-03"
type: execute
wave: 2
depends_on:
  - 05b-01
  - 05b-02
files_modified:
  - frontend/src/features/canvas/hooks/use-branch-message-segments.ts
  - frontend/src/features/canvas/hooks/use-branch-message-segments.test.ts
  - frontend/src/features/canvas/chat/chat-branch-node.tsx
  - frontend/src/features/canvas/chat/chat-branch-canvas.tsx
  - frontend/src/features/canvas/chat/lib/branch-display.ts
autonomous: true
requirements:
  - CAN5B-04
must_haves:
  truths:
    - "Child branch nodes show inherited messages through fork source message"
    - "Continued from fork divider appears between inherited and local segments"
    - "Active branch ancestor chain messages prefetch on activation (D-01)"
    - "Never-activated branches fetch messages on first activation OR when first mounted as visible React Flow node (D-02)"
  artifacts:
    - path: frontend/src/features/canvas/hooks/use-branch-message-segments.ts
      provides: "Ancestor chain prefetch + segment composition hook"
      exports: ["useBranchMessageSegments", "buildAncestorChain"]
    - path: frontend/src/features/canvas/chat/lib/branch-display.ts
      provides: "buildBranchDisplaySegments with divider"
  key_links:
    - from: frontend/src/features/canvas/hooks/use-branch-message-segments.ts
      to: frontend/src/lib/query-keys.ts
      via: "queryKeys.messages(branchId) prefetchQuery"
      pattern: "prefetchQuery"
    - from: frontend/src/features/canvas/chat/chat-branch-node.tsx
      to: frontend/src/features/canvas/hooks/use-branch-message-segments.ts
      via: "segments prop from canvas nodeTypes closure"
      pattern: "useBranchMessageSegments"
---

<objective>

Implement **`useBranchMessageSegments`** with hybrid ancestor prefetch and wire inherited prefix + **"Continued from fork"** divider into **`ChatBranchNode`** (**CAN5B-04**, **D-01**, **D-02**, **D-17**).

**Purpose:** Child branches display conversational context through fork point without `include_ancestors` API (deferred Q26-A).

**Output:** TanStack Query hook, segment rendering in chat nodes, skeleton for unloaded inactive nodes.

</objective>

<execution_context>

@D:/z-chat-ai/.cursor/get-shit-done/workflows/execute-plan.md
@D:/z-chat-ai/.cursor/get-shit-done/templates/summary.md

</execution_context>

<context>

@.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md
@.planning/phases/05b-canvas-chat-node-integration/05b-UI-SPEC.md
@.planning/phases/05b-canvas-chat-node-integration/05b-RESEARCH.md
@frontend/src/features/canvas/hooks/use-message-stream.ts
@frontend/src/features/canvas/hooks/use-branch-graph.ts
@frontend/src/lib/query-keys.ts
@frontend/src/features/canvas/chat/lib/branch-display.ts
@frontend/src/features/new-ui/lib/branch-display.ts

</context>

<tasks>

<task type="auto" tdd="true">

<name>Task 1: Create useBranchMessageSegments hook with ancestor prefetch + viewport mount fetch</name>

<files>
frontend/src/features/canvas/hooks/use-branch-message-segments.ts, frontend/src/features/canvas/hooks/use-branch-message-segments.test.ts
</files>

<read_first>

- `frontend/src/features/canvas/hooks/use-message-stream.ts` — per-branch messages query + invalidation pattern
- `frontend/src/features/canvas/hooks/use-branch-graph.ts` — branch list query
- `frontend/src/lib/query-keys.ts` — cache keys
- `.planning/phases/05b-canvas-chat-node-integration/05b-RESEARCH.md` — Pattern 2 (ancestor chain)
- `.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md` — **D-01**, **D-02**, **D-03**

</read_first>

<behavior>

- Test 1: buildAncestorChain returns root→leaf ids for nested branch tree
- Test 2: prefetchQuery fires for ancestor ids on active branch change only (D-01)
- Test 3: useQuery enabled when branchId is in active ancestor chain
- Test 4: useQuery enabled when inactive branch first mounts in visible nodeTypes closure (D-02 viewport fetch) — simulate enabled=true on first mount without prior activation
- Test 5: shared queryKeys.messages prevents duplicate fetches for same branchId

</behavior>

<action>

1. Create **`useBranchMessageSegments({ threadId, branchId, branches, enabled })`** hook.
2. Implement **`buildAncestorChain(branchId, branches)`** — walk **`parent_branch_id`** to root; return root→leaf id array (client mirror of **`load_branch_ancestry_chain`**).
3. On **`activeBranchId`** / ancestor chain change: **`queryClient.prefetchQuery`** for each ancestor id's **`queryKeys.messages(id)`** (**D-01**); do **not** prefetch all thread branches on thread open.
4. For a given **`branchId`**: **`useQuery`** messages when **`enabled`** — true when branch is in active ancestor chain **or** when inactive node first mounts in visible React Flow **`nodeTypes`** closure (**D-02**). Rely on React Flow **`onlyRenderVisibleElements`** to limit mounts to viewport-visible nodes; **no IntersectionObserver** required.
5. Compose display via **`buildBranchDisplaySegments({ branch, branches, messagesByBranchId })`** exported from hook or re-exported from **`branch-display.ts`**.
6. Export **`getChildrenByForkMessage(branches)`** for fork port map in canvas closure.
7. Return **`{ segments, isLoading, isError, refetch, childrenByForkMessage }`**.

</action>

<acceptance_criteria>

- Ancestor chain built correctly for nested branches
- prefetchQuery fires for ancestor ids on active branch change only
- Inactive viewport-visible node mount triggers first fetch per D-02
- Shared queryKeys.messages prevents duplicate fetches for same branchId
- use-branch-message-segments.test.ts covers prefetch + viewport mount paths

</acceptance_criteria>

<verify>

<automated>cd frontend && pnpm test use-branch-message-segments.test</automated>

</verify>

<done>

- Hook implements hybrid prefetch + viewport-visible lazy fetch per D-01/D-02

</done>

</task>

<task type="auto" tdd="true">

<name>Task 2: Finalize buildBranchDisplaySegments + divider rendering tests</name>

<files>
frontend/src/features/canvas/chat/lib/branch-display.ts, frontend/src/features/canvas/chat/lib/branch-display.test.ts
</files>

<read_first>

- `frontend/src/features/new-ui/lib/branch-display.ts` — segment algorithm
- `.planning/phases/05b-canvas-chat-node-integration/05b-UI-SPEC.md` — **"Continued from fork"** copy, fork divider a11y
- `.planning/phases/05b-canvas-chat-node-integration/PRD.md` — Q17, Q21

</read_first>

<behavior>

- Test 1: Child branch segments include inherited messages up to and including fork source message M
- Test 2: Divider segment with label "Continued from fork" separates inherited from local messages
- Test 3: Root branch has no inherited prefix or divider
- Test 4: merge_block messages pass through in local segment list

</behavior>

<action>

1. Ensure **`buildBranchDisplaySegments`** uses **`fork_source_message_id`** from **`BranchSummary`** to slice ancestor messages at fork point (**D-17**).
2. Add/update Vitest cases in **`branch-display.test.ts`** for inherited prefix + divider.
3. Map API message shape (`branch_id`, snake_case fields) — no Mock types.

</action>

<acceptance_criteria>

- Segment builder tests pass with fork_source_message_id fixtures
- Divider copy matches UI-SPEC

</acceptance_criteria>

<verify>

<automated>cd frontend && pnpm test branch-display.test</automated>

</verify>

<done>

- Client composition algorithm verified by unit tests

</done>

</task>

<task type="auto">

<name>Task 3: Wire segments into ChatBranchNode and canvas nodeTypes closure</name>

<files>
frontend/src/features/canvas/chat/chat-branch-node.tsx, frontend/src/features/canvas/chat/chat-branch-canvas.tsx
</files>

<read_first>

- `frontend/src/features/new-ui/chat-branch-node.tsx` — ForkDivider, message list scroll
- `.planning/phases/05b-canvas-chat-node-integration/05b-UI-SPEC.md` — loading/empty copy for chat node
- `.planning/phases/05b-canvas-chat-node-integration/05b-CONTEXT.md` — **D-11** scroll reset on branch switch

</read_first>

<action>

1. **`ChatBranchCanvas`**: in **`nodeTypes`** closure, call **`useBranchMessageSegments`** per visible node with **`enabled`** true on first mount in React Flow visible set (**D-02**) — pass segments via memoized map keyed by branchId; avoid N+1 refetch by shared TanStack cache.
2. **`ChatBranchNode`**: render segment list — inherited bubbles (read-only, no ForkButton), **`ForkDivider`** with **`aria-label="Continued from fork"`**, local messages; use **`MessageResponse`** for assistant content.
3. Loading: show **"Loading messages…"** + 3 skeleton rows (Claude discretion); error: **"Couldn't load messages"** + retry per UI-SPEC.
4. On branch activation (**isActive** true): reset scroll to bottom (**D-11**).
5. Inactive nodes: **0.85 opacity**, body **`pointer-events-none`**, fork ports stay interactive (prep for CAN5B-06).

</action>

<acceptance_criteria>

- Child node visually shows inherited prefix + divider + local messages in dev
- Inactive never-loaded node shows skeleton until visible mount or activation fetches messages
- Scroll resets to bottom on branch switch

</acceptance_criteria>

<verify>

<automated>cd frontend && pnpm exec tsc --noEmit && pnpm test branch-display.test</automated>

</verify>

<done>

- CAN5B-04 complete: inherited prefix display live in chat nodes

</done>

</task>

</tasks>

<threat_model>

## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| client→API | Per-branch message GET owner-scoped; client only requests branch ids from authorized branch list |
| message content→DOM | Inherited prefix renders same Streamdown path as local (XSS mitigated by existing MessageResponse) |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-05b-05 | Information disclosure | Ancestor message prefetch | mitigate | Only prefetch branches in ancestor chain of active branch (D-01) |
| T-05b-06 | Denial of service | Unbounded prefetch | mitigate | Do not prefetch all thread branches; viewport-visible mount fetch only via React Flow onlyRenderVisibleElements (D-02) |
| T-05b-SC | Tampering | npm installs | accept | No new packages |

</threat_model>

<verification>

- `pnpm test use-branch-message-segments.test` and `pnpm test branch-display.test` pass
- Manual: child node shows inherited messages through fork source with divider

</verification>

<success_criteria>

- CAN5B-04: inherited prefix + divider + local messages via client composition

</success_criteria>

<output>

Create `.planning/phases/05b-canvas-chat-node-integration/05b-03-SUMMARY.md` when done

</output>
