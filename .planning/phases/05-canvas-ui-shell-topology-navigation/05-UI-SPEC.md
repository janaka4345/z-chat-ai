---
phase: 5
slug: canvas-ui-shell-topology-navigation
status: approved
reviewed_at: 2026-06-03
shadcn_initialized: true
preset: base-nova
created: 2026-06-03
---

# Phase 5 — UI Design Contract

> Visual and interaction contract for **Canvas UI — Shell, Topology, Navigation**. Consumes Phase 3/4 API; extends Phase 1 shell without contradicting it. Sources: `05-CONTEXT.md` D-01–D-25 (locked), `DESIGN.md`, `CEO-REVIEW.md` Pass 2/6/7, `01-UI-SPEC.md`, `REQUIREMENTS.md` CAN-01..09 + MRG-04, `ref_docs/chat-threads.html`, `ref_docs/ui-reference.png`.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | shadcn (initialized) |
| Preset | `base-nova` via `frontend/components.json` (neutral base, cssVariables) |
| Component library | Base UI (`@base-ui/react`) — shadcn base-nova stack |
| Canvas engine | `@xyflow/react` (React Flow) — pan/zoom, edges, minimap plugin; custom nodes only (D-01) |
| Layout engine | **dagre** (or `@xyflow/react` layout helper) — left→right tree, auto on load/update; **no freeform drag** (D-02) |
| Icon library | Lucide (`lucide-react`) — fork, merge, send, chevrons, close, spinner |
| Font | **Manrope** body/UI; **Fraunces** node titles + shell landmarks; **IBM Plex Mono** branch IDs, depths, timestamps (`font-variant-numeric: tabular-nums`) |

**Extend, do not replace:** Evolve `frontend/src/lib/home-shell.tsx` landmarks and token usage; wire live data via TanStack Query (D-21) and `api-client.ts` SSE reader (D-22).

---

## Spacing Scale

Declared values (multiples of **4**; extends `01-UI-SPEC.md`):

| Token | Value | Usage |
|-------|-------|-------|
| xs | 4px | Icon–label gap inside fork/merge icon buttons |
| sm | 8px | History row internal padding; breadcrumb segment gaps |
| lg | 16px | Panel padding (History, Transcript); composer vertical padding; canvas node inner padding |
| xl | 24px | Column gutters at `≥1024px`; transcript header block |
| 2xl | 32px | Canvas field inset from shell chrome; minimap margin from corner |
| 3xl | 48px | Empty-state vertical rhythm on canvas field |

**Phase 5 exceptions (locked):**

| Exception | Value | Usage |
|-----------|-------|-------|
| Touch target minimum | **44×44px** hit area | Fork, merge, send, History launcher, transcript sheet toggle (CEO Pass 6) |
| History rail width (desktop) | **188–220px** | Align with `ref_docs/chat-threads.html` `--sidebar-w: 188px`; max 220px at `≥1024px` |
| Transcript column width (desktop) | **min 280px, max 360px** | Readable bubble column without stealing canvas hero |
| Viewport cull margin | **+120px** beyond visible bounds | Mount nodes/edges intersecting viewport + margin (D-03) |
| Hairline chip offset | **2px** | Inherited from `DESIGN.md` 2xs token — chip interior only; compose as 4+4 when stacking |

No odd-pixel layout grids outside documented exceptions.

---

## Typography

Four sizes, **two weights only** (400 and 600) — extends Phase 1 contract:

| Role | Size | Weight | Line height | Face |
|------|------|--------|-------------|------|
| Label | 12px (0.75rem) | 600 | 1.4 | Manrope — History section title (uppercase tracking `0.06em`), breadcrumb segments, metadata chips |
| Body | 15px (0.9375rem) | 400 | 1.5 | Manrope — transcript bubbles, composer, History row labels, tooltips |
| Heading | 18px (1.125rem) | 600 | 1.25 | Manrope — transcript header, merge banner title |
| Display | 24px (1.5rem) | 600 | 1.2 | Fraunces — canvas node titles (truncate with ellipsis), shell region titles when visible |

**IBM Plex Mono:** **15px / 400** with `tabular-nums` for `branch_id` snippets, depth indicator, merge block metadata line — same px size as body; family distinguishes data layer (per Phase 1 pattern).

**Node title rule:** Fraunces display size applies to **node card title only**; body copy inside nodes uses 15px Manrope max two lines then ellipsis.

---

## Color

| Role | Light | Usage |
|------|-------|-------|
| Dominant (~60%) | `#F4F5F7` (Canvas field) | App background, React Flow background, off-panel gutters |
| Secondary (~30%) | `#FFFFFF` + border `#E2E5EA` | History rail, transcript panel, node cards, drawer/sheet surfaces |
| Text primary | `#0F1419` | Headings, bubble primary copy |
| Text muted | `#5C6B7A` | History row labels, hints, placeholder, breadcrumb inactive segments |
| Accent (~10%) | `#0D9488` | **Reserved for:** active branch focus ring (2px ring + 8% fill), active History row border, primary **Send** button, breadcrumb active segment, minimap active node highlight, keyboard focus-visible rings on primary actions |
| Accent hover | `#0F766E` | Hover on accent-controlled interactives only |
| Amber (sparse) | `#CA8A04` | **Reserved for:** merge-back block left border or label chip, merge progress/success secondary cue, DLQ/retry banner accent — **not** navigation default |
| Danger | `#DC2626` | Inline merge failure, destructive-adjacent errors, offline send block |
| Edge / node idle border | `#E2E5EA` | Default node outline; edges `#94A3B8` at 2px (ref arrow color) |

**Dark mode:** When `.dark` is active, use `DESIGN.md` dark tokens (`#12151A` field, `#1A1F26` surface, `#14B8A6` accent); reduce large accent fill saturation ~15%.

**Accent reserved for (explicit):** active branch ring, active History row, Send CTA, active breadcrumb, minimap active node, `focus-visible` on fork/merge/send — **never** for static chrome borders, all History rows, or body text.

**60/30/10 check:** Canvas field dominates viewport; white panels are secondary; teal + amber together stay within ~10% perceived chroma (amber only on merge semantics).

---

## Copywriting Contract

All strings are implementation copy unless API returns `message` / `details.hint` (then API wins for errors).

### Primary CTAs

| Context | Copy |
|---------|------|
| Send (composer) | **"Send"** — icon+label or icon with `aria-label="Send message"`; single primary accent control |
| Merge back (transcript header, child branch only) | **"Merge back"** |
| New thread / branch (History empty) | **"New thread"** |
| History empty secondary | **"Start a deep-dive from the canvas or open an existing thread."** |

### Empty states (Pass 2 table)

| Surface | Heading | Body |
|---------|---------|------|
| History rail | **"No threads yet"** | **"Create a thread to map your first branch on the canvas."** + **New thread** CTA |
| Canvas graph | **"Your branch map"** | **"Fork any assistant reply to explore a detour. Nodes appear here as you branch."** |
| Transcript | **"No messages yet"** | **"Send a message below to start this branch."** |
| Transcript (starter, optional) | — | Up to 3 starter chips max: **"Explain this topic"**, **"Give me a learning path"**, **"Summarize where I left off"** — plain text sends on click |

### Stream lock & fork (D-09–D-12)

| Element | Copy |
|---------|------|
| Fork tooltip (disabled, streaming) | **"Finish the current response before forking"** |
| Stream strip (above composer) | **"Response in progress"** — slim muted strip, full width of transcript column |
| Fork control `aria-label` | **"Fork this reply into a new branch"** |
| `409 STREAM_LOCK_ACTIVE` toast | Use API `message`; append `details.hint` when present (fallback hint: **"Wait for the assistant to finish, then try again."**) |

### Merge states (MRG-04 / Pass 2 / D-13–D-16)

| State | Copy |
|-------|------|
| Inline progress | **"Merging insights…"** |
| Success toast | **"Merge complete"** — body: **"Insights were added to the parent thread."** |
| Failure inline | **"Merge didn't complete"** — body from API `message`; action: **"Try again"** when retry allowed |
| Retry countdown | **"Retrying in {n}s…"** when backend exposes backoff metadata |
| DLQ / persistent banner | **"Merge queued for retry"** — body: **"We'll keep trying in the background. You can keep working on other branches."** — session dismiss **"Dismiss"** |
| Merge block label (in transcript) | **"Merged from branch"** + mono `{source_branch_id}` / path metadata |

### Error & network

| Element | Copy |
|---------|------|
| History fetch error | **"Couldn't load threads"** + **"Try again"** |
| Canvas topology error | **"Couldn't load branch map"** + **"Try again"** |
| Transcript fetch error | **"Couldn't load messages"** + **"Try again"** |
| Send blocked (offline) | **"You're offline"** — **"Check your connection and send again."** |
| Rate limit (partial) | **"Slow down a moment"** — use API hint when provided |
| Env misconfiguration | Inherit Phase 1: **"Configuration problem"** + `.env` / `env.ts` path |

### Composer (CAN-08 / Pass 7)

| Element | Copy |
|---------|------|
| Placeholder | **"Message this branch…"** |
| No attach/emoji/avatars | Do not render attachment or emoji controls; no avatar chips |

### Destructive confirmation

**None in Phase 5** — no delete-thread or delete-branch UI. Dismiss merge/DLQ banner is non-destructive (session-only).

---

## Component Inventory

Implement under `frontend/src/features/canvas/` (or `components/canvas/`) unless planner pins paths. Install missing shadcn primitives via `pnpm dlx shadcn@latest add <name>` before use.

| Component | Source | Responsibility |
|-----------|--------|----------------|
| `AppShell` / `HomeShell` | Evolve `home-shell.tsx` | Three-region grid; responsive drawer/sheet; landmarks |
| `HistoryRail` | New | Thread list rows; active highlight syncs `activeBranchId`; skeleton + empty + error |
| `HistoryDrawer` | shadcn **drawer** (install) | `<768px` and tablet-fallback overlay; focus trap + Esc (D-20) |
| `BranchCanvas` | `@xyflow/react` | Graph host, viewport cull, depth-collapse filter (threshold **3**, named constant) |
| `BranchNode` | Custom React Flow node | Fraunces title, mono id/depth, active ring `#0D9488`, click → set active |
| `BranchEdge` | React Flow default styled | Parent→child L→R; 2px `#94A3B8` |
| `CanvasMinimap` | `@xyflow/react` **MiniMap** | Bottom-right default; click-to-jump → active branch + center (D-07) |
| `BranchBreadcrumbs` | New | Root→…→active; segment click → `activeBranchId` (D-08) |
| `TranscriptPanel` | New + `aside` landmark | Scroll region; `aria-live="polite"` wrapper |
| `TranscriptHeader` | New | Breadcrumbs + **Merge back** when `parent_id` present (D-13) |
| `MessageList` | Compose `ai-elements/message.tsx` | User bubbles simple; assistant Streamdown; fork affordance on assistant rows |
| `ForkButton` | New (icon button) | Visible on **hover + focus** only; spinner while API pending (D-12); disabled when streaming |
| `MergeBlock` | New | Renders `kind: merge_block`; amber left border `#CA8A04` |
| `MergeProgress` | Inline in transcript | Poll every **2s** (D-14) |
| `MergeDlqBanner` | New | Persistent until dismiss or cleared |
| `Composer` | shadcn **textarea** + **button** | Send-only; Enter send / Shift+Enter newline |
| `StreamLockStrip` | New | Above composer when `is_streaming` (D-10) |
| `TranscriptSheet` | shadcn **sheet** (install) | Mobile bottom sheet peek + expand; dismissible for canvas work |
| `Toaster` | shadcn **sonner** or toast (install) | Fork 409, merge success, fetch errors |
| `Tooltip` | Existing `#/components/ui/tooltip.tsx` | Fork disabled reason |
| `Button` | Existing `#/components/ui/button.tsx` | Send, merge, retry, CTAs |
| `QueryBoundary` | TanStack Query | Loading/error per surface per Pass 2 table |

**Not in v1:** optimistic fork dashed edge, `+N` aggregate collapse chips, freeform drag handles, avatars, attach, emoji.

---

## Layout & Responsive

Locked breakpoints (D-17–D-19, CEO Pass 7) — do not reopen.

| Viewport | Layout |
|----------|--------|
| **`<768px`** | History → **overlay drawer** (launcher in top bar); canvas **full width**; Transcript → **bottom sheet** default **peek** (~40vh) for reading, expandable to ~85vh, dismissible for canvas focus |
| **`768px–1023px`** | If **`min-height ≥ 600px`**: compressed three-column (History ~188px · flex canvas · transcript 280–320px). Else **same as mobile** (drawer + sheet) |
| **`≥1024px`** | Full three-column per CEO ASCII: History rail · Canvas hero · Transcript column; composer pinned to transcript column bottom |

**Desktop grid (≥1024px):** `grid-cols-[minmax(188px,220px)_minmax(0,1fr)_minmax(280px,360px)]`; gap **24px**; max shell width **1400px** centered optional; canvas unconstrained inside center cell.

**Z-index stack:** drawer/sheet backdrop `z-40`; drawer/sheet panel `z-50`; minimap `z-10` inside canvas; toast `z-60`.

**Composer placement:** Fixed to bottom of transcript column (not global full-width bar on desktop); on mobile sheet, composer inside sheet footer.

---

## Interaction States

Single source of truth: **`activeBranchId`** (React context; URL search param if planner chooses deep-link) — D-05. All surfaces read/write the same id.

| Feature | Loading | Empty | Error | Success | Partial / locked |
|---------|---------|-------|-------|---------|------------------|
| History rail | Skeleton rows (3) | § Copywriting | Inline error + retry | Rows populate; active row teal border | Bottom pagination spinner if paged |
| Canvas graph | Ghost nodes + subtle shimmer on field | Onboarding copy on field | Banner on canvas + retry | Live topology; incremental node fade-in **150–220ms** | Depth-hidden branches excluded until expand affordance (chevron on parent — discretion) |
| Transcript | Bubble skeletons (2) | § Copywriting | Send blocked + reason banner | Streaming cursor in assistant bubble | Truncated-branch banner if API signals (when applicable) |
| Fork action | Icon **spinner** on button | n/a | Toast from envelope | Child created → **auto-switch** active to child + center canvas (D-06) | **No optimistic edge** (D-12); disabled + tooltip while streaming |
| Merge back | **"Merging insights…"** inline | n/a (hidden on root) | Inline error + retry countdown | Toast + parent transcript reload showing merge block | DLQ banner per copy table |
| Composer | Send disabled while streaming | Dim placeholder | Offline banner | Message posted | Rate-limit hint text |
| Active branch | — | — | — | **2px ring `#0D9488`**, `box-shadow: 0 0 0 2px rgba(13,148,136,0.2)` on node + History row | Pan/zoom center active node **150–220ms ease-out** (D-04) |
| Minimap | — | Hidden until ≥1 node | — | Click node → jump + active sync (D-07) | Active node fill teal |
| Breadcrumbs | — | Single segment on root | — | Click segment → switch branch (D-08) | Active segment `font-semibold` + accent underline |

**Keyboard:** `Enter` send, `Shift+Enter` newline, `Esc` dismiss drawer/sheet and return focus to opener (D-20, D-24).

**Depth collapse:** Default threshold **depth 3** (`CANVAS_COLLAPSE_DEPTH` constant); deeper branches omitted from render until user expands via parent affordance (chevron or double-click — implementer choice per discretion).

---

## Accessibility

| Requirement | Implementation |
|-------------|------------------|
| Landmarks | `nav` + `aria-label="History"`; `main` + `aria-label="Branch canvas"`; `aside` + `aria-label="Transcript"` (`complementary` acceptable if `aside` used) |
| `aria-live` | `aria-live="polite"` on transcript message region during SSE append (D-22) |
| Focus order (desktop) | History (first interactive row or launcher) → canvas (active node or first node) → transcript scroll → composer → merge/fork in transcript order |
| Focus trap | History drawer + transcript sheet trap focus while open; **Esc** closes and returns focus to launcher/toggle |
| Touch targets | ≥44px for fork, merge, send, drawer launcher, sheet handle |
| Contrast | Body text ≥4.5:1 on `#FFFFFF` / `#0F1419` per Pass 6 |
| Fork control | `aria-label` per copy table; `aria-disabled="true"` when streaming; describe reason via `Tooltip` + `aria-describedby` |
| Merge button | `aria-busy="true"` during poll; progress text in `aria-live` region |
| Minimap | Treat as navigation: `role="navigation"` + `aria-label="Branch minimap"`; nodes keyboard-focusable where React Flow allows |
| Motion | Respect `prefers-reduced-motion`: instant pan or ≤50ms when reduced |

---

## Motion

Per `DESIGN.md` — **minimal-functional**:

| Interaction | Duration | Easing |
|-------------|----------|--------|
| Pan/zoom to active node | **150–220ms** | `ease-out` (D-04) |
| Node fade-in on graph load | **150–220ms** | `ease-out` |
| Drawer/sheet open/close | **200ms** | enter `ease-out`, exit `ease-in` |
| Hover/focus on fork | **100ms** | opacity/background |
| Toast enter/exit | **150ms** | `ease-out` / `ease-in` |
| Micro feedback (button press) | **50–100ms** | `ease-out` |

**No** long node choreography, parallax, or decorative canvas motion.

---

## Visual Hierarchy (Dimension 2)

1. **Focal:** Canvas field + active branch node (teal ring, largest area).
2. **Secondary:** Transcript column (current branch conversation).
3. **Tertiary:** History rail (orientation index).
4. **Quaternary:** Minimap, breadcrumbs, merge/DLQ banners.

Icon-only controls must have `aria-label` or paired visible text (Send may be icon-only with label for a11y).

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | `button`, `tooltip`, `separator` (existing); **install** `drawer`, `sheet`, `sonner` or `toast`, `textarea` as needed | not required |
| `@ai-elements` | Reuse existing `#/components/ai-elements/message.tsx` only — **no new registry installs** this phase without separate vetting run | N/A — pre-existing |
| Third-party npm | `@xyflow/react`, `dagre` | Not shadcn registry — pin versions in `package.json`; no `shadcn view` gate |

**Third-party shadcn blocks:** None declared for Phase 5.

---

## Checker Sign-Off

- [ ] Dimension 1 Copywriting: PASS
- [ ] Dimension 2 Visuals: PASS
- [ ] Dimension 3 Color: PASS
- [ ] Dimension 4 Typography: PASS
- [ ] Dimension 5 Spacing: PASS
- [ ] Dimension 6 Registry Safety: PASS

**Approval:** pending (draft 2026-06-03)

---

## UI-SPEC COMPLETE
