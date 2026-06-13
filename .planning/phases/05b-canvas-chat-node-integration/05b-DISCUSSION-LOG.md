# Phase 5b: Canvas Chat Node Integration - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-06-13
**Phase:** 5b-Canvas Chat Node Integration
**Areas discussed:** Message prefetch scope, First-load activation, fitView framing, Scroll during streaming, Cutover strategy

---

## Message prefetch scope

| Option | Description | Selected |
|--------|-------------|----------|
| Ancestor chain + active only | Fetch messages for active branch and its ancestors eagerly; lazy-load other branches on first activation | ✓ |
| All branches on thread open | Prefetch every branch's messages when thread selected | |
| Lazy on activation only | No fetch until user clicks a node | |

**User's choice:** Claude's best judgment (user delegated)
**Notes:** Balances PRD Q26 client composition (needs ancestor chain for child display) against N+1 risk in PRD §10. Inactive nodes may show skeleton until first activation. TanStack Query cache shared across nodes.

---

## First-load activation

| Option | Description | Selected |
|--------|-------------|----------|
| Auto-activate root + overview fitView all | Default to `branches[0]` or URL `?branch=`; fitView entire graph on first load (PRD Q13) | ✓ |
| Overview-only (no active node) | Show all nodes muted until user clicks | |

**User's choice:** Claude's best judgment (user delegated)
**Notes:** PRD Q3 requires one active branch at a time — overview-only would leave no composer surface. Matches existing `HistoryRail` behavior. Invalid `?branch=` falls back to first branch.

---

## fitView framing

| Option | Description | Selected |
|--------|-------------|----------|
| Center target node only | fitView single node with padding 0.25 on activation, port jump, breadcrumb, minimap, post-fork | ✓ |
| Show parent + child in frame | Dual-node fitView to preserve lineage context | |

**User's choice:** Claude's best judgment (user delegated)
**Notes:** PRD Q4 specifies single-click → active + fitView that node. Dagre L→R spacing keeps spatial context without dual-node framing complexity.

---

## Scroll during streaming

| Option | Description | Selected |
|--------|-------------|----------|
| Smart stick (100px threshold) | Auto-scroll to bottom during SSE only when user is near bottom; preserve scroll if reading history | ✓ |
| Always stick to bottom | Force scroll on every token | |
| Never auto-scroll | User controls scroll entirely | |

**User's choice:** Claude's best judgment (user delegated)
**Notes:** Standard chat UX. "New messages below" jump chip deferred to future phase. Reset scroll to bottom on branch switch and on send.

---

## Cutover strategy

| Option | Description | Selected |
|--------|-------------|----------|
| Staged dev waves, atomic user-facing ship | PRD waves 0–5 in dev; `/` cutover only when chat-in-canvas + live SSE integrated; no dual-shell feature flag | ✓ |
| Atomic single PR | All changes in one merge | |
| Feature-flag dual shell | Old transcript UI behind flag during rollout | |

**User's choice:** Claude's best judgment (user delegated)
**Notes:** Matches PRD §8 wave plan. Deprecated files (`branch-canvas`, `transcript-panel`, `/ui-new`) deleted in Wave 4 with merge polish, not incrementally.

---

## Claude's Discretion

- Dagre spacing constants for 360×480 nodes
- Inactive node skeleton count
- IntersectionObserver vs activation-only lazy fetch (prefer simpler activation-only)
- Merge poll interval (inherit Phase 5 2s)
- Depth-collapse chevron on chat node header

## Deferred Ideas

- IntersectionObserver lazy fetch for off-screen inactive nodes
- `include_ancestors` messages API (PRD Q26-A)
- "New messages below" chip during SSE
- Functional attach/emoji
