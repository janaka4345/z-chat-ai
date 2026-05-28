# CEO Review - Branching Chat Canvas

Date: 2026-05-09  
Status: Completed  
Mode: Scope Expansion  
Implementation Approach: Canvas-first

## Outcome

The CEO review is complete. The plan is approved with key architecture, UX, reliability, and rollout decisions locked.

## Final Decisions

### Scope Decisions

- In scope:
  - Canvas-first architecture
  - Merge-back workflow
  - Branch collapse plus auto-layout guardrails
  - Minimap plus breadcrumb re-entry
- Not in scope:
  - Planned path overlay (`A -> B -> C`) for v1
  - Day-one analytics dashboard (deferred)

### Architecture Decisions

- Context inheritance: hybrid adaptive
- Summarization switch trigger: token-budget threshold
- Merge semantics: append-only merge block in parent thread
- Service boundaries:
  - `BranchService`
  - `MergeService`
  - `ContextService`
  - `LayoutService`
- Persistence model: normalized graph tables (`threads`, `branches`, `edges`, `merge_events`)

### Error and Recovery Decisions

- Summarization failure fallback: degrade to last-N turns and show warning
- Merge persistence failure fallback: durable pending-merge queue with auto-retry
- Fork while streaming: disallow until stream completes

### Security Decisions

- Enforce per-request server-side ownership checks for branch/thread operations

### Performance and UX Decisions

- Canvas rendering: viewport virtualization plus depth-based collapse
- Node density: progressive disclosure (compact default, expand on focus)

### Testing and Rollout Decisions

- Testing level: golden-path plus edge-case contract tests
- Release strategy: feature-flagged private alpha
- Observability baseline: structured logs, counters, and error alerts

## Consolidated Scope

### In Scope (v1)

1. Branch-native canvas interactions
2. Merge-back with append-only parent integration
3. Adaptive context management with threshold-based summarization
4. Durable retry mechanics for failed merges
5. Anti-chaos canvas controls (collapse, minimap, breadcrumbs)
6. Basic operational observability and guarded rollout

### Deferred or Skipped

- Planned learning-path overlay on canvas (skipped)
- Product analytics dashboard (deferred)

## Failure Mode Coverage (Critical)

- Context summarization fails:
  - Rescue: last-N fallback + user-visible warning
- Merge write fails:
  - Rescue: pending-merge queue + retry worker
- Unauthorized branch access:
  - Rescue: reject with explicit forbidden response + audit logs
- Node overload at high branch counts:
  - Rescue: virtualization + collapse policy

## Execution Plan

1. Define DB schema for normalized graph model and merge events.
2. Scaffold the four core domain services.
3. Implement fork and branch creation with streaming lock.
4. Implement adaptive context behavior with token threshold.
5. Implement append-only merge and pending-merge retry queue.
6. Build canvas UI with minimap, breadcrumbs, virtualization, and collapse rules.
7. Add contract tests for auth, retries, fallback, and merge integrity.
8. Ship behind feature flag to private alpha users.

## Notes

- Existing backend and frontend folders are scaffolding only and were treated as non-authoritative for architecture constraints.
- This document captures the final state of the interactive CEO review decisions.

---

## Design plan review addendum (2026-05-09)

Source skill: `/plan-design-review`. Binding UI shell reference: `ref_docs/ui-reference.png` (responsive chat + History sidebar + composer pattern). Exploratory AI mockups (two boards, `~/.gstack/projects/z-chat-ai/designs/branching-chat-canvas-20260509*`): layout/density studies only; do not treat generated paragraph text as content truth.

### Approved visual reference

| Artifact | Path | Role |
|----------|------|------|
| UI shell wireframe | `D:\z-chat-ai\ref_docs\ui-reference.png` | Primary layout vocabulary: History rail, responsive transcript column, composer affordances |
| Approval record | `C:\Users\Janaka\.gstack\projects\z-chat-ai\designs\ui-reference-approval-20260509\approved.json` | Metadata linking reference + exploratory dirs |

### Hybrid shell (reference × canvas-first product)

1. **Left rail (History):** Persistent list of branches/sessions using the reference row rhythm (fixed-width rail). Labels use utility language per `DESIGN.md` (Manrope; muted metadata).
2. **Center (Canvas):** Infinite field `#F4F5F7` with branch nodes (Fraunces titles, IBM Plex Mono IDs), minimap, breadcrumbs (CEO scope). Canvas remains the orientation hero; the rail does not replace topology.
3. **Transcript column:** Chat bubbles follow reference responsive behavior (narrowing widths, wrapping). Map CEO streaming/fork/merge states into bubble chrome (badges, disabled fork while streaming).
4. **Composer:** Reference strip. Placeholder copy “Type a new message here”; attachment/emoji/send icons optional if they ship v1 (otherwise collapse to send-only for subtraction default).

### Information architecture (Pass 1), target 9/10

**First read:** Canvas highlights active branch + focus ring accent `#0D9488`. **Second:** Transcript of focused branch. **Third:** History rail context + breadcrumbs/minimap for re-entry.

ASCII shell:

```text
┌ History ────────┬──────────────── Canvas ────────────────────┬ Transcript ─────┐
│ session rows    │  nodes + edges + minimap + breadcrumbs    │  bubbles + meta │
│                 │                                            │                 │
└─────────────────┴────────────────────────────────────────────┴─────────────────┘
│ Type a new message here …                                           [icons]    │
└────────────────────────────────────────────────────────────────────────────────┘
```

### Interaction state table (Pass 2), draft for implementation

| Feature | Loading | Empty | Error | Success | Partial |
|---------|---------|-------|-------|---------|---------|
| History rail | Skeleton rows | Warm copy + “New branch” CTA | Inline toast + retry | Rows populate | Pagination spinner bottom |
| Canvas graph | Ghost nodes + shimmer | Onboarding hint over field | Banner + retry fetch | Live topology | Incremental node fade-in |
| Transcript | Bubble skeletons | Prompt starter chips | Send blocked + reason | Streaming cursor | Truncated branch banner |
| Fork action | Icon spinner | n/a | Tooltip explaining stream lock | Child spawned | Optimistic edge dashed |
| Merge back | Progress inline | n/a | Failure toast + queue hint per CEO | Parent append block | Retry countdown |
| Composer | Send disabled | Dim placeholder | Network offline banner | Message posted | Rate-limit hint |

### Journey storyboard (Pass 3)

| Step | User action | Target emotion | Spec hook |
|------|-------------|----------------|-----------|
| 1 | Opens app | Oriented, calm | History + blank canvas guidance |
| 2 | Forks thread | Agency | Clear child highlight + breadcrumb |
| 3 | Explores branch | Focus | Transcript tracks branch context |
| 4 | Merge back | Closure | Amber merge cue + confirmation |
| 5 | Returns later | Confidence | History row + minimap jump ≤2 interactions |

### AI slop / specificity (Pass 4)

Classifier: **HYBRID APP shell**. Avoid generic marketing grids; cards only where interaction demands. Mock typo noise flagged: implementation uses curated copy deck plus `DESIGN.md` fonts (no default Inter primary).

### DESIGN.md alignment (Pass 5)

Map tokens explicitly: surfaces, typography triple stack, accent teal, amber sparse merge, motion budgets for canvas pan/zoom only.

### Responsive & accessibility (Pass 6)

- Breakpoints: `<768px` collapse History into overlay drawer; canvas full width; transcript becomes bottom sheet toggle.
- Touch targets ≥44px on fork/merge/send.
- Landmarks: `nav` History, `main` canvas, `complementary` transcript, `aria-live="polite"` streaming updates.
- Contrast: body ≥4.5:1 on `#FFFFFF` / `#0F1419`.
- **Focus order (keyboard):** History rail → first interactive in canvas (active node / “create branch”) → transcript scroll region → composer; drawer and bottom sheet trap focus while open, `Esc` returns to launcher control.

### Resolved decisions (Pass 7)

**Status:** Confirmed **2026-05-09** (user choice **A** — accept all defaults from design repass). Implementation should treat the bullets below as locked.

1. **Transcript vs rail layout (breakpoint matrix):** `<768px` — History rail becomes overlay drawer; canvas full width; transcript is **bottom sheet** (peek + expand) default-on for reading, dismissible for canvas work. `768px–1023px` — optional **compressed** three-column if viewport height ≥600px; else same as mobile. `≥1024px` — three-column shell per ASCII IA. **Rationale:** matches Pass 6 draft and avoids the “mystery breakpoint” gap.
2. **Avatars:** **Remove for v1** (initials chip or neutral glyph only where identity matters). **Rationale:** subtraction default + `DESIGN.md` minimal ornament; reference PNG faces are decorative.
3. **Composer icon trio:** **Subtract for alpha** — send + attach only if attach ships; otherwise **send-only** with keyboard-first send (`Enter`). Emoji picker **out of v1**. **Rationale:** CEO addendum already leaned subtract; reduces touch clutter and test surface.

**Canonical implementation probes (in addition to `ref_docs/ui-reference.png`):** `ref_docs/chat-threads.html` — token-aligned HTML shell; treat as live layout reference, not copy deck.

### NOT in scope (design)

- Marketing landing aesthetic polish (private alpha).
- Team collaboration chrome.

### What already exists for UI implementation

- `DESIGN.md` system tokens + anti-patterns.
- `ref_docs/ui-reference.png` shell truth.
- `ref_docs/chat-threads.html` token-aligned layout reference (confirmed with Pass 7).
- Frontend scaffold (per ENG-REVIEW).

### GSTACK REVIEW REPORT

| Review | Trigger | Why | Runs | Status | Findings |
|--------|---------|-----|------|--------|----------|
| CEO Review | `/plan-ceo-review` | Scope & strategy | 1 | CLEAR | Prior doc completed |
| Codex Review | `/codex review` | Independent 2nd opinion | 0 | — | Not run this session |
| Eng Review | `/plan-eng-review` | Architecture & tests | 1 | CLEAR (PLAN) | See ENG-REVIEW.md |
| Design Review | `/plan-design-review` | UI/UX gaps | 2 | CLEAR (FULL) | Pass 7 confirmed (A): breakpoint matrix, no avatars v1, minimal composer; `chat-threads.html` + `ui-reference.png` |
| DX Review | `/plan-devex-review` | Developer experience | 0 | — | Not run |

- **UNRESOLVED:** 0 (Pass 7 accepted 2026-05-09).
- **VERDICT:** ENG plan CLEAR from prior review; design contract includes HTML + PNG references. Re-run `/plan-eng-review` if implementation topology (client/server split for canvas + transcript) shifts materially.
