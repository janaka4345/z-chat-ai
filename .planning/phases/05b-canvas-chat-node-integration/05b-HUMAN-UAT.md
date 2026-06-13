---
status: partial
phase: 05b-canvas-chat-node-integration
source: [05b-VERIFICATION.md, 05b-MANUAL-QA.md]
started: 2026-06-14T00:40:00Z
updated: 2026-06-14T00:40:00Z
---

## Current Test

awaiting human testing — walk `05b-MANUAL-QA.md` on `http://localhost:3000/`

## Tests

### 1. Overview fitView (D-05)
expected: All nodes visible with ~0.2 padding overview framing on thread with 3+ branches
result: [pending]

### 2. Single-node fitView (D-07)
expected: URL ?branch= updates; viewport centers clicked node with ~0.25 padding
result: [pending]

### 3. Breadcrumb fitView
expected: Breadcrumb click updates URL and centers selected node
result: [pending]

### 4. Minimap fitView
expected: Minimap dot click syncs URL and centers node
result: [pending]

### 5. Multi-fork port picker (CAN5B-06)
expected: Picker lists sibling branches; selection activates and centers child
result: [pending]

### 6. Handle drift (D-18)
expected: Fork edges stay anchored during in-node scroll
result: [pending]

### 7. Mobile active width (Q29)
expected: Active node ≈ 100vw − 32px at 375px; no sibling overlap
result: [pending]

### 8. Stream lock (CAN5B-05)
expected: Fork disabled and StreamLockStrip visible during SSE
result: [pending]

### 9. Merge-back (CAN5B-07)
expected: Poll → success toast; parent shows merge_block
result: [pending]

### 10. Two-column shell (CAN5B-08)
expected: History + Canvas only; no transcript column or landmark
result: [pending]

## Summary

total: 10
passed: 0
issues: 0
pending: 10
skipped: 0
blocked: 0

## Gaps

None until manual walk completes.
