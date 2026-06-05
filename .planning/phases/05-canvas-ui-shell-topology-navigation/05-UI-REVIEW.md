# Phase 5 — UI Review

**Audited:** 2026-06-05
**Baseline:** `05-UI-SPEC.md` (approved 2026-06-03) + `DESIGN.md`
**Screenshots:** not captured (no dev server at localhost:3000, 5173, or 8080)

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 2/4 | Core CTAs match spec, but transcript fetch error, offline send, and History secondary copy are missing or divergent |
| 2. Visuals | 2/4 | Canvas/minimap landmarks incomplete; loading states are plain text not spec ghost/shimmer; fork control undersized |
| 3. Color | 2/4 | Correct hex values used inline, but hardcoded light-mode colors bypass tokens and break dark-mode contract |
| 4. Typography | 3/4 | Fraunces/Manrope/IBM Plex Mono wired; undeclared 13px tier appears in strips and alerts |
| 5. Spacing | 2/4 | Touch-target exception violated on fork (`icon-sm` = 28px); canvas field inset and arbitrary layout values |
| 6. Experience Design | 2/4 | Transcript `isError` never rendered; branch-list errors swallowed; mobile sheet lacks default peek |

**Overall: 13/24**

---

## Top 3 Priority Fixes

1. **Wire transcript fetch error UI** — When `useMessageStream` returns `isError`, users see perpetual “Loading messages…” or a blank list with no recovery path — Pass `isError` and `refetchMessages` into `TranscriptPanel` and render UI-SPEC copy: heading **"Couldn't load messages"** + **"Try again"** button (`transcript-panel.tsx`, `app-shell.tsx` `TranscriptSlot`).

2. **Enforce 44×44px fork touch target** — Fork uses `size="icon-sm"` (`size-7` = 28px per `button.tsx`), failing CEO Pass 6 and UI-SPEC touch-target exception — Change `ForkButton` to `className="min-h-11 min-w-11"` (or `size="icon-lg"` + padding) so hover/focus affordance meets accessibility on mobile transcript sheet.

3. **Add canvas and minimap navigation landmarks** — `<main>` lacks `aria-label="Branch canvas"` and minimap has no `role="navigation"` / `aria-label="Branch minimap"` per UI-SPEC Accessibility table — Add labels on `app-shell.tsx` canvas panel and wrap `CanvasMinimap` with an accessible navigation region.

---

## Detailed Findings

### Pillar 1: Copywriting (2/4)

**WARNING — Transcript fetch error copy missing (BLOCKER-adjacent)**  
`use-message-stream.ts` exposes `isError` and `refetchMessages` (lines 127–128), but `TranscriptSlot` in `app-shell.tsx` never passes them to `TranscriptPanel`. UI-SPEC requires **"Couldn't load messages"** + **"Try again"**; implementation only shows **"Loading messages…"** during `isLoading` (`transcript-panel.tsx` line 146).

**WARNING — Offline send copy not implemented**  
UI-SPEC Error & network table requires **"You're offline"** / **"Check your connection and send again."** when send is blocked offline. `Composer` and `useMessageStream` have no offline detection or dedicated banner.

**WARNING — History secondary empty copy diverges**  
UI-SPEC lists **"Start a deep-dive from the canvas or open an existing thread."** as History empty secondary; `history-rail.tsx` uses **"Create a thread to map your first branch on the canvas."** (line 125) — acceptable for zero-thread state but the spec’s secondary line is absent when threads exist without selection context.

**WARNING — Non-spec loading / placeholder strings**  
- `branch-canvas.tsx`: **"Loading branch map…"** (not in Pass 2 table; spec calls for ghost nodes + shimmer)  
- `transcript-panel.tsx`: **"Assistant is responding…"** (not in contract)  
- `app-shell.tsx`: **"Select a thread to view the transcript."** (not in contract)  
- `transcript-panel.tsx` header: **"Branch transcript"** vs aside **"Transcript"** — duplicate/conflicting region titles

**PASS — Primary CTAs and merge/fork copy largely match**  
Verified: **Send**, **Merge back**, **New thread**, **No threads yet**, **Your branch map**, canvas empty body, **Response in progress**, fork tooltip/aria-label, **Merging insights…**, **Merge complete** + description, **Merge didn't complete**, **Retrying in {n}s…**, **Merge queued for retry** + body, **Dismiss**, **Merged from branch**, fork 409 fallback hint.

**PASS — Optional starter chips**  
Spec marks starter chips optional; not implemented — no deduction beyond minor note.

---

### Pillar 2: Visuals (2/4)

**BLOCKER — Fork control below minimum touch size**  
`fork-button.tsx` uses `size="icon-sm"` → 28×28px (`button.tsx` lines 31–32). UI-SPEC and CEO Pass 6 require **44×44px** for fork. Visually hidden until hover also reduces discoverability on touch devices.

**WARNING — Canvas `<main>` missing focal landmark label**  
`app-shell.tsx` canvas panel is `<main>` without `aria-label="Branch canvas"` (UI-SPEC Accessibility). `shell.test.tsx` only asserts `getByRole('main')` without name.

**WARNING — Minimap not exposed as navigation**  
`canvas-minimap.tsx` renders `MiniMap` with no `role="navigation"` or `aria-label="Branch minimap"`. Click-to-jump works in code but screen-reader users lack the declared landmark.

**WARNING — Loading visuals don’t match interaction state table**  
| Surface | Spec | Built |
|---------|------|-------|
| History rail | Skeleton rows (3) | ✅ `HistorySkeleton` — 3 pulse rows |
| Canvas graph | Ghost nodes + field shimmer | ❌ Plain text **"Loading branch map…"** |
| Transcript | Bubble skeletons (2) | ❌ Plain text **"Loading messages…"** |

**WARNING — Breadcrumb active segment styling incomplete**  
UI-SPEC: active segment `font-semibold` + **accent underline**. `branch-breadcrumbs.tsx` applies teal text only (line 46); no `underline` or `decoration-[#0D9488]`.

**WARNING — Visual hierarchy diluted by shell chrome**  
Canvas field (`#F4F5F7`) is nested inside a white bordered `shellSurface` card (`app-shell.tsx` lines 89–107), shrinking the dominant ~60% field and competing with secondary panels for attention.

**PASS — Icon-only controls generally labeled**  
History launcher, transcript toggle, Send, Merge back, expand chevron, and fork include `aria-label` or visible text.

---

### Pillar 3: Color (2/4)

**WARNING — Hardcoded hex bypasses design tokens**  
Phase 5 canvas feature files use **40+** inline `#[0-9A-F]{6}` classes (e.g. `history-rail.tsx`, `branch-node.tsx`, `composer.tsx`) instead of `styles.css` CSS variables (`--accent-teal`, semantic `primary`, `border`, etc.). Values match `DESIGN.md` in light mode but create drift risk and prevent theme switching.

**WARNING — No dark-mode token usage in canvas features**  
UI-SPEC requires `.dark` tokens (`#12151A` field, `#14B8A6` accent). All canvas components hardcode light palette; dark mode would render light surfaces on dark shell.

**WARNING — 60/30/10 distribution weakened**  
Intended dominant canvas field is visually boxed as a white card with border; teal accent usage is otherwise disciplined (Send, active branch ring, active History row, breadcrumb active, minimap selection).

**PASS — Amber reserved for merge semantics**  
`merge-block.tsx`, `merge-dlq-banner.tsx`, `merge-progress.tsx` use `#CA8A04` only on merge surfaces — aligns with spec.

**PASS — Edge/node idle colors**  
Handles and minimap idle nodes use `#94A3B8`; borders `#E2E5EA` — matches spec edge color.

---

### Pillar 4: Typography (3/4)

**PASS — Font families match contract**  
`styles.css` maps `--font-sans` → Manrope, `--font-serif` → Fraunces, `--font-mono` → IBM Plex Mono. Components use `font-sans`, `font-serif`, `font-mono` with `tabular-nums` on data lines.

**PASS — Declared size roles mostly respected**  
| Role | Spec | Implementation |
|------|------|----------------|
| Label 12px / 600 | History section, breadcrumbs | `text-xs` / `text-[12px]` + `font-semibold` + `tracking-[0.06em]` |
| Body 15px / 400 | Bubbles, composer, rows | `text-[15px] font-normal` |
| Heading 18px / 600 | Transcript header, merge banners | `text-[18px] font-semibold` |
| Display 24px / 600 | Node titles | `font-serif text-[24px] font-semibold` |

**WARNING — Undeclared 13px size tier**  
`stream-lock-strip.tsx` line 8 and error/status banners in `transcript-panel.tsx` use `text-[13px]`. UI-SPEC allows four sizes only (12 / 15 / 18 / 24).

**WARNING — Two-weight rule mostly held**  
Only `font-normal` (400) and `font-semibold` (600) observed in canvas features; no rogue `font-bold`.

---

### Pillar 5: Spacing (2/4)

**BLOCKER — Fork touch target (44×44px exception violated)**  
See Pillar 2; `icon-sm` = 28px. Merge back, Send, History launcher, expand chevron use `min-h-11` correctly.

**WARNING — Canvas field inset below 2xl (32px) spec**  
UI-SPEC: **2xl 32px** canvas field inset from shell chrome. Canvas `main` uses `p-6` (24px) inside outer `px-6 py-8` wrapper (`app-shell.tsx`).

**WARNING — Arbitrary layout dimensions**  
Non-scale values used throughout: `min-h-[320px]`, `min-h-[280px]`, `min-h-[72px]`, `w-[220px]` nodes (`NODE_W` constant), `max-w-[1400px]`. Some are documented exceptions (history 188–220px, transcript 280–360px) but node width 220px and min-heights are not in the spacing contract.

**PASS — Desktop grid and gutters**  
`lg:grid-cols-[minmax(188px,220px)_minmax(0,1fr)_minmax(280px,360px)] lg:gap-6` matches ≥1024px spec (24px gap). Minimap `!m-8` = 32px margin.

**PASS — Panel padding**  
History/transcript surfaces use `p-4` (16px = lg token) on shell cards; node inner `px-4 py-3` ≈ 16px/12px.

---

### Pillar 6: Experience Design (2/4)

**BLOCKER — Transcript error state not surfaced**  
`isError` from `useMessageStream` is never consumed in UI. Users cannot recover from failed `GET /branches/{id}/messages` without a full page reload.

**WARNING — Branch list errors silently dropped**  
`history-rail.tsx` `BranchList` returns `null` on `branchesQuery.isError` (line 214–215) — no inline error or retry while thread row remains expanded.

**WARNING — Mobile transcript sheet missing default peek**  
UI-SPEC `<768px`: bottom sheet default **peek ~40vh**, expandable to ~85vh. `SheetContent` only sets `max-h-[85vh]` (`app-shell.tsx` line 163); no initial height/peek behavior — sheet likely opens full or framework default, not spec peek.

**WARNING — Offline and rate-limit UX absent**  
No navigator.onLine handling; no **"Slow down a moment"** partial rate-limit copy in composer path.

**WARNING — Fork streaming accessibility gap**  
Fork sets `disabled` when streaming but does not set `aria-disabled="true"` with `aria-describedby` linking to tooltip text per UI-SPEC Accessibility table (tooltip exists visually only).

**PASS — Merge-back state machine**  
Progress (`MergeProgress`), failure inline + countdown, DLQ banner with dismiss, success toast, parent navigation, poll cleared on branch change — matches MRG-04 / D-14–D-16.

**PASS — Stream lock and fork 409**  
`StreamLockStrip`, disabled fork + tooltip, `STREAM_LOCK_ACTIVE` toast with API message + fallback hint.

**PASS — Keyboard Esc on overlays**  
`app-shell.tsx` lines 67–86 dismiss drawer/sheet and restore focus to launcher/toggle.

**PASS — Active branch sync**  
URL search params, History highlight, canvas node click, minimap click, breadcrumbs all call `setActiveBranchId`.

**PASS — Depth collapse and viewport cull**  
`CANVAS_COLLAPSE_DEPTH = 3`, `onlyRenderVisibleElements`, expand chevron on collapsed parents.

**Registry audit:** 0 third-party shadcn blocks declared in UI-SPEC; no registry safety flags.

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
