# Testing Patterns

**Analysis Date:** 2026-05-10

## Test framework

**Runner:**

- **Vitest** `^4.1.5` (devDependency in `frontend/package.json`).
- **Config:** `frontend/vite.config.ts` sets `test.passWithNoTests: true` so `pnpm test` exits **0** while no `*.test` / `*.spec` files exist (Vitest’s default is exit **1** with “No test files found”). Other Vitest options remain defaults.

**Assertion / DOM library:**

- **`@testing-library/react`** `^16.3.0` and **`@testing-library/dom`** `^10.4.1`** — intended for component testing.
- **Environment:** **`jsdom`** `^28.1.0`** — typical DOM environment for React tests.

**Run commands (from `frontend/`):**

```bash
pnpm install          # Install deps (uses pnpm lockfile)
pnpm test             # vitest run — CI-style single run per frontend/package.json
```

**Watch mode / coverage (not yet scripted):**

```bash
pnpm exec vitest      # Default watch mode (add explicit script if the team wants it)
pnpm exec vitest run --coverage   # Requires @vitest/coverage-v8 (or similar) to be added
```

Document `frontend/README.md` § Testing points authors to `pnpm test` for Vitest.

## Test file organization

**Location:**

- **No `*.test.*` or `*.spec.*` files** exist under `frontend/` at analysis time — the stack is **ready** (Vitest + Testing Library + jsdom) but **tests are not yet authored**.

**Naming (recommended when adding tests):**

- **Co-locate** next to the module under test **or** use `frontend/src/**/__tests__/*.test.tsx` — pick one convention for the repo; co-location matches common Vite + Vitest habits.

**Pattern:**

```
frontend/src/components/ui/button.test.tsx    # example co-located name (not present yet)
frontend/src/lib/utils.test.ts                 # example for pure utilities
```

## Test structure

**Suite organization:**

- **Not yet established** — when adding tests, use Vitest’s **`describe` / `it` or `test`** blocks and Testing Library’s **`render`, `screen`, `userEvent`** (install `@testing-library/user-event` if interaction fidelity beyond `fireEvent` is needed; it is not currently a direct dependency).

**Example pattern to adopt (illustrative only):**

```typescript
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Button } from '#/components/ui/button.tsx'

describe('Button', () => {
  it('renders', () => {
    render(<Button type="button">Label</Button>)
    expect(screen.getByRole('button', { name: 'Label' })).toBeTruthy()
  })
})
```

**Patterns:**

- **Setup:** use `beforeEach` to reset QueryClient or router context if tests wrap TanStack Router or React Query providers.
- **Teardown:** prefer Testing Library’s automatic cleanup from `render`; dispose any custom providers if added.

## Mocking

**Framework:**

- **Vitest** provides **`vi.fn`**, **`vi.mock`**, **`vi.spyOn`** — standard choice for this stack.
- **`@vitest/mocker`** appears in the lockfile as part of Vitest’s dependency graph; **MSW** (`msw`) is referenced in `frontend/pnpm-lock.yaml` / `pnpm.onlyBuiltDependencies` — useful for **HTTP mocking** once API routes and `fetch` usage grow.

**Patterns:**

```typescript
import { vi } from 'vitest'

vi.mock('#/env', () => ({ env: { VITE_APP_TITLE: 'Test' } }))
```

**What to mock:**

- **Network:** prefer MSW for integration-style tests; use `vi.stubGlobal('fetch', ...)` only for small unit cases.
- **Environment:** mock `frontend/src/env.ts` or specific modules rather than mutating `import.meta.env` unless using Vitest’s `define` / env fixtures.

**What NOT to mock:**

- **Presentational UI** under test — assert on DOM roles and accessible names from `frontend` components using Testing Library queries.

## Fixtures and factories

**Test data:**

- **No shared factories** exist yet. **Add** small builders under e.g. `frontend/src/test/factories.ts` (create when first needed) for `UIMessage` shapes from the `ai` package if testing `frontend/src/components/ai-elements/message.tsx`.

**Location:**

- **Suggested:** `frontend/src/test/` for shared helpers, MSW handlers, and custom renders (`renderWithProviders`).

## Coverage

**Requirements:** **None enforced** in `frontend/package.json` scripts or CI configs found in-repo.

**View coverage (after adding a provider):**

```bash
pnpm add -D @vitest/coverage-v8
pnpm exec vitest run --coverage
```

## Test types

**Unit tests:**

- **Target:** pure functions (`frontend/src/lib/utils.ts`), small hooks, and isolated components with mocked providers.

**Integration tests:**

- **Target:** route loaders, TanStack Query + Router composition — wrap with **`RouterProvider`** / **`QueryClientProvider`** test utilities when those flows exist.

**E2E tests:**

- **Not used** — no Playwright/Cypress config detected.

## Backend (Python)

**Runner:** **Not configured** — `backend/pyproject.toml` has no `pytest`, `httpx`, or test extra; **no `tests/` tree** or `*_test.py` files.

**When adding backend tests:**

- Add **pytest** (and **httpx** for async FastAPI) to project optional dev deps or a `[dependency-groups]` / tool-specific section as chosen by the team.
- Place tests under `backend/tests/` with `test_*.py` naming and mirror package structure once `backend/` is refactored from a single `main.py` into a package.

## Common patterns

**Async testing:**

```typescript
import { describe, it, expect } from 'vitest'

it('resolves', async () => {
  await expect(Promise.resolve(1)).resolves.toBe(1)
})
```

**Error testing:**

```typescript
import { describe, it, expect } from 'vitest'

it('throws on invalid use', () => {
  expect(() => {
    // render hook without provider, etc.
  }).toThrow()
})
```

## CI

- **No `.github/workflows/*.yml`** test jobs were found in this workspace snapshot — wire `pnpm test` into CI when pipelines are added.

---

*Testing analysis: 2026-05-10*
