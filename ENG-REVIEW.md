# Engineering Plan Review

Date: 2026-05-09  
Status: Completed  
Scope Mode: Full scope accepted (no reduction)

## Reviewed Inputs

- `CEO-REVIEW.md`
- `Janaka-no-git-branch-design-20260508-091211.md`

## Step 0 Scope Challenge Outcome

- Complexity trigger was hit (broad multi-service plan with >8 implementation steps).
- Scope-reduction option was offered.
- Decision: keep full scope as-is.

## What Already Exists

- Frontend scaffold exists with routing, UI primitives, and `Vitest`.
- Backend is minimal and does not yet implement graph/merge/context behavior.
- Existing structure supports web-first alpha, but core domain logic is net-new.

## Not In Scope

- Planned path overlay (`A -> B -> C`) for v1.
- Day-one analytics dashboard.
- Team collaboration semantics (still user-zero personal learning wedge).

## Final Section Decisions

### Architecture

1. Add explicit concurrency/write contract for merge/fork conflicts.  
   Decision: accepted.
2. Add explicit deployment topology for web + API + worker + migration order.  
   Decision: accepted.
3. Define canonical layout ownership boundaries (client vs server state authority).  
   Decision: accepted.

### Code Quality

4. Add shared domain contract module across services.  
   Decision: accepted (reconfirmed in revisit).
5. Require inline ASCII diagrams in complex modules.  
   Decision: accepted (reconfirmed in revisit).

### Tests

6. Full test matrix vs limited golden-path strategy.  
   Decision: limited strategy retained (golden-path + edge contracts).
7. Add summarization quality eval suite.  
   Decision: accepted.

### Performance

8. Define graph index + pagination strategy now.  
   Decision: accepted.
9. Define retry policy (backoff, max attempts, DLQ, idempotency) now.  
   Decision: accepted.

## Test Coverage Diagram (Plan-Level)

```text
CODE PATHS                                                USER FLOWS
[+] Branch creation + fork lock                           [+] Deep-dive branch flow
  ├── [GAP] concurrent fork attempts                        ├── [GAP] fork -> explore -> merge back
  ├── [GAP] stream-active fork reject path                  ├── [GAP] resume branch in <=2 interactions
  └── [GAP] stale client retry behavior                     └── [GAP] multi-branch re-entry under load

[+] Merge pipeline + retry queue                           [+] Failure UX
  ├── [GAP] idempotent duplicate merge event                ├── [GAP] merge failure user-visible state
  ├── [GAP] retry exhaustion -> DLQ                         ├── [GAP] summarization fallback warning clarity
  └── [GAP] out-of-order merge sequence                     └── [GAP] auth forbidden branch op feedback

[+] Context summarization                                   LLM / eval
  ├── [GAP] threshold-trigger summary integrity             └── [->EVAL] summary quality baseline drift checks
  └── [GAP] last-N fallback semantic loss
```

## Failure Modes and Coverage

### 1) Concurrent merge/fork collision
- Test coverage: partial.
- Error handling: planned via explicit write contract + retries.
- User visibility: risky unless conflict outcomes are surfaced explicitly.

### 2) Retry storm / stuck queue
- Test coverage: currently incomplete.
- Error handling: planned via backoff + DLQ.
- User visibility: potential silent delay without status UX.

### 3) Summarization quality degradation
- Test coverage: planned via eval suite.
- Error handling: last-N fallback exists.
- User visibility: semantic loss can still be subtle without quality gates.

### 4) Auth boundary mismatch
- Test coverage: partial.
- Error handling: explicit forbidden response planned.
- User visibility: likely explicit error.

Critical gap: interaction-level E2E flow coverage remains the highest residual risk under current test-scope choice.

## Worktree Parallelization Strategy

| Step | Modules touched | Depends on |
|---|---|---|
| Schema + contracts | backend domain/data | — |
| Branch/fork flow | backend branch/context | Schema + contracts |
| Merge + retry worker | backend merge/queue | Schema + contracts |
| Canvas UI base | frontend canvas/view | Schema API shape |
| Advanced canvas controls | frontend layout/nav | Canvas UI base |
| Observability + rollout flags | backend + deploy config | Core behavior complete |

### Lanes

- Lane A: Schema/contracts -> Branch/fork -> Merge/retry
- Lane B: Canvas shell -> Advanced controls
- Lane C: Observability/rollout wiring (after A stabilizes)

### Merge Conflict Risk

- Lane A and Lane C overlap in backend operational boundaries.
- Lane A and Lane B depend on stable shared payload contracts.

## Outside Voice Summary

- Attempted Codex outside-voice run failed due authentication.
- Fallback independent review was completed via subagent.
- Three tension points were raised; all were rejected in favor of current plan direction:
  1. Sequence correctness before advanced UX.
  2. Deep ACL matrix in v1.
  3. Simplify data model for alpha.

## TODO Decisions

Accepted to add to `TODOS.md`:

1. Merge-queue incident runbook.
2. Synthetic branch-density load harness (30/100/300 branches).
3. Admin merge-event replay tool with safe mode.

## Completion Summary

- Step 0 scope challenge: completed, full-scope retained.
- Architecture review: 3 issues resolved.
- Code quality review: 2 issues resolved.
- Test review: diagram produced, high-value gaps identified.
- Performance review: 2 issues resolved.
- Outside voice: run (fallback path), tensions resolved.
- Residual top risk: limited test strategy for interaction-heavy flows.

