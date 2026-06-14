---
phase: 05b-canvas-chat-node-integration
plan: "05b-10"
type: execute
wave: 8
depends_on:
  - 05b-08
  - 05b-09
files_modified:
  - .planning/phases/05b-canvas-chat-node-integration/05b-MANUAL-QA.md
  - .planning/phases/05b-canvas-chat-node-integration/05b-UAT.md
autonomous: false
requirements:
  - CAN5B-12
must_haves:
  truths:
    - "Manual QA items 1–6 and 10 re-run after gap fixes with pass/fail recorded in 05b-MANUAL-QA.md"
    - "05b-UAT.md updated to reflect re-test results for fixed items"
  artifacts:
    - path: .planning/phases/05b-canvas-chat-node-integration/05b-MANUAL-QA.md
      provides: "Signed manual QA rows for gap-closure verification"
  key_links:
    - from: .planning/phases/05b-canvas-chat-node-integration/05b-MANUAL-QA.md
      to: 05b-08 and 05b-09 fixes
      via: "human re-walk of UAT failures"
      pattern: "Pass\\?"
---

<objective>

**Human checkpoint** — re-run manual QA for UAT failures fixed by **05b-08** and **05b-09** (items 1–6, 10). Record results and update UAT status for phase close-out.

**Purpose:** Phase 5b cannot close until human verifies fitView, minimap, fork hover, handle drift, and shell height — automation already green; gap fixes need sign-off.

**Output:** Updated `05b-MANUAL-QA.md` checkmarks + `05b-UAT.md` re-test section.

</objective>

<execution_context>

@D:/z-chat-ai/.cursor/get-shit-done/workflows/execute-plan.md
@D:/z-chat-ai/.cursor/get-shit-done/templates/summary.md

</execution_context>

<context>

@.planning/phases/05b-canvas-chat-node-integration/05b-MANUAL-QA.md
@.planning/phases/05b-canvas-chat-node-integration/05b-UAT.md
@.planning/phases/05b-canvas-chat-node-integration/05b-VERIFICATION.md

</context>

<tasks>

<task type="checkpoint">

<name>Task 1: Run automated gate before manual walk</name>

<files>
.planning/phases/05b-canvas-chat-node-integration/05b-MANUAL-QA.md
</files>

<read_first>

- `.planning/phases/05b-canvas-chat-node-integration/05b-MANUAL-QA.md` — automated gate commands
- `05b-08-SUMMARY.md` and `05b-09-SUMMARY.md` (after execution)

</read_first>

<action>

1. With backend on `:8000` and `pnpm dev` on `:3000`, run:
   ```bash
   cd frontend && pnpm test --run
   cd backend && uv run pytest tests/test_api_read_routes.py -q
   ```
2. Confirm both exit 0 (backend test may skip without Postgres — note in QA notes if skipped).
3. Do not proceed to manual walk if frontend suite fails.

</action>

<acceptance_criteria>

- Frontend Vitest full suite exits 0
- User confirms automated gate green before manual items

</acceptance_criteria>

</task>

<task type="checkpoint">

<name>Task 2: Re-run manual QA items 1–6 and 10</name>

<files>
.planning/phases/05b-canvas-chat-node-integration/05b-MANUAL-QA.md
</files>

<read_first>

- `.planning/phases/05b-canvas-chat-node-integration/05b-MANUAL-QA.md` — rows 1–6, 10
- `.planning/phases/05b-canvas-chat-node-integration/05b-UAT.md` — prior failure descriptions for comparison

</read_first>

<action>

Walk each row in **`05b-MANUAL-QA.md`** items **1, 2, 3, 4, 5, 6, 10** at `http://localhost:3000/` with a thread that has **3+ branches** and at least one **multi-fork** assistant message.

For each row: mark **Pass?** column ✅ or ❌ and add **Date**.

Items **7, 8, 9** remain optional (user may complete later) — do not block on them unless user chooses to run now.

If any item fails, record repro in **Notes / issues** section with item number.

</action>

<acceptance_criteria>

- Rows 1, 2, 3, 4, 5, 6, 10 in `05b-MANUAL-QA.md` have Pass? filled (✅ or ❌) and Date
- If all seven pass, user types **`approved`** in chat OR SUMMARY records sign-off

</acceptance_criteria>

</task>

<task type="checkpoint">

<name>Task 3: Update UAT artifact with re-test results</name>

<files>
.planning/phases/05b-canvas-chat-node-integration/05b-UAT.md
</files>

<read_first>

- `.planning/phases/05b-canvas-chat-node-integration/05b-UAT.md` — current diagnosed status
- `.planning/phases/05b-canvas-chat-node-integration/05b-MANUAL-QA.md` — Task 2 results

</read_first>

<action>

1. Append section **`## Gap Closure Re-test (05b-10)`** to **`05b-UAT.md`** with:
   - `retest_date: {ISO date}`
   - Per test 1–6, 10: `result: pass | issue | skipped` and one-line note
   - Updated **`Summary`** counts
2. If all gap items pass: set frontmatter **`status: passed`** (or `human_needed` only if 7–9 still pending and user accepts partial close — document decision).
3. Update **`05b-VERIFICATION.md`** human_verification block only if all manual items pass — change `status: passed` when user approves.

</action>

<acceptance_criteria>

- `05b-UAT.md` contains `## Gap Closure Re-test (05b-10)` section with results for tests 1–6, 10
- Summary block reflects new pass/issue counts

</acceptance_criteria>

</task>

</tasks>

<verification>

User confirms manual walk complete; automated suite still green.

</verification>

<success_criteria>

- Gap-closure UAT items re-tested and documented
- Phase 5b ready for `/gsd-verify-work 5b` close-out when items 1–6, 10 pass

</success_criteria>
