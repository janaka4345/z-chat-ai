# PRD: Canvas Chat Node Integration (Production)

**Status:** Approved (grill-me locked)  
**Created:** 2026-06-07  
**Route:** `/` (replaces compact branch cards + side transcript)  
**Prototype source:** `frontend/src/features/new-ui/` (to be deleted on ship)  
**Reopens:** Phase 5 shell layout (D-17–D-19), canvas node model (D-01 compact cards)

---

## 1. Summary

Integrate the `/ui-new` prototype — **full chat UI inside React Flow nodes** with **message-anchored fork ports** — into the production app at `/`. The side **transcript column is removed**. History rail + canvas become the primary shell. Streaming, fork, send, and merge-back live **inside the active chat branch node**.

---

## 2. Problem

| Today (Phase 5) | User pain |
|-----------------|-----------|
| Canvas shows 220×72 **title cards** | Topology without conversational context |
| Chat lives in **side transcript column** | Fork point disconnected from canvas spatial model |
| `fork_events.source_message_id` exists in DB but **not on branch list API** | UI cannot anchor edges to the message that was forked |
| Messages API is **branch-local only** | Child branches need client-side inherited prefix |

---

## 3. Goal

One coherent surface: **pan/zoom the canvas → see chat windows at fork points → click to continue the conversation** — backed by live API (SSE, fork, merge), with ≤2 interactions to re-enter any visible branch.

---

## 4. Locked decisions

### 4.1 Prototype UX (Q1–Q23, `/ui-new` grill-me)

| # | Topic | Decision |
|---|--------|----------|
| 1 | Scope | Production integration at `/` (prototype was mock-only) |
| 2 | Topology | One thread; node = branch; edges = fork lineage from **message** |
| 3 | Interaction | Zoom-to-interact; one **active** branch live at a time |
| 4 | Activation | Single click → active + `fitView` |
| 5 | Node size | Fixed **360×480** (desktop/tablet inactive); internal scroll |
| 6 | Inactive nodes | Muted ~0.85, read-only body; fork ports stay clickable |
| 7 | Visual | `DESIGN.md` tokens + reference card/bubble/composer layout |
| 8 | Layout | Dagre L→R; `nodesDraggable={false}` |
| 9 | Data | Live API (not mock) |
| 10 | Send | Real SSE stream on active branch |
| 11 | Chrome | Zoom controls + fit-view + minimap; no side transcript |
| 12 | Fork creation | **In scope** (see Q25) |
| 13 | Initial view | `fitView` all nodes on thread load (overview first) |
| 14 | URL | `?thread=&branch=` (existing home search) |
| 15 | Composer | Send-only (locked Pass 7 design; no attach/emoji) |
| 16 | Edge origin | Fork **port** on assistant bubble `fork-{messageId}` |
| 17 | Child content | Inherited prefix through **M** + divider + own messages |
| 18 | Port visibility | Ports where children exist; **plus** fork-create on active (Q25) |
| 19 | Multi-fork | One port, multiple edges |
| 20 | Parent fork-source | Teal branch-point + “⤳ branched” + port |
| 21 | Child styling | Divider “Continued from fork” below **M** |
| 22 | Port click | Jump to child; popover if siblings |
| 23 | Fork color | Teal `#0D9488` (amber reserved for merge) |

### 4.2 Integration (Q24–Q29)

| # | Topic | Decision |
|---|--------|----------|
| 24 | Shell | **Canvas-primary**: History + canvas only; **remove transcript column** (mobile: no bottom sheet) |
| 25 | Fork affordance | **Create + navigate**: hover/focus `ForkButton` on every assistant msg (D-09); port + branch-point after children exist |
| 26 | Inherited prefix | **Client composition** v1: `fork_source_message_id` on branch list + cached ancestor message queries |
| 27 | Breadcrumbs | **Canvas overlay strip** above React Flow (global path navigation) |
| 28 | `/ui-new` | **Delete** route + `features/new-ui/` in same milestone |
| 29 | Mobile | Inactive nodes 360×480; **active node expands to ~100vw − padding** width; height cap ~480 |

---

## 5. Success criteria

| ID | Criterion |
|----|-----------|
| S1 | `/` renders chat branch nodes (not compact cards) for active thread |
| S2 | Edges use `sourceHandle: fork-{messageId}` from parent assistant bubble |
| S3 | Child nodes show inherited messages through fork source, divider, then branch-local messages |
| S4 | SSE streaming + send only on active branch; stream lock disables fork/send |
| S5 | Fork from assistant message → API → re-layout → activate child (D-06) |
| S6 | Fork port / branch-point click jumps to child (picker for siblings) |
| S7 | Merge-back from active child node header; merge blocks render in message list |
| S8 | History, minimap, breadcrumb strip, URL stay synced |
| S9 | Depth-collapse (depth 3) applies to nodes |
| S10 | `/ui-new` removed; no mock route remains |
| S11 | Mobile active node uses responsive width (Q29) |

---

## 6. Requirements

### 6.1 Backend

**R-B1 — Branch lineage on list**

- Add `fork_source_message_id: UUID | null` to `BranchResponse`
- Populate via join on `fork_events.child_branch_id` in `list_branches_keyset`
- Root branches: `null`

**R-B2 — Tests**

- `test_list_branches_includes_fork_source_message_id`
- Existing fork lineage tests remain green

**Out of scope v1:** `include_ancestors` on messages endpoint (Q26-A)

### 6.2 Frontend — Canvas chat module

**R-F1 — Promote prototype code**

Move and adapt from `features/new-ui/` → `features/canvas/chat/`:

- `chat-branch-canvas.tsx`
- `chat-branch-node.tsx`
- `lib/branch-display.ts`
- `lib/chat-graph-layout.ts`

**R-F2 — Replace `BranchCanvas`**

- `CanvasSlot` uses `ChatBranchCanvas` with live `listThreadBranches`
- Dagre dimensions: 360×480 (inactive); active mobile width from Q29
- Keep depth-collapse, minimap, `onlyRenderVisibleElements`

**R-F3 — Message segments hook**

- `useBranchMessageSegments(threadId, branchId)`:
  - TanStack Query: messages per branch in ancestor chain
  - `buildBranchDisplaySegments()` for display list
  - `getChildrenByForkMessage(branches)` from API field

**R-F4 — Active node chat**

- Embed composer in node (from `composer.tsx` patterns)
- `useMessageStream(activeBranchId, threadId)` for active node only
- Streamdown assistant bubbles (`MessageResponse`)
- `StreamLockStrip` above composer in active node

**R-F5 — Fork in node**

- Reuse `ForkButton` on assistant rows (hover/focus, D-09)
- After fork: invalidate branches + messages; `setActiveBranchId(child)`; `useUpdateNodeInternals` for handles
- Port + branch-point when `childrenByForkMessage` has entries

**R-F6 — Merge in node**

- Child node header: `MergeBackControl`, poll, DLQ banner (from `TranscriptPanel` header)
- `merge_block` messages via segment list

**R-F7 — Shell**

- Remove `TranscriptSlot`, desktop transcript column, mobile transcript sheet
- Grid: `[history | canvas]` (responsive per Phase 5 breakpoints minus transcript)
- Breadcrumb strip overlay on canvas panel (reuse `BranchBreadcrumbs`)

**R-F8 — Navigation**

- Node click, minimap, breadcrumbs, history row, fork port → `setActiveBranchId` + `fitView`
- First thread load: overview `fitView` all nodes

**R-F9 — Cleanup**

- Delete `frontend/src/features/new-ui/**`
- Delete `frontend/src/routes/ui-new.tsx`
- Regenerate route tree via dev/build

### 6.3 Non-functional

- Read `DESIGN.md` for tokens; flag divergence in PR
- No hand-edits to `routeTree.gen.ts`
- Golden-path test: thread → send → fork → send on child → merge back

---

## 7. Phase 5 locks superseded

| Lock | New behavior |
|------|----------------|
| Three-column shell | Two-column: History · Canvas |
| Mobile transcript bottom sheet | Removed; canvas-primary |
| Compact canvas nodes | 360×480 chat nodes |
| Transcript as chat surface | Chat inside canvas nodes |
| Breadcrumbs in transcript header | Canvas overlay strip |
| Merge in transcript header | Active child node header |

**Process:** Note in `/gsd-progress` before execution (CEO/design re-open).

---

## 8. Implementation plan

### Wave 0 — API lineage (1 day)

| Task | Owner layer | Done when |
|------|-------------|-----------|
| Add `fork_source_message_id` to schema + repository join | Backend | Branch list returns field for forked children |
| Pytest coverage | Backend | Green |
| Update `BranchSummary` in `api-client.ts` | Frontend | Types compile |

### Wave 1 — Module promote + graph (2 days)

| Task | Done when |
|------|-----------|
| Create `features/canvas/chat/` from `new-ui` | Files moved, imports updated |
| Wire `ChatBranchCanvas` to `listThreadBranches` | Live nodes on canvas in dev |
| Message-anchored edges from API field | Edges attach to fork handles |
| `useBranchMessageSegments` hook | Child shows inherited prefix + divider |

### Wave 2 — Shell surgery (1–2 days)

| Task | Done when |
|------|-----------|
| Remove transcript column/sheet/slot | Two-column shell |
| Breadcrumb overlay on canvas | Clicks navigate branches |
| Mobile active node responsive width | Q29 verified at 375px |

### Wave 3 — Live chat (2 days)

| Task | Done when |
|------|-----------|
| SSE + composer in active node | Send/stream works on `/` |
| ForkButton in assistant bubbles | Fork creates child + port appears |
| Stream lock UX in node | Disabled fork/send while streaming |
| `useUpdateNodeInternals` on scroll/segment change | Edges track ports |

### Wave 4 — Merge + polish (1–2 days)

| Task | Done when |
|------|-----------|
| Merge-back in child node header | Full MRG-04 parity |
| Depth-collapse on chat nodes | Chevron on collapsed parents |
| Delete `/ui-new` + `features/new-ui` | Route gone |

### Wave 5 — Verification (1 day)

| Task | Done when |
|------|-----------|
| Vitest: segments, graph handles, fork map | Tests pass |
| Golden-path integration test | Script or Vitest e2e |
| Manual QA: multi-fork port picker, mobile active width | Checklist signed |

**Estimate:** 8–11 dev days  
**Milestone label:** Phase 5b — Canvas Chat Node Integration

---

## 9. File map

```text
backend/
  app/schemas/branches.py                 # +fork_source_message_id
  app/persistence/graph_repository.py     # join fork_events on list
  tests/test_api_read_routes.py           # lineage on list

frontend/src/
  features/canvas/
    chat/
      chat-branch-canvas.tsx
      chat-branch-node.tsx
      lib/branch-display.ts
      lib/chat-graph-layout.ts
    hooks/
      use-branch-message-segments.ts      # new
    app-shell.tsx                         # remove transcript
    branch-canvas.tsx                     # deprecated → remove after swap
    branch-node.tsx                       # deprecated → remove after swap
  lib/api-client.ts                       # BranchSummary field

DELETE:
  features/new-ui/**
  routes/ui-new.tsx
```

---

## 10. Risks

| Risk | Mitigation |
|------|------------|
| React Flow handles drift when scrolling messages | `useUpdateNodeInternals`; test long branch (Fork A.1) |
| N+1 ancestor message fetches | Prefetch ancestor chain on thread select; TanStack Query cache |
| Phase 5 doc drift | Update ROADMAP + note 5b phase; `/gsd-progress` approval |
| Mobile typing UX | Q29 responsive active width |
| Large canvas perf | Keep depth-collapse + viewport culling; lazy-fetch messages for never-activated nodes (optional follow-up) |

---

## 11. References

- Prototype spec: `frontend/src/features/new-ui/SPEC.md`
- Phase 5 context: `.planning/phases/05-canvas-ui-shell-topology-navigation/05-CONTEXT.md`
- Reference layout: `ref_docs/chat-threads.html`, `ref_docs/ui-reference-chat.png`
- Design: `DESIGN.md`

---

## 12. Open questions

None — all branches resolved via grill-me (prototype Q1–Q23, integration Q24–Q29).
