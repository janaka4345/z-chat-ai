# Phase 5b: Canvas Chat Node Integration - Context

**Gathered:** 2026-06-13
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 5b promotes the validated `/ui-new` prototype to production at `/`: **360×480 chat branch nodes** on the React Flow canvas with **message-anchored fork ports**, a **two-column History · Canvas shell** (transcript column removed), and **live API wiring** (SSE send/stream, fork create, merge-back). Depends on Phase 3/4 APIs plus Wave 0 backend addition (`fork_source_message_id` on branch list).

**In scope:** CAN5B-01 through CAN5B-12; PRD Q1–Q29; approved `05b-UI-SPEC.md`.

**Out of scope:** `include_ancestors` messages API (Q26-A); functional attach/emoji; avatars; freeform node drag; optimistic fork dashed edge; OAuth/login UI; new observability surfaces.

**Supersedes Phase 5 locks:** D-17–D-19 (three-column shell, compact nodes, transcript-as-chat-surface) — CEO/design re-open documented in PRD §7.
</domain>

<decisions>
## Implementation Decisions

### Area 1: Message prefetch & caching
- **D-01:** **Hybrid prefetch** — when a branch becomes active (or is in the ancestor chain of the active branch), eagerly fetch messages for that branch and every ancestor in the chain via TanStack Query (`useBranchMessageSegments`). **Do not** prefetch all branches in the thread on thread open.
- **D-02:** **Lazy load on first activation** for branches never visited — fetch that branch's own messages only when the user activates it or when it renders as an inactive node in the viewport for the first time (whichever comes first). Inactive nodes may show skeleton until loaded.
- **D-03:** **Cache invalidation** — invalidate branch messages + branch list on fork success, merge completion, and stream `done` (inherit Phase 5 D-21 pattern).

### Area 2: First-load activation & overview
- **D-04:** **Auto-activate root** (or `?branch=` from URL when present) on thread open — keep existing `HistoryRail` default (`branches[0]` when no branch param). Do **not** use overview-only mode with no active node.
- **D-05:** **Overview fitView on first thread load** — after branches resolve, call `fitView` on **all nodes** with padding `0.2` (PRD Q13). Active branch still has composer + SSE; user sees full topology first, then can drill into any node.
- **D-06:** **Invalid branch param** — if `?branch=` does not exist in thread, fall back to root/first branch (existing Phase 5 behavior).

### Area 3: fitView framing on navigation
- **D-07:** **Center target node** on single-click activation, fork-port jump, breadcrumb click, minimap click, and post-fork child activation — `fitView({ nodes: [targetNodeId], padding: 0.25, duration: FIT_VIEW_DURATION_MS })`.
- **D-08:** **Do not** special-case parent+child pair framing — dagre L→R spacing keeps nearby context visible; explicit dual-node framing adds layout edge cases without PRD requirement.
- **D-09:** **Post-fork** — after successful fork (D-06 from Phase 5), activate child **and** fitView child (same as D-07).

### Area 4: Scroll behavior in active node
- **D-10:** **Smart auto-scroll during SSE** — stick to bottom when user is within **100px** of the scroll bottom; if user scrolled up to read history, preserve position and show a subtle "new messages below" affordance is **out of scope v1** (no jump chip).
- **D-11:** **On branch switch** — reset scroll to bottom when activating a different branch (fresh reading context).
- **D-12:** **On send** — scroll to bottom immediately when user posts a message.

### Area 5: Cutover & module promotion
- **D-13:** **Staged dev waves** per PRD §8 (Wave 0 API → Wave 1 promote → Wave 2 shell → Wave 3 live chat → Wave 4 merge/polish → Wave 5 verify) — each wave mergeable to main behind normal dev flow.
- **D-14:** **User-facing cutover is atomic** — do not ship `/` with transcript column removed until `ChatBranchCanvas` + live SSE/fork in active node are integrated (Waves 1–3 complete). No feature flag for dual shell in v1.
- **D-15:** **Delete deprecated modules in Wave 4** — remove `branch-canvas.tsx`, `branch-node.tsx`, `transcript-panel.tsx` usage, `/ui-new` route, and `features/new-ui/**` in the same wave as merge polish (PRD Q28), not piecemeal across waves.
- **D-16:** **Promote path** — copy/adapt `features/new-ui/` → `features/canvas/chat/`; wire to live hooks; do not keep parallel production paths.

### Area 6: Inherited prefix & graph handles (PRD-locked, implementation notes)
- **D-17:** **Client-composed segments** via `buildBranchDisplaySegments()` + `useBranchMessageSegments` — requires `fork_source_message_id` from branch list (Wave 0).
- **D-18:** **Handle drift** — call `useUpdateNodeInternals(nodeId)` when message list scrolls, segments change, or fork ports appear (PRD risk + UI-SPEC).
- **D-19:** **Mobile active width** — dagre re-layout when active node width changes to `min(360px, calc(100vw − 32px))` on `<768px` only (PRD Q29).

### User directive
- **D-20:** User delegated all gray-area decisions to Claude's best judgment (2026-06-13 discuss-phase).

### Claude's Discretion
- Exact dagre `nodesep`/`ranksep` for 360×480 nodes (start from prototype `chat-graph-layout.ts` constants).
- Skeleton row count for inactive node loading state (default 3).
- Whether inactive viewport-triggered fetch uses IntersectionObserver vs activation-only (prefer activation-only if simpler; viewport lazy is optional optimization).
- Merge poll interval fine-tuning (inherit Phase 5 2s default).
- Depth-collapse chevron placement on chat node header (reuse Phase 5 pattern).

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Phase 5b planning
- `.planning/phases/05b-canvas-chat-node-integration/PRD.md` — Locked requirements Q1–Q29, success criteria, wave plan, file map
- `.planning/phases/05b-canvas-chat-node-integration/05b-UI-SPEC.md` — Approved UI design contract (tokens, copy, layout, a11y, motion)
- `.planning/ROADMAP.md` — Phase 5b goal, CAN5B-01..12, wave breakdown
- `.planning/REQUIREMENTS.md` — CAN5B acceptance text
- `.planning/PROJECT.md` — Core value, 5b backend gap, superseded Phase 5 locks
- `.planning/STATE.md` — Current milestone position

### Prior phase context (reuse, do not rewrite)
- `.planning/phases/05-canvas-ui-shell-topology-navigation/05-CONTEXT.md` — D-05..D-16 patterns (active branch, fork lock, merge poll, depth-collapse); D-17–D-19 superseded
- `.planning/phases/04-ai-streaming-context-merge-pipeline/04-CONTEXT.md` — SSE, merge queue semantics
- `.planning/phases/03-identity-ownership-branch-fork-api/03-CONTEXT.md` — Fork API, stream lock envelope

### Design & reference
- `DESIGN.md` — Tokens, typography, motion budgets
- `ref_docs/chat-threads.html` — Reference layout for multi-chat canvas
- `ref_docs/ui-reference-chat.png` — Visual reference for chat-in-node layout

### Prototype source (promote, then delete)
- `frontend/src/features/new-ui/SPEC.md` — Prototype grill-me decisions (superseded by PRD for production scope)
- `frontend/src/features/new-ui/chat-branch-node.tsx` — Node anatomy reference
- `frontend/src/features/new-ui/chat-canvas.tsx` — Canvas host reference
- `frontend/src/features/new-ui/lib/branch-display.ts` — Segment + fork handle logic
- `frontend/src/features/new-ui/lib/chat-graph-layout.ts` — Dagre 360×480 layout

### Production integration targets
- `frontend/src/features/canvas/app-shell.tsx` — Shell surgery (remove transcript)
- `frontend/src/features/canvas/hooks/use-active-branch.ts` — URL `?thread=&branch=`
- `frontend/src/features/canvas/hooks/use-message-stream.ts` — SSE on active branch
- `frontend/src/features/canvas/fork-button.tsx` — Fork affordance (D-09)
- `frontend/src/features/canvas/merge-back-control.tsx` — Merge in child header
- `frontend/src/features/canvas/transcript-panel.tsx` — Merge/DLQ patterns to lift (deprecated after Wave 4)

### Backend (Wave 0)
- `backend/app/schemas/branches.py` — Add `fork_source_message_id`
- `backend/app/persistence/graph_repository.py` — Join `fork_events` on list
- `backend/tests/test_api_read_routes.py` — Lineage on list coverage

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- `features/new-ui/` — Complete prototype: `ChatBranchCanvas`, `ChatBranchNode`, `branch-display.ts`, `chat-graph-layout.ts` (mock hooks → replace with live API)
- `features/canvas/hooks/use-active-branch.ts` — URL-synced `threadId` + `activeBranchId`
- `features/canvas/hooks/use-message-stream.ts` — SSE streaming for active branch
- `features/canvas/fork-button.tsx`, `merge-back-control.tsx`, `stream-lock-strip.tsx` — Drop into active/child chat node
- `features/canvas/branch-breadcrumbs.tsx` — Lift to canvas overlay strip
- `features/canvas/canvas-minimap.tsx` — Reuse click-to-jump
- `features/canvas/lib/depth-collapse.ts` — Apply to chat nodes (threshold 3)
- `#/components/ai-elements/message.tsx` — `MessageResponse` / Streamdown for assistant bubbles

### Established Patterns
- TanStack Query for threads, branches, messages; invalidate on fork/merge/stream done
- React Flow custom nodes with `onlyRenderVisibleElements`, `nodesDraggable={false}`, dagre L→R
- `ApiClientError` envelope for toasts (`409 STREAM_LOCK_ACTIVE`)
- `fitView` with `FIT_VIEW_DURATION_MS` (180ms; 0ms reduced motion)
- History rail defaults: latest thread, first branch when no `?branch=`

### Integration Points
- `frontend/src/routes/index.tsx` — Home route renders `CanvasHome` → `AppShell`; swap `BranchCanvas` for `ChatBranchCanvas` in canvas slot
- `frontend/src/lib/api-client.ts` — Add `fork_source_message_id` to `BranchSummary` after Wave 0
- `frontend/src/features/canvas/app-shell.tsx` — Remove transcript column, sheet, mobile transcript toggle; two-column grid
- New hook: `features/canvas/hooks/use-branch-message-segments.ts`

</code_context>

<specifics>
## Specific Ideas

- Prototype at `/ui-new` validated the hypothesis; production promotion is the sole 5b deliverable — no A/B or feature-flag dual shell.
- `fork_source_message_id` on branch list is the Wave 0 blocker — edges cannot wire to `fork-{messageId}` handles without it.
- Phase 5 `HistoryRail` branch-default logic (`branches[0]`) should carry forward unchanged for continuity.

</specifics>

<deferred>
## Deferred Ideas

- **Lazy-fetch via IntersectionObserver** for never-activated off-screen nodes — PRD risk table optional follow-up; v1 uses activation-triggered fetch only (D-02).
- **`include_ancestors` messages API** — deferred per PRD Q26-A; client composition is v1 path.
- **"New messages below" jump chip** during SSE when user scrolled up — out of scope v1 (D-10).
- **Functional attach/emoji** — decorative only per PRD Q15 / UI-SPEC.

</deferred>

---

*Phase: 5b-Canvas Chat Node Integration*
*Context gathered: 2026-06-13*
