# Phase 5: Canvas UI — Shell, Topology, Navigation - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in `05-CONTEXT.md`.

**Date:** 2026-06-03
**Phase:** 5-canvas-ui-shell-topology-navigation
**Areas discussed:** Canvas engine & node layout, Active branch & re-entry, Fork affordance & stream-lock, Merge-back states, Responsive shell (tablet band)

**User directive:** Apply recommended settings / Claude's best judgment for all questions (no per-answer back-and-forth).

---

## Canvas engine & node layout

| Option | Description | Selected |
|--------|-------------|----------|
| @xyflow/react | React Flow with pan/zoom, edges, minimap plugin | ✓ |
| Custom SVG | Hand-rolled graph | |
| Auto layout only (dagre, L→R) | No drag in v1 | ✓ |
| Auto + drag nudge | Persisted overrides | |
| Freeform drag | Miro-like | |
| Viewport culling + depth hide in data | Minimal v1 collapse | ✓ |
| + aggregate “+N” chips | Extra collapse UI | |
| Pan/zoom center on branch switch | Animated focus | ✓ |
| Pan only | Preserve zoom | |
| No auto-move | Manual re-center | |

**User's choice:** Recommended options (first column defaults per discuss prompt)
**Notes:** Depth-collapse default threshold **3** as named constant (Claude discretion).

---

## Active branch & re-entry

| Option | Description | Selected |
|--------|-------------|----------|
| Single `activeBranchId` synced across History/canvas/minimap/breadcrumbs | One source of truth | ✓ |
| Auto-switch to child after fork | CEO journey alignment | ✓ |
| Minimap click-to-jump | Sets active + centers viewport | ✓ |
| Breadcrumb segment click | Switches active branch | ✓ |

**User's choice:** Recommended bundle
**Notes:** Supports CAN-07 ≤2 interactions.

---

## Fork affordance & stream-lock

| Option | Description | Selected |
|--------|-------------|----------|
| Fork on hover/focus (assistant messages) | Reduces clutter | ✓ |
| Disabled fork + tooltip + in-progress strip while streaming | Clear stream lock | ✓ |
| Toast on 409 with API hint | Phase 3 envelope | ✓ |
| Wait for API (no optimistic edge) | Simpler v1 | ✓ |

**User's choice:** Recommended bundle

---

## Merge-back states (MRG-04)

| Option | Description | Selected |
|--------|-------------|----------|
| “Merge back” in transcript header (child branches) | Primary trigger | ✓ |
| Inline progress + 2s poll until terminal | Pass 2 merge row | ✓ |
| Success toast + parent transcript refresh | merge_block visible | ✓ |
| Failure inline + retry countdown; DLQ banner | Pass 2 + roadmap criterion 6 | ✓ |

**User's choice:** Recommended bundle

---

## Responsive shell (tablet band)

| Option | Description | Selected |
|--------|-------------|----------|
| &lt;768px drawer + bottom sheet | CEO Pass 7 | ✓ |
| 768–1023 compressed 3-col if height ≥600px else mobile | CEO Pass 7 #1 | ✓ |
| ≥1024px full three-column | CEO Pass 7 | ✓ |
| Focus trap + Esc dismiss on overlays | CEO Pass 6 | ✓ |

**User's choice:** Recommended bundle (locked CEO matrix)

---

## Claude's Discretion

- Dagre spacing, minimap position, URL vs context for `activeBranchId`, poll backoff, collapse affordance UI.

## Deferred Ideas

- Freeform node drag, aggregate collapse chips, optimistic fork edges, attachment/emoji composer.
