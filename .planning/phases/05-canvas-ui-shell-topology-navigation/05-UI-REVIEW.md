# Phase 5 — UI Review

**Audited:** 2026-06-05 (re-audit with live screenshots)
**Baseline:** `05-UI-SPEC.md` (approved 2026-06-03) + `DESIGN.md`
**Screenshots:** captured — `.planning/ui-reviews/05-20260605-091144/` (desktop, tablet, mobile, mobile-with-data)

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 2/4 | Core CTAs match spec; transcript fetch error, offline send, and several non-contract strings remain |
| 2. Visuals | 2/4 | Desktop/tablet hierarchy works; mobile canvas renders blank (React Flow height 0); duplicate transcript headings |
| 3. Color | 2/4 | Correct light-mode hex values inline; hardcoded colors bypass tokens; canvas field boxed in white card weakens 60/30/10 |
| 4. Typography | 3/4 | Fraunces/Manrope/IBM Plex Mono wired; undeclared 13px tier; duplicate region titles |
| 5. Spacing | 2/4 | Fork `icon-sm` (28px) violates 44×44px exception; arbitrary min-heights; canvas inset below 2xl |
| 6. Experience Design | 1/4 | Mobile canvas unusable (confirmed); transcript `isError` never surfaced; branch-list errors swallowed; sheet peek missing |

**Overall: 12/24**

---

## Top 3 Priority Fixes

1. **Fix mobile canvas zero-height React Flow** — At 375×812, `.react-flow` reports `height: 0` while parent `[data-testid="branch-canvas"]` is 280px tall; console warns `[React Flow]: The parent container needs a width and a height`. Mobile users see an empty white card with no topology — set explicit `height: 100%` chain from `AppShellLayout` mobile flex column through `BranchCanvas` wrapper (`app-shell.tsx`, `branch-canvas.tsx`).

2. **Wire transcript fetch error UI** — `useMessageStream` exposes `isError` and `refetchMessages` but `TranscriptSlot` never passes them to `TranscriptPanel`. Failed `GET /messages` leaves users with perpetual **"Loading messages…"** or empty list — render UI-SPEC copy **"Couldn't load messages"** + **"Try again"** (`app-shell.tsx`, `transcript-panel.tsx`).

3. **Enforce 44×44px fork touch target** — `ForkButton` uses `size="icon-sm"` (`size-7` = 28px per `button.tsx`). Fails CEO Pass 6 and UI-SPEC touch-target exception; critical on mobile transcript sheet — add `className="min-h-11 min-w-11"` (`fork-button.tsx`).

---

## Screenshot Evidence

| Viewport | File | Observations |
|----------|------|--------------|
| 1440×900 desktop | `desktop.png` | Three-column grid renders; teal active node ring + History row highlight; dot-grid canvas field; duplicate **Transcript** / **Branch transcript** headings; minimap present |
| 768×1024 tablet | `tablet.png` | Compressed three-column per D-18; same visual hierarchy as desktop; transcript scrollbar visible |
| 375×812 mobile (no URL params) | `mobile.png` | Drawer/sheet toolbar only; empty canvas card — expected empty state |
| 375×812 mobile (thread+branch loaded) | `mobile-with-data.png` | **Canvas blank** — React Flow viewport height 0 despite 1 DOM node; console React Flow #004 warning ×3 |

**Automated check (mobile):** `document.querySelector('.react-flow').getBoundingClientRect().height === 0` while `[data-testid="branch-canvas"]` height === 280.

**Automated check (desktop):** React Flow height > 0; minimap element present; 1 branch node visible.

---

## Detailed Findings

### Pillar 1: Copywriting (2/4)

**BLOCKER-adjacent — Transcript fetch error copy missing**  
`use-message-stream.ts` lines 127–128 expose `isError` / `refetchMessages`. UI-SPEC requires **"Couldn't load messages"** + **"Try again"**. Grep confirms zero matches for `Couldn't load messages` in `frontend/src/`. `transcript-panel.tsx` line 146 only shows **"Loading messages…"** during `isLoading`.

**WARNING — Offline send copy not implemented**  
UI-SPEC Error & network table requires **"You're offline"** / **"Check your connection and send again."** No `navigator.onLine` handling in `composer.tsx` or `use-message-stream.ts`.

**WARNING — Non-spec loading / placeholder strings**  
- `branch-canvas.tsx` line 112: **"Loading branch map…"** (spec: ghost nodes + field shimmer)  
- `transcript-panel.tsx` line 192: **"Assistant is responding…"** (not in contract)  
- `app-shell.tsx` line 232: **"Select a thread to view the transcript."** (not in contract)  
- Duplicate region titles: aside **"Transcript"** (`app-shell.tsx` line 117) + header **"Branch transcript"** (`transcript-panel.tsx` line 230) — visible in desktop/tablet screenshots

**WARNING — History secondary empty copy diverges**  
`history-rail.tsx` line 125 uses **"Create a thread to map your first branch on the canvas."** instead of spec secondary **"Start a deep-dive from the canvas or open an existing thread."**

**PASS — Primary CTAs and merge/fork copy match**  
Verified in code: **Send**, **Merge back**, **New thread**, **No threads yet**, **Your branch map**, canvas empty body, **Response in progress**, fork tooltip/aria-label, merge progress/success/failure/DLQ copy, **Merged from branch**, fork 409 fallback hint.

---

### Pillar 2: Visuals (2/4)

**BLOCKER — Mobile canvas visually blank**  
Screenshot `mobile-with-data.png` shows empty white card. React Flow parent height 0 on mobile; desktop/tablet screenshots show node + dot grid correctly. Breaks focal hierarchy (UI-SPEC Dimension 2: canvas + active node is primary focal point).

**WARNING — Duplicate transcript headings dilute hierarchy**  
Desktop screenshot shows Fraunces **Transcript** (24px shell chrome) immediately above sans **Branch transcript** (18px panel header). Competing headings at same scroll position.

**WARNING — Canvas `<main>` missing landmark label**  
`app-shell.tsx` lines 98–107: `<main>` has no `aria-label="Branch canvas"` per UI-SPEC Accessibility table.

**WARNING — Minimap not exposed as navigation landmark**  
`canvas-minimap.tsx` renders `MiniMap` without wrapper `role="navigation"` or `aria-label="Branch minimap"`. Minimap visible on desktop (automated check) but inaccessible to screen readers.

**WARNING — Loading visuals don't match interaction state table**  
| Surface | Spec | Built |
|---------|------|-------|
| History rail | Skeleton rows (3) | ✅ `HistorySkeleton` pulse rows |
| Canvas graph | Ghost nodes + field shimmer | ❌ Plain text only |
| Transcript | Bubble skeletons (2) | ❌ Plain text only |

**WARNING — Breadcrumb active segment missing accent underline**  
`branch-breadcrumbs.tsx` line 46: active segment gets teal text only; no `underline` / `decoration-[#0D9488]` per UI-SPEC Interaction States.

**WARNING — Canvas field dominance weakened**  
Screenshots show canvas `#F4F5F7` dot grid nested inside white `shellSurface` card with border + shadow (`app-shell.tsx` line 90). Secondary white chrome competes with intended ~60% field dominance.

**PASS — Icon-only controls labeled**  
History launcher, transcript toggle, Send, Merge back, expand chevron, fork include `aria-label` or visible text.

---

### Pillar 3: Color (2/4)

**WARNING — Hardcoded hex bypasses design tokens**  
14 canvas feature `.tsx` files contain 40+ inline `#[0-9A-F]{6}` classes (`history-rail.tsx`, `branch-node.tsx`, `composer.tsx`, etc.) instead of `styles.css` CSS variables (`--accent-teal`, `primary`, `border`). Values match `DESIGN.md` light mode but prevent theme switching.

**WARNING — No dark-mode token usage in canvas features**  
UI-SPEC requires `.dark` tokens (`#12151A` field, `#14B8A6` accent). All canvas components hardcode light palette.

**WARNING — 60/30/10 distribution weakened visually**  
Screenshot confirms white bordered cards for all three regions on grey shell; teal accent otherwise disciplined (Send, active ring, active History row, breadcrumb active, minimap selection).

**PASS — Amber reserved for merge semantics**  
`merge-block.tsx`, `merge-dlq-banner.tsx`, `merge-progress.tsx` use `#CA8A04` only on merge surfaces.

**PASS — Edge/node idle colors**  
Handles `#94A3B8`; borders `#E2E5EA`; minimap idle `#94A3B8` — matches spec.

**Note:** Zero `text-primary` / `bg-primary` usage in canvas features — accent applied via raw hex instead of token aliases.

---

### Pillar 4: Typography (3/4)

**PASS — Font families match contract**  
`styles.css` maps Manrope/Fraunces/IBM Plex Mono. Components use `font-sans`, `font-serif`, `font-mono` with `tabular-nums` on data lines. Screenshot confirms Fraunces on node title **Branch root**.

**PASS — Declared size roles mostly respected**  
| Role | Spec | Implementation |
|------|------|----------------|
| Label 12px / 600 | History section, breadcrumbs | `text-xs` / `text-[12px]` + `font-semibold` + `tracking-[0.06em]` |
| Body 15px / 400 | Bubbles, composer, rows | `text-[15px] font-normal` |
| Heading 18px / 600 | Transcript header, merge banners | `text-[18px] font-semibold` |
| Display 24px / 600 | Node titles | `font-serif text-[24px] font-semibold` |

**WARNING — Undeclared 13px size tier**  
`stream-lock-strip.tsx` line 8; `transcript-panel.tsx` lines 124, 133 use `text-[13px]`. UI-SPEC allows four sizes only (12 / 15 / 18 / 24).

**WARNING — Two-weight rule held**  
Only `font-normal` (400) and `font-semibold` (600) in canvas features.

---

### Pillar 5: Spacing (2/4)

**BLOCKER — Fork touch target (44×44px exception violated)**  
`fork-button.tsx` line 87: `size="icon-sm"` → 28×28px (`button.tsx` lines 31–32). Merge back, Send, History launcher, expand chevron correctly use `min-h-11`.

**WARNING — Canvas field inset below 2xl (32px) spec**  
Canvas `main` uses `p-6` (24px) inside outer `px-6 py-8` (`app-shell.tsx` lines 102, 187). UI-SPEC: **2xl 32px** canvas field inset from shell chrome.

**WARNING — Arbitrary layout dimensions**  
Non-scale values: `min-h-[320px]`, `min-h-[280px]`, `min-h-[72px]`, `w-[220px]` nodes, `max-w-[1400px]`. Documented exceptions (history 188–220px, transcript 280–360px) met; node width and min-heights are not.

**PASS — Desktop grid and gutters**  
`lg:grid-cols-[minmax(188px,220px)_minmax(0,1fr)_minmax(280px,360px)] lg:gap-6` matches ≥1024px spec. Minimap `!m-8` = 32px margin.

**PASS — Panel padding**  
Shell cards `p-4` (16px = lg token); node inner `px-4 py-3`.

---

### Pillar 6: Experience Design (1/4)

**BLOCKER — Mobile canvas unusable**  
React Flow height 0 at 375px viewport (screenshot + console warning + DOM measurement). Mobile users cannot see branch topology — core product surface broken on primary breakpoint band.

**BLOCKER — Transcript error state not surfaced**  
`isError` from `useMessageStream` never consumed in UI. No recovery from failed message fetch.

**WARNING — Branch list errors silently dropped**  
`history-rail.tsx` lines 214–215: `BranchList` returns `null` on `branchesQuery.isError` — no inline error or retry.

**WARNING — Mobile transcript sheet missing default peek**  
UI-SPEC `<768px`: bottom sheet default **peek ~40vh**. `SheetContent` only sets `max-h-[85vh]` (`app-shell.tsx` line 163); no initial peek height.

**WARNING — Offline and rate-limit UX absent**  
No navigator.onLine handling; no **"Slow down a moment"** rate-limit copy.

**WARNING — Fork streaming accessibility gap**  
Fork sets `disabled` when streaming but not `aria-disabled="true"` with `aria-describedby` linking to tooltip per UI-SPEC Accessibility table.

**PASS — Merge-back state machine**  
Progress, failure inline + countdown, DLQ banner with dismiss, success toast, parent navigation, poll cleared on branch change — matches MRG-04 / D-14–D-16.

**PASS — Stream lock and fork 409**  
`StreamLockStrip`, disabled fork + tooltip, `STREAM_LOCK_ACTIVE` toast with API message + fallback hint.

**PASS — Keyboard Esc on overlays**  
`app-shell.tsx` lines 67–86 dismiss drawer/sheet and restore focus.

**PASS — Active branch sync**  
URL search params, History highlight, canvas node click, minimap click, breadcrumbs all call `setActiveBranchId`.

**PASS — Depth collapse and viewport cull**  
`CANVAS_COLLAPSE_DEPTH = 3`, `onlyRenderVisibleElements`, expand chevron on collapsed parents.

**Registry audit:** 0 third-party shadcn blocks declared in UI-SPEC; `@ai-elements` pre-existing only. No registry safety flags.

---

## Files Audited

**Shell & navigation**
- `frontend/src/features/canvas/app-shell.tsx`
- `frontend/src/features/canvas/history-rail.tsx`
- `frontend/src/features/canvas/hooks/use-active-branch.ts`
- `frontend/src/features/canvas/hooks/use-shell-layout.ts`
- `frontend/src/features/canvas/shell.test.tsx`

**Canvas topology**
- `frontend/src/features/canvas/branch-canvas.tsx`
- `frontend/src/features/canvas/branch-node.tsx`
- `frontend/src/features/canvas/canvas-minimap.tsx`
- `frontend/src/features/canvas/branch-breadcrumbs.tsx`
- `frontend/src/features/canvas/hooks/use-branch-graph.ts`
- `frontend/src/features/canvas/constants.ts`
- `frontend/src/features/canvas/lib/graph-layout.ts`
- `frontend/src/features/canvas/lib/depth-collapse.ts`

**Transcript, composer, fork**
- `frontend/src/features/canvas/transcript-panel.tsx`
- `frontend/src/features/canvas/composer.tsx`
- `frontend/src/features/canvas/stream-lock-strip.tsx`
- `frontend/src/features/canvas/fork-button.tsx`
- `frontend/src/features/canvas/hooks/use-message-stream.ts`

**Merge UX**
- `frontend/src/features/canvas/merge-back-control.tsx`
- `frontend/src/features/canvas/merge-block.tsx`
- `frontend/src/features/canvas/merge-dlq-banner.tsx`
- `frontend/src/features/canvas/merge-failure-inline.tsx`
- `frontend/src/features/canvas/merge-progress.tsx`
- `frontend/src/features/canvas/hooks/use-merge-poll.ts`
- `frontend/src/features/canvas/hooks/use-merge-back.ts`

**Design tokens**
- `frontend/src/styles.css`
- `DESIGN.md`
- `frontend/components.json`

**Contract**
- `.planning/phases/05-canvas-ui-shell-topology-navigation/05-UI-SPEC.md`
- `.planning/phases/05-canvas-ui-shell-topology-navigation/05-CONTEXT.md`
- Plan summaries `05-01` through `05-05-SUMMARY.md`

**Screenshots**
- `.planning/ui-reviews/05-20260605-091144/desktop.png`
- `.planning/ui-reviews/05-20260605-091144/tablet.png`
- `.planning/ui-reviews/05-20260605-091144/mobile.png`
- `.planning/ui-reviews/05-20260605-091144/mobile-with-data.png`
