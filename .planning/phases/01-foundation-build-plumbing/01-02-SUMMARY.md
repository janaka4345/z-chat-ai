---
phase: 01-foundation-build-plumbing
plan: "02"
subsystem: ui
tags: [tanstack-query, tailwind, vitest, design-tokens]

requires: []
provides:
  - DESIGN-aligned global CSS (Manrope, Fraunces, IBM Plex Mono, teal accent)
  - QueryClientProvider using router context queryClient
  - Static three-region shell on `/` per 01-UI-SPEC
  - Vitest smoke for shell + QueryClientProvider
  - Root README bring-up
affects: [phase-5-ui]

tech-stack:
  added: []
  patterns: [Root route component + shellComponent split for TanStack Start]

key-files:
  created:
    - frontend/src/lib/home-shell.tsx
    - frontend/src/lib/query-client-shell.test.tsx
    - frontend/src/test/setup.ts
    - frontend/.env.example
    - README.md
  modified:
    - frontend/src/styles.css
    - frontend/src/integrations/tanstack-query/root-provider.tsx
    - frontend/src/routes/__root.tsx
    - frontend/src/routes/index.tsx
    - frontend/src/router.tsx
    - frontend/vite.config.ts
    - frontend/package.json
    - frontend/pnpm-lock.yaml

key-decisions:
  - "Moved `Home` UI to `lib/home-shell.tsx` so route modules stay lean and TanStack Router does not warn about non-code-split exports from route files."
  - "Switched `vite.config.ts` to `defineConfig` from `vitest/config` so `test` options type-check under TypeScript."

patterns-established:
  - "Shell layout uses explicit DESIGN hex values in utility classes for Phase 1 wireframe fidelity."

requirements-completed: [FOUND-01, FOUND-02, FOUND-08]

duration: 50min
completed: 2026-05-10
---

# Phase 1: Foundation — Plan 02 Summary

Frontend foundation: tokens and fonts match `DESIGN.md`, TanStack Query wraps the routed tree with the same `QueryClient` as `getContext()`, `/` shows History · Canvas · Transcript with locked copy, Vitest guards the shell, and the root README documents bring-up.

## Task Commits

1. **Task 1: styles.css** — `95ee47d`
2. **Task 2–3: provider + shell** — `4bd3b40`
3. **Task 4: Vitest** — `1008830`
4. **Task 5: README** — `df4c6df`

## Verification

- `frontend`: `tsc --noEmit` — PASS  
- `frontend`: `vitest run` — PASS  

## Notes

- `pnpm exec` may trigger a deps check that errors on ignored `msw` build scripts; `node_modules/.bin/tsc` / `vitest` run clean.

## Self-Check: PASSED
