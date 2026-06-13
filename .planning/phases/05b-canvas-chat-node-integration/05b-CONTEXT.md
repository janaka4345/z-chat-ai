# Phase 5b Context — Canvas Chat Node Integration

**Created:** 2026-06-13 (planning refresh via `/gsd-new-project`)
**Status:** Ready for `/gsd-discuss-phase 5b` or `/gsd-plan-phase 5b`
**PRD:** `PRD.md` (approved grill-me, Q1–Q29 locked)

## What changed

Phase 5 shipped a **three-column shell** (History · Canvas · Transcript) with **compact 220×72 branch cards** on the canvas and chat in the side transcript panel. The `/ui-new` sandbox prototype validated a better model: **full chat windows inside canvas nodes** with **message-anchored fork ports**.

Phase 5b promotes that prototype to production at `/` and removes the transcript column entirely.

## Prototype inventory (`frontend/src/features/new-ui/`)

| Module | Production target | Notes |
|--------|-------------------|-------|
| `chat-canvas.tsx` | `features/canvas/chat/chat-branch-canvas.tsx` | React Flow host, fitView, minimap |
| `chat-branch-node.tsx` | `features/canvas/chat/chat-branch-node.tsx` | Messages, composer, fork ports, picker |
| `lib/branch-display.ts` | `features/canvas/chat/lib/branch-display.ts` | Segments, `forkHandleId`, children map |
| `lib/chat-graph-layout.ts` | `features/canvas/chat/lib/chat-graph-layout.ts` | Dagre 360×480 |
| `hooks/use-mock-chat-store.ts` | **Delete** — replace with live API hooks |
| `hooks/use-new-ui-branch.ts` | Reuse `use-active-branch.ts` patterns | URL `?thread=&branch=` |
| `mock-data.ts` | **Delete** | Live `listThreadBranches` + messages |

## Backend delta (Wave 0)

- Add `fork_source_message_id` to branch list response (join `fork_events` on `child_branch_id`)
- Root branches: `null`
- Enables edge `sourceHandle: fork-{messageId}` without client-side fork event queries

## Shell delta (Wave 2)

| Before (Phase 5) | After (5b) |
|------------------|------------|
| History · Canvas · Transcript | History · Canvas |
| Breadcrumbs in transcript header | Breadcrumb strip overlays canvas |
| Merge in transcript header | Merge in active child node header |
| Compact branch cards | 360×480 chat nodes |
| Mobile transcript bottom sheet | Removed |

## Locked UX (from PRD)

- One active branch at a time; zoom-to-interact
- Single click → active + `fitView`
- Inactive nodes muted ~0.85, read-only body; fork ports stay clickable
- Child shows inherited prefix through fork source + divider + own messages
- Fork teal `#0D9488`; decorative attach/emoji in composer
- Delete `/ui-new` + `features/new-ui/` on ship

## Reuse from Phase 5 (do not rewrite)

- `use-active-branch.ts`, `use-message-stream.ts`, `ForkButton`, `MergeBackControl`
- `branch-canvas.tsx` patterns: depth-collapse, minimap click-to-jump, reduced motion
- `TranscriptPanel` merge/DLQ logic → lift into child node header

## Estimate

8–11 dev days across 6 waves (see PRD §8).
