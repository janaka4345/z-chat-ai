# Phase 5: Canvas UI — Shell, Topology, Navigation - Context

**Gathered:** 2026-06-03
**Status:** Ready for planning

<domain>
## Phase Boundary

Phase 5 delivers the user-facing product on top of the Phase 3/4 API: three-column responsive shell (History · Canvas · Transcript), infinite canvas with branch nodes and edges, viewport virtualization and depth-based collapse, minimap and breadcrumbs, send-only composer, SSE streaming in the transcript, fork affordances with stream-lock surfacing, and merge-back UX per the CEO Pass 2 state table (MRG-04).

**In scope:** CAN-01 through CAN-09, MRG-04.

**Out of scope:** OAuth/login UI, feature flag gate (REL-04, Phase 6), structured observability dashboards, planned learning-path overlay, attach/emoji/avatars, span-level fork, production Docker/deploy.
</domain>

<decisions>
## Implementation Decisions

### Area 1: Canvas engine & node layout
- **D-01:** Use **`@xyflow/react` (React Flow)** for the canvas — pan/zoom, edges, selection, and minimap plugin; custom node components styled to `DESIGN.md` tokens.
- **D-02:** **Auto layout only** on load/update — **left→right tree** via **dagre** (or `@xyflow/react` layout helper); **no freeform drag** in v1 (reduces orientation loss).
- **D-03:** **Viewport culling** — only mount nodes/edges intersecting the viewport (+ margin). **Depth-collapse** hides branches deeper than a default threshold (**depth 3**, named constant) by excluding them from the rendered graph until expanded; no “+N aggregate chip” nodes in v1.
- **D-04:** On **active branch change**, **animate pan+zoom** to center the active node (**150–220ms**, `ease-out` per `DESIGN.md`).

### Area 2: Active branch & re-entry (≤2 interactions)
- **D-05:** **Single source of truth** `activeBranchId` (React context or route search param — planner picks); **History row, canvas node click, minimap click, and breadcrumb segment** all read/write this state.
- **D-06:** After **successful fork**, **auto-switch** `activeBranchId` to the **new child** and center canvas (CEO journey step 2 — agency).
- **D-07:** **Minimap click-to-jump** sets active branch and centers viewport — counts as one interaction toward the ≤2-interaction re-entry criterion (second interaction = open History if needed, or dismiss sheet on mobile).
- **D-08:** **Breadcrumbs** show root→…→active path; **clicking any segment** switches `activeBranchId` and syncs History highlight + transcript.

### Area 3: Fork affordance & stream-lock UX
- **D-09:** **Fork control on assistant messages only** — icon button visible on **hover and keyboard focus** (not always-on chrome); respect API forkable roles (assistant/system).
- **D-10:** While **`is_streaming`** on active branch: fork control **disabled**; show **tooltip** (“Finish the current response before forking”) and a slim **“Response in progress”** strip above the composer.
- **D-11:** On **`409 STREAM_LOCK_ACTIVE`**, show **toast** using API envelope `message` + `details.hint` (map `code` from Phase 3 envelope).
- **D-12:** **No optimistic fork edge** in v1 — fork button shows **spinner** until API returns, then **refetch branch list / graph** and apply D-06.

### Area 4: Merge-back states (MRG-04)
- **D-13:** **“Merge back”** primary action in the **transcript header** when the active branch has a **parent** (hidden on root).
- **D-14:** On merge request: show **inline progress** (“Merging insights…”) in transcript; **poll** for completion every **2s** (invalidate messages on parent + merge queue status) until success, terminal failure, or user navigates away.
- **D-15:** **Success:** brief **success toast** + reload parent transcript so **merge block** (`kind: merge_block`) appears; optional **amber accent** cue on the block per `DESIGN.md` merge semantics.
- **D-16:** **Failure:** **inline error** with **retry countdown** when backend exposes attempt/backoff metadata; if event is in **DLQ**, show persistent **“Merge queued for retry”** banner until cleared or user dismisses (session-only dismiss ok).

### Area 5: Responsive shell (tablet band)
- **D-17:** **`<768px`:** History → **overlay drawer**; canvas **full width**; Transcript → **bottom sheet** (peek + expand, default peek for reading, dismissible for canvas work) per CEO Pass 7.
- **D-18:** **`768px–1023px`:** **Compressed three-column** when viewport **height ≥600px**; otherwise **same as mobile** (drawer + sheet).
- **D-19:** **`≥1024px`:** Full **three-column** shell per ASCII IA in `CEO-REVIEW.md` / `DESIGN.md`.
- **D-20:** Drawer and bottom sheet **trap focus** while open; **`Esc`** closes overlay and returns focus to the control that opened it (History launcher / transcript toggle).

### Cross-cutting client architecture
- **D-21:** **TanStack Query** for threads, branch lists, and per-branch messages; **invalidate** on fork, merge completion, and stream `done`.
- **D-22:** Streaming via **`fetch` + ReadableStream** on `POST /api/v1/branches/{id}/messages` (existing unified endpoint); append tokens to in-flight assistant bubble; **`aria-live="polite"`** on transcript region.
- **D-23:** Reuse **`#/components/ai-elements/message.tsx`** (Streamdown) for assistant rendering; user bubbles simpler (no Streamdown required for plain text v1).
- **D-24:** Composer **send-only**: **`Enter`** send, **`Shift+Enter`** newline, **`Esc`** dismiss overlays — per roadmap CAN-08.

### User directive
- **D-25:** User asked Claude to **apply recommended defaults** for all discuss-phase questions (Areas 1–5) without per-question back-and-forth.

### Claude's Discretion
- Exact dagre node spacing, edge routing, and minimap corner (default bottom-right).
- Whether `activeBranchId` lives in URL search params vs context-only (prefer URL if shareable deep-link is cheap).
- Poll backoff fine-tuning and merge banner copy tone (must stay within Pass 2 table semantics).
- Collapse/expand affordance on depth-hidden nodes (chevron vs double-click).

### Folded Todos
_(None.)_
</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Roadmap and requirements
- `.planning/ROADMAP.md` — Phase 5 goal, success criteria, CAN-01..09, MRG-04.
- `.planning/REQUIREMENTS.md` — CAN-01 through CAN-09, MRG-04 acceptance text.
- `.planning/PROJECT.md` — Core value (≤2 interaction re-entry), design constraints.

### Design locks (Pass 2 / Pass 7)
- `DESIGN.md` — Tokens, typography, motion budgets, layout approach.
- `CEO-REVIEW.md` — § Design plan review addendum: ASCII shell, **Pass 2 interaction state table**, Pass 6 responsive/a11y, Pass 7 locked breakpoints/composer/avatars.
- `ref_docs/chat-threads.html` — Token-aligned layout reference (structure, not copy deck).
- `ref_docs/ui-reference.png` — History rail + transcript + composer vocabulary.

### Prior phase context
- `.planning/phases/01-foundation-build-plumbing/01-CONTEXT.md` — Static shell placeholder scope; tokens/fonts baseline.
- `.planning/phases/01-foundation-build-plumbing/01-UI-SPEC.md` — Phase 1 typography/color/copy contracts extending into shell.
- `.planning/phases/03-identity-ownership-branch-fork-api/03-CONTEXT.md` — `X-User-Id`, error envelope, stream lock, fork idempotency.
- `.planning/phases/04-ai-streaming-context-merge-pipeline/04-CONTEXT.md` — SSE message endpoint, merge blocks, queue/DLQ semantics.

### Implementation anchors (live code)
- `frontend/src/lib/home-shell.tsx` — Existing three-region layout to evolve (not rewrite blindly).
- `frontend/src/lib/api-client.ts` — `apiFetch` + `X-User-Id` header wiring.
- `frontend/src/components/ai-elements/message.tsx` — Streamdown assistant rendering.
- `frontend/src/routes/index.tsx` — Home route entry; canvas app likely grows under `frontend/src/` feature modules.
- `backend/app/api/branches.py` — `list_thread_branches`, `fork`, `merge`, `stream_branch_messages`.
- `backend/app/api/threads.py` — Thread creation/list (for History rail).
- `backend/app/api/admin.py` — Merge queue DLQ listing (optional for DLQ banner wiring).
</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable assets
- `home-shell.tsx` — Three-column grid and landmark structure (`nav` History, `main` Canvas, `aside` Transcript); extend rather than replace.
- `api-client.ts` — Central `fetch` wrapper; extend for SSE stream reader, not parallel ad-hoc clients.
- `ai-elements/message.tsx` — Assistant markdown/streaming presentation; fork affordance attaches at message row level.
- `components/ui/*` — shadcn/base-nova primitives for drawer, sheet, toast, button, tooltip.

### Established patterns
- `#/` import alias, explicit `.ts`/`.tsx` extensions, `import type` per `verbatimModuleSyntax`.
- TanStack Query provider wired in router context (`integrations/tanstack-query/`).
- Phase 3 error envelope: `{ code, message, details }` — map directly to toast/tooltip copy.

### Integration points
- Replace/upgrade `Home` shell with responsive drawer/sheet behavior and live data.
- New canvas feature module (e.g. `frontend/src/features/canvas/` or `components/canvas/`) consuming branch list API.
- Transcript + composer wired to `POST /api/v1/branches/{branch_id}/messages` SSE.
- Merge UX calls `POST /api/v1/branches/{child_id}/merge` with `idempotency_key` (client-generated UUID).

### Constraints to preserve
- No avatars, attach, or emoji in composer (CEO Pass 7).
- Fork disabled while streaming (CEO + BRAN-03); must be obvious in UI.
- Render-count test for 100+ nodes required (roadmap criterion 3) — virtualization not optional.
</code_context>

<specifics>
## Specific Ideas

- User delegated all Area 1–5 choices to **recommended defaults** aligned with CEO Pass 2/7 and prior phase API contracts.
- Orientation-first: auto-layout + center-on-select + minimap/breadcrumb/History sync — supports core value of ≤2 interaction re-entry.

</specifics>

<deferred>
## Deferred Ideas

- **Freeform node drag** and persisted manual layout — future polish phase.
- **“+N branches” collapsed aggregate nodes** on canvas — nicer orientation UX, not required for v1 collapse semantics.
- **Optimistic fork edges (dashed)** — Pass 2 “partial” row; deferred for simpler idempotency handling.
- **Attachment / emoji composer** — explicitly out of scope per Pass 7.

</deferred>

---

*Phase: 05-Canvas UI — Shell, Topology, Navigation*
*Context gathered: 2026-06-03*
