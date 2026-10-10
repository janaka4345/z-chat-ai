---
phase: 5b
slug: canvas-chat-node-integration
status: approved
reviewed_at: 2026-06-13
shadcn_initialized: true
preset: base-nova
created: 2026-06-13
---

# Phase 5b — UI Design Contract

> Visual and interaction contract for **Canvas Chat Node Integration**. Promotes `/ui-new` prototype to production at `/`; supersedes Phase 5 three-column shell and compact branch cards. Sources: `PRD.md` (Q1–Q29), `05b-CONTEXT.md`, `DESIGN.md`, `05-UI-SPEC.md`, `frontend/src/features/new-ui/SPEC.md`, `frontend/src/features/new-ui/chat-branch-node.tsx`, `frontend/components.json`.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | shadcn (initialized) |
| Preset | `base-nova` via `frontend/components.json` (neutral base, cssVariables) |
| Component library | Base UI (`@base-ui/react`) — shadcn base-nova stack |
| Canvas engine | `@xyflow/react` — pan/zoom, message-anchored handles, minimap; custom `ChatBranchNode` only |
| Layout engine | `@dagrejs/dagre` — left→right tree; node box **360×480** (inactive desktop); `nodesDraggable={false}` |
| Icon library | Lucide (`lucide-react`) — fork, merge, send, paperclip, smile, chevrons, spinner |
| Font | **Manrope** body/UI; **Fraunces** node titles + empty-state headlines; **IBM Plex Mono** branch paths, fork labels, merge metadata (`font-variant-numeric: tabular-nums`) |

**Extend, do not replace:** Reuse Phase 5 `HistoryRail`, `BranchBreadcrumbs`, `ForkButton`, `MergeBackControl`, `StreamLockStrip`, `CanvasMinimap`, merge/DLQ patterns from `transcript-panel.tsx`. Replace `BranchNode` + `BranchCanvas` with `ChatBranchNode` + `ChatBranchCanvas`. Remove transcript column/sheet entirely.

---

## Spacing Scale

Declared values (multiples of **4**; extends `05-UI-SPEC.md`):

| Token | Value | Usage |
|-------|-------|-------|
| xs | 4px | Icon gaps inside fork port button; bubble internal padding baseline; hairline divider interior (no 2px token — use 1px border) |
| sm | 8px | History row padding; breadcrumb segment gaps; composer row icon gaps; fork picker item padding |
| md | 16px | Chat node message list horizontal padding; chat node header padding; panel padding (History); canvas overlay horizontal inset |
| lg | 24px | Column gutters at `≥1024px`; canvas field inset from shell chrome |
| xl | 32px | Minimap margin from canvas corner; mobile active-node horizontal padding (`100vw − 32px`) |
| 2xl | 48px | Empty-state vertical rhythm on canvas field |
| 3xl | 64px | Reserved for page-level canvas empty-state vertical padding |

**Phase 5b exceptions (locked):**

| Exception | Value | Usage |
|-----------|-------|-------|
| Touch target minimum | **44×44px** hit area | Send, merge, fork port, fork picker rows, History launcher, breadcrumb segments |
| History rail width (desktop) | **188–220px** | Unchanged from Phase 5 |
| Chat node width (inactive) | **360px** fixed | Desktop/tablet inactive nodes (PRD Q5) |
| Chat node height | **480px** fixed | All nodes; internal message list scrolls |
| Mobile active node width | **`calc(100vw − 32px)`** max | Active node only (PRD Q29); height cap **480px** |
| Viewport cull margin | **+120px** | Inherited from Phase 5 — `onlyRenderVisibleElements` |
| Fork port button | **24×24px** visual, **44×44px** hit area via padding | Teal circle on assistant bubble right edge |
| Breadcrumb overlay inset | **16px** top, **16px** horizontal | Inside canvas panel, above React Flow |

No odd-pixel layout grids outside documented exceptions.

---

## Typography

Four sizes, **two weights only** (400 and 600) — all UI and mono micro-type map to this scale:

| Role | Size | Weight | Line height | Face |
|------|------|--------|-------------|------|
| Label | 12px (0.75rem) | 600 | 1.4 | Manrope — History section title (uppercase `tracking-[0.06em]`), breadcrumb segments; IBM Plex Mono — fork micro-label `⤳ branched`, fork divider chip, fork picker `OPEN BRANCH` heading, path metadata, merge block metadata (differentiate via uppercase + tracking, not smaller sizes) |
| Body | 15px (0.9375rem) | 400 | 1.5 | Manrope — message bubbles, composer input, History rows, tooltips, stream lock strip |
| Heading | 18px (1.125rem) | 600 | 1.25 | Fraunces — **chat node header title** (truncate ellipsis); in-node empty-state heading |
| Display | 24px (1.5rem) | 600 | 1.2 | Fraunces — canvas field empty-state headline only |

**IBM Plex Mono (data layer — all 12px Label tier):**

| Role | Size | Weight | Differentiation |
|------|------|--------|-----------------|
| Path metadata | 12px | 400 | `tabular-nums`; node header branch path |
| Fork micro-label | 12px | 600 | `⤳ branched`; `tracking-tight` on fork-source bubble |
| Fork divider | 12px | 600 | `Continued from fork` chip; uppercase optional |
| Fork picker heading | 12px | 600 | `OPEN BRANCH`; uppercase + `tracking-[0.06em]` |
| Merge block metadata | 12px | 400 | `Merged from branch` + branch id snippet |

**Node title rule:** Fraunces **18px / 600** in chat node header only; bubble copy stays **15px Manrope**.

---

## Color

| Role | Light | Usage |
|------|-------|-------|
| Dominant (~60%) | `#F4F5F7` (Canvas field) | App background, React Flow background, composer input fill |
| Secondary (~30%) | `#FFFFFF` + border `#E2E5EA` | History rail, chat node cards, breadcrumb overlay strip, fork picker popover |
| Text primary | `#0F1419` | Headings, bubble copy, composer text |
| Text muted | `#5C6B7A` | History labels, placeholders, breadcrumb inactive, stream lock strip, inherited-prefix hint copy |
| Accent (~10%) | `#0D9488` | **Reserved for:** active node focus ring (2px + offset), active History row, **Send** button, active breadcrumb segment, minimap active node, fork ports/edges/handles, fork micro-label `⤳ branched`, keyboard `focus-visible` on primary actions |
| Accent hover | `#0F766E` | Send button hover, fork port hover fill `#F0FDFA` |
| Amber (sparse) | `#CA8A04` | **Reserved for:** merge-back block left border, merge progress/success secondary cue, DLQ/retry banner — **not** fork navigation |
| Danger | `#DC2626` | Inline errors, offline send block |
| Edge / idle handle | `#94A3B8` | Default React Flow edges at **2px**; target handle on node left |
| Inactive node | `opacity: 0.85` | Entire inactive chat node wrapper (PRD Q6); fork ports remain fully opaque interactive |

**Dark mode:** When `.dark` is active, use `DESIGN.md` dark tokens; reduce large accent fill saturation ~15%.

**Accent reserved for (explicit):** active node ring, active History row, Send CTA, active breadcrumb, minimap active fill, fork port circle + fork-source bubble border, `focus-visible` on fork/send/merge — **never** for static chrome borders, all History rows, user bubble stripe, or body text.

**60/30/10 check:** Canvas field dominates; white chat nodes + History rail are secondary; teal fork accents + amber merge cues together stay within ~10% perceived chroma.

---

## Copywriting Contract

All strings are implementation copy unless API returns `message` / `details.hint` (then API wins for errors). Inherit Phase 5 strings where surfaces unchanged; new strings marked **(5b)**.

### Primary CTAs

| Context | Copy |
|---------|------|
| Send (composer, active node) | Icon button with `aria-label="Send message"` — no visible text label; primary accent `#0D9488` |
| Merge back (child node header only) | **"Merge back"** — visible label + `GitMergeIcon`; hidden on root branch |
| New thread (History empty) | **"New thread"** |
| History empty secondary | **"Create a thread to map your first branch on the canvas."** |

### Empty states

| Surface | Heading | Body |
|---------|---------|------|
| History rail | **"No threads yet"** | **"Create a thread to map your first branch on the canvas."** + **New thread** CTA |
| Canvas graph (no branches) | **"Your branch map"** | **"Fork any assistant reply to explore a detour. Nodes appear here as you branch."** |
| Chat node message list **(5b)** | **"No messages yet"** | **"Send a message below to start this branch."** |
| Chat node loading **(5b)** | — | **"Loading messages…"** |

**Removed surfaces:** Transcript column/sheet empty states — do not render; chat empties live inside active node only.

### Stream lock & fork

| Element | Copy |
|---------|------|
| Stream strip (above composer, active node) | **"Response in progress"** — slim muted strip, full node width |
| Fork tooltip (enabled) | **"Fork this reply into a new branch"** |
| Fork tooltip (disabled, streaming) | **"Finish the current response before forking"** |
| Fork control `aria-label` | **"Fork this reply into a new branch"** |
| Fork port `aria-label` (single child) | **"Open branch from this reply"** |
| Fork port `aria-label` (multiple children) | **"Open branch from this reply ({n})"** — `{n}` = sibling count |
| Fork port micro-label (visual) | **"⤳ branched"** — monospace, bottom-right inside fork-source bubble |
| Fork child picker heading **(5b)** | **"Open branch"** — uppercase mono label |
| Fork child picker row | Branch title from API path/title (e.g. **"Fork A"**, **"Root"**) — no custom suffix |
| Inherited prefix divider **(5b)** | **"Continued from fork"** — centered between inherited and local messages |
| `409 STREAM_LOCK_ACTIVE` toast | API `message`; append `details.hint` when present (fallback: **"Wait for the assistant to finish, then try again."**) |

### Merge states (MRG-04 parity — child node header)

| State | Copy |
|-------|------|
| Inline progress | **"Merging insights…"** |
| Success toast | **"Merge complete"** — body: **"Insights were added to the parent thread."** |
| Failure inline | **"Merge didn't complete"** — body from API `message`; action: **"Try again"** when retry allowed |
| Retry countdown | **"Retrying in {n}s…"** when backend exposes backoff metadata |
| DLQ / persistent banner (node header or below) | **"Merge queued for retry"** — body: **"We'll keep trying in the background. You can keep working on other branches."** — dismiss **"Dismiss"** |
| Merge block label (in message list) | **"Merged from branch"** + mono branch id/path metadata |

### Error & network

| Element | Copy |
|---------|------|
| History fetch error | **"Couldn't load threads"** + **"Try again"** |
| Canvas topology error | **"Couldn't load branch map"** + **"Try again"** |
| Chat node messages fetch error **(5b)** | **"Couldn't load messages"** + **"Try again"** (inline in node body) |
| Send blocked (offline) | **"You're offline"** — **"Check your connection and send again."** |
| Rate limit | **"Slow down a moment"** — use API hint when provided |
| Fork generic error toast | **"Could not fork branch"** — or API `message` |
| Streaming placeholder (no tokens yet) | **"Assistant is responding…"** |

### Composer (active node only)

| Element | Copy |
|---------|------|
| Placeholder | **"Message this branch…"** |
| Attach button **(5b)** | `aria-label="Attach file (coming soon)"` — disabled, decorative, no tooltip required |
| Emoji button **(5b)** | `aria-label="Insert emoji (coming soon)"` — disabled, decorative |
| Send disabled (empty draft) | No toast; button `disabled` + reduced opacity |

### Destructive confirmation

**None in Phase 5b** — no delete-thread or delete-branch UI. Dismiss merge/DLQ banner is non-destructive (session-only).

---

## Component Inventory

Implement under `frontend/src/features/canvas/chat/` (promoted from `new-ui/`). Install missing shadcn primitives only if planner adds new surfaces.

| Component | Source | Responsibility |
|-----------|--------|----------------|
| `AppShell` / `AppShellLayout` | Evolve `app-shell.tsx` | **Two-column** grid History · Canvas; remove transcript column, sheet, mobile transcript toggle |
| `HistoryRail` | Reuse | Thread list; active thread highlight; unchanged copy |
| `HistoryDrawer` | shadcn **drawer** (existing) | `<768px` overlay; focus trap + Esc |
| `ChatBranchCanvas` | Promote `chat-canvas.tsx` | React Flow host; breadcrumb overlay slot; fitView; depth-collapse; minimap |
| `ChatBranchNode` | Promote `chat-branch-node.tsx` | 360×480 card: header, scroll messages, fork ports, composer, merge header slot |
| `ChatMessageBubble` | In node module | User/assistant bubbles; fork-source styling; `ForkButton` on assistant rows (hover/focus) |
| `ForkChildPicker` | In node module | Popover when port has multiple children; lists branch titles |
| `ForkDivider` | In node module | **"Continued from fork"** between inherited and local segments |
| `CanvasBreadcrumbOverlay` **(5b)** | Wrap `BranchBreadcrumbs` | Absolute strip top of canvas panel; semi-opaque `#FFFFFF` bar, border-bottom `#E2E5EA` |
| `CanvasMinimap` | Reuse `canvas-minimap.tsx` | Bottom-right; click-to-jump → active branch + fitView |
| `ForkButton` | Reuse | On assistant message rows inside active node; hidden on inherited prefix rows |
| `MergeBackControl` | Reuse | Child node header row when `parent_branch_id` present |
| `MergeProgress` / `MergeDlqBanner` | Reuse from transcript patterns | Below merge button in node header |
| `StreamLockStrip` | Reuse | Above composer in active node when streaming |
| `ComposerRow` **(5b)** | In node module | Text input + decorative attach/emoji + send; `Enter` send, `Shift+Enter` newline |
| `MessageResponse` | `#/components/ai-elements/message.tsx` | Streamdown for assistant bubbles (active + inherited) |
| `Button`, `Tooltip`, `Toaster` | Existing shadcn | CTAs, fork disabled reason, toasts |
| `useBranchMessageSegments` | New hook | TanStack Query ancestor chain + `buildBranchDisplaySegments()` |

**Deprecated after ship:** `BranchNode`, `BranchCanvas`, `TranscriptPanel`, `TranscriptSlot`, `/ui-new` route, `features/new-ui/**`.

**Not in v1:** Functional attach/emoji, avatars, freeform node drag, optimistic fork dashed edge.

---

## Layout & Responsive

Phase 5b **supersedes** three-column layout (PRD Q24). Transcript column and mobile bottom sheet are **removed**.

| Viewport | Layout |
|----------|--------|
| **`<768px`** | History → **overlay drawer** (launcher in top bar); canvas **full width**; **no transcript sheet** |
| **`768px–1023px`** | If **`min-height ≥ 600px`**: two-column **History ~188px · flex canvas**. Else **mobile** (drawer + full-width canvas) |
| **`≥1024px`** | Two-column: **History rail · Canvas hero** |

**Desktop grid (≥1024px):** `grid-cols-[minmax(188px,220px)_minmax(0,1fr)]`; gap **24px**; max shell width **1400px** centered; canvas unconstrained inside center cell.

**Canvas panel anatomy:**

```text
┌─────────────────────────────────────────────┐
│ [Breadcrumb overlay strip — BranchBreadcrumbs]│  ← z-20, pointer-events auto
├─────────────────────────────────────────────┤
│                                             │
│     React Flow field (#F4F5F7)              │
│     ChatBranchNode × N                      │
│                              [Minimap]      │  ← z-10 bottom-right
└─────────────────────────────────────────────┘
```

**Chat node anatomy (360×480 inactive):**

```text
┌──────────────────────────────────┐
│ Fraunces title + mono path       │  ← header; merge row here if child + active
├──────────────────────────────────┤
│ scroll: inherited msgs           │
│ ── Continued from fork ──         │
│ local msgs + fork ports          │
├──────────────────────────────────┤
│ [StreamLockStrip if streaming]   │
│ [input][📎][😊][Send]            │  ← composer; active only
└──────────────────────────────────┘
 ○ target handle (left)             ● fork handles (per assistant port, right)
```

**Mobile active node (PRD Q29):** When node is active on `<768px`, width **`min(360px, calc(100vw − 32px))`** expanding toward viewport; height **max 480px**; dagre layout uses active width for layout pass on mobile only.

**Z-index stack:** drawer backdrop `z-40`; drawer panel `z-50`; breadcrumb overlay `z-20` inside canvas; fork picker popover `z-30`; minimap `z-10`; toast `z-60`.

**Composer placement:** Pinned to bottom of **active chat node** only — not global shell footer.

---

## Interaction States

Single source of truth: **`activeBranchId`** + **`threadId`** via `useActiveBranch` (URL `?thread=&branch=`). All surfaces read/write the same ids.

| Feature | Loading | Empty | Error | Success | Partial / locked |
|---------|---------|-------|-------|---------|------------------|
| History rail | Skeleton rows (3) | § Copywriting | Inline error + retry | Rows populate; active thread semibold | — |
| Canvas graph | Ghost nodes on field | § Copywriting | Banner on field + retry | Live topology; chat nodes 360×480 | Depth-hidden branches collapsed (threshold **3**) |
| Chat node (active) | **"Loading messages…"** in body | § Copywriting in scroll area | Inline **"Couldn't load messages"** + retry | SSE streaming in bubble; scroll sticks to bottom on send | Stream lock disables fork + send |
| Chat node (inactive) | Same skeleton if never loaded | Read-only empty copy visible | Muted error if fetch failed | Muted **0.85** opacity; body `pointer-events-none` | **Fork ports `pointer-events-auto`** — port click navigates |
| Fork create (`ForkButton`) | Spinner on button | n/a | Toast from envelope | Child created → activate child + re-layout + fitView | Disabled + tooltip while streaming |
| Fork navigate (port) | — | n/a | — | Single child → jump; multi → open picker | Picker lists siblings by branch title |
| Merge back (child header) | **"Merging insights…"** | Hidden on root | Inline error + retry | Toast + optional navigate parent | DLQ banner per copy table |
| Composer | Send disabled while streaming | Placeholder dimmed when inactive | Offline banner above input | Message posted | Empty draft disables send |
| Active branch visual | — | — | — | **2px ring `#0D9488`** + `ring-offset-2 ring-offset-[#F4F5F7]` on node | fitView center **180ms** (`FIT_VIEW_DURATION_MS`; **0ms** if reduced motion) |
| Minimap | Hidden until ≥1 node | — | — | Click → jump + active sync | Active node fill teal |
| Breadcrumbs overlay | — | Single segment on root | — | Click segment → switch branch + fitView | Active segment teal + semibold |

**Activation flow:** Single click on node wrapper → set active branch + fitView that node (PRD Q4). Clicks on composer/fork port use `stopPropagation` / `nodrag nopan` so they do not re-trigger canvas pan.

**Initial viewport:** First thread load → `fitView` **all nodes** with padding **0.2** (overview first, PRD Q13).

**Keyboard:** `Enter` send, `Shift+Enter` newline in composer; `Esc` dismiss History drawer and fork picker; return focus to launcher.

**Depth collapse:** Default threshold **depth 3** (`CANVAS_COLLAPSE_DEPTH`); collapsed parents show chevron affordance on node header (reuse Phase 5 pattern).

**Handle drift mitigation:** Call `useUpdateNodeInternals(nodeId)` when message list scrolls, segments change, or fork ports appear (PRD risk table).

---

## Accessibility

| Requirement | Implementation |
|-------------|------------------|
| Landmarks | `nav` + `aria-label="History"`; `main` + `aria-label="Branch canvas"` — **no transcript landmark** |
| `aria-live` | `aria-live="polite"` on active node message scroll region during SSE append |
| Focus order (desktop) | History (first row or launcher) → breadcrumb overlay (if visible) → canvas (active node composer or first node) → merge control in active child header |
| Focus trap | History drawer traps focus while open; **Esc** closes and returns focus to launcher |
| Touch targets | ≥44px for send, merge, fork port, fork picker rows, drawer launcher, breadcrumb buttons |
| Contrast | Body text ≥4.5:1 on `#FFFFFF` / `#0F1419` |
| Fork control | `aria-label` per copy table; `aria-disabled="true"` when streaming; tooltip + `aria-describedby` |
| Fork port | Button role; descriptive `aria-label` with sibling count when >1 |
| Fork divider | `aria-label="Continued from fork"` on divider container |
| Merge button | `aria-busy="true"` during poll; progress in `aria-live` region |
| Minimap | `role="navigation"` + `aria-label="Branch minimap"` |
| Inactive node | Wrapper remains clickable for activation; inner body `pointer-events-none` except fork ports |
| Motion | `prefers-reduced-motion`: fitView duration **0**; instant pan |

---

## Motion

Per `DESIGN.md` — **minimal-functional**:

| Interaction | Duration | Easing |
|-------------|----------|--------|
| fitView to active node | **180ms** (`FIT_VIEW_DURATION_MS`) | `ease-out` — **0ms** when reduced motion |
| Node fade-in on graph load | **150–220ms** | `ease-out` |
| Inactive → active opacity | **150ms** | `ease-out` on ring appearance |
| Drawer open/close | **200ms** | enter `ease-out`, exit `ease-in` |
| Fork port hover | **100ms** | background `#F0FDFA` |
| Fork picker open | **150ms** | opacity + translateY 4px |
| Toast enter/exit | **150ms** | `ease-out` / `ease-in` |

**No** long node choreography, parallax, or decorative canvas motion.

---

## Visual Hierarchy

Ordered focal stack for Phase 5b canvas-primary shell:

1. **Primary focal:** **Active chat branch node** — largest interactive surface, teal focus ring, live composer, streaming content. User's eye lands here after any navigation action.
2. **Secondary:** **Canvas field + sibling nodes** — spatial topology context; inactive nodes muted 0.85 but legible; fork ports teal accents draw eye along detour paths.
3. **Tertiary:** **Breadcrumb overlay strip** — global path orientation above canvas; always visible when `segments.length > 0`; does not compete with active node (smaller type, top edge).
4. **Quaternary:** **History rail** — thread index; collapses to drawer on mobile.
5. **Quinary:** **Minimap + React Flow zoom controls** — corner navigation aids; minimap active node fill teal.

**Within active node:** Header title → message stream (assistant fork ports on right) → stream lock strip → composer send CTA (accent) is the bottom anchor.

**Fork vs merge color discipline:** Fork ports, edges from ports, and `⤳ branched` label use **teal `#0D9488` only**. Merge blocks and merge progress use **amber `#CA8A04` only**. Never swap.

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | `button`, `tooltip`, `drawer`, `sheet`, `separator`, `sonner` (existing) — **no new installs required** for 5b unless planner adds primitives | not required |
| `@ai-elements` | Reuse `#/components/ai-elements/message.tsx` (`MessageResponse`) — **no new registry installs** | N/A — pre-existing in repo |
| Third-party npm | `@xyflow/react`, `@dagrejs/dagre` | Not shadcn registry — pinned in `package.json` |

**Third-party shadcn registries:** None declared for Phase 5b. Only shadcn official + `@ai-elements` per `components.json`.

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS
- [x] Dimension 6 Registry Safety: PASS

**Approval:** approved 2026-06-13 (revision 1 — consolidated mono to 12px Label tier; spacing aligned to 4/8/16/24/32/48/64)
