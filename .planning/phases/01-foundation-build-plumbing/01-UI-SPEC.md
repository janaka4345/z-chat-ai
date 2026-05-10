---
phase: 1
slug: foundation-build-plumbing
status: approved
shadcn_initialized: true
preset: base-nova (components.json — style base-nova, neutral base, cssVariables)
created: 2026-05-10
reviewed_at: 2026-05-10
---

# Phase 1 — UI Design Contract

> Visual and interaction contract for **Foundation & Build Plumbing** frontend work. Static three-region shell on `/` only; no branch topology, streaming UI, or canvas virtualization. Sources: `DESIGN.md` (locked), `01-CONTEXT.md` D-01–D-12, `REQUIREMENTS.md` FOUND-01/02.

---

## Design System

| Property | Value |
|----------|-------|
| Tool | shadcn (initialized) |
| Preset | `base-nova` via `frontend/components.json` |
| Component library | Base UI (`@base-ui/react`) — shadcn base-nova stack |
| Icon library | Lucide (`lucide-react`) — sparse use in Phase 1 (chrome affordances only if needed) |
| Font | **Manrope** body/UI labels; **Fraunces** display for major shell landmarks (e.g. region titles); **IBM Plex Mono** for technical placeholders (IDs, env hints) per `DESIGN.md` |

---

## Spacing Scale

Declared values (multiples of **4**; Phase 1 layout uses this ladder only):

| Token | Value | Usage |
|-------|-------|-------|
| xs | 4px | Icon gaps, tight inline padding |
| sm | 8px | Compact stack gaps between placeholder lines |
| md | 16px | Default padding inside panel placeholders |
| lg | 24px | Gutters between the three shell regions |
| xl | 32px | Outer page inset from viewport edge |
| 2xl | 48px | Reserved for future hero spacing — unused in Phase 1 unless README link band added |
| 3xl | 64px | Major vertical rhythm breaks — optional for empty-state blocks only |

**Exceptions:** None. Finer rhythm inside panels (e.g. 12px) must still resolve to multiples of 4px (8+4 composition) — no odd-pixel layout grids.

---

## Typography

Three sizes, **two weights** (400 and 600 only) per checker contract:

| Role | Size | Weight | Line height | Face |
|------|------|--------|-------------|------|
| Body (incl. rail labels via color/tracking, not a smaller px) | 15px (0.9375rem) | 400 | 1.5 | Manrope |
| Heading (section titles inside panels) | 20px (1.25rem) | 600 | 1.25 | Manrope |
| Display (three-region shell titles / IA landmarks) | 24px (1.5rem) | 600 | 1.2 | Fraunces |

**IBM Plex Mono:** Use at **15px / 400** only for inline technical tokens (e.g. file paths in error copy) — same size as body, second family for data/code distinction without adding a fourth font size to the scale.

---

## Color

| Role | Value | Usage |
|------|-------|--------|
| Dominant (~60%) | `#F4F5F7` (Canvas field) | App background behind panels; canvas region fill |
| Secondary (~30%) | `#FFFFFF` (Surface) + border `#E2E5EA` | History rail and transcript panels; cards |
| Accent (~10%) | `#0D9488` (light) | **Reserved for:** primary in-app link or focus ring on the single optional setup CTA; active keyboard focus outline on interactive stubs; **not** for static region borders or body text |
| Accent hover | `#0F766E` | Hover on accent-controlled interactive elements only |
| Muted text | `#5C6B7A` | Placeholder descriptions, IA labels |
| Primary text | `#0F1419` | Headings and primary copy |
| Destructive | `#DC2626` | Reserved for future destructive flows — **no destructive UI in Phase 1** |

**Dark mode:** Not required for Phase 1 deliverable; if class hooks exist, defer full parity to a later UI phase unless FOUND work explicitly adds theme toggle.

---

## Copywriting Contract

| Element | Copy |
|---------|------|
| Primary CTA | **"Open local setup guide"** — specific verb + noun; targets root README setup section (anchor or route TBD in plan). Only one accent-styled link/button in the shell footer or canvas footnote. |
| Empty state heading (canvas region) | **"Canvas preview"** |
| Empty state body (canvas region) | **"Branch nodes and zoom ship later. Confirm spacing, fonts, and teal accent match the design contract here."** |
| History rail heading | **"History"** (label style; subtitle optional: **"Threads appear in Phase 2+"**) |
| Transcript heading | **"Transcript"** (subtitle optional: **"Messages render here after chat lands"**) |
| Error state (misconfigured frontend env) | **"Configuration problem"** + path: **"Fix values in `.env` per `frontend/src/env.ts`, then restart `pnpm dev`."** |
| Destructive confirmation | **None in Phase 1** — N/A |

---

## Visual hierarchy (Dimension 2)

1. **Focal:** Center **Canvas** region (largest area, lightest field color) draws the eye first.  
2. **Secondary:** **History** and **Transcript** rails (equal visual weight, surface panels).  
3. **Tertiary:** Optional setup link / metadata line at bottom of canvas or global strip.

Icon-only controls: **Avoid in Phase 1.** If an icon appears next to text, pair with visible text label.

---

## Motion

Per `DESIGN.md`: **minimal-functional** — Phase 1 shell may use **no** entrance animations, or at most **50–100ms** opacity on first paint if needed for hydration; no spatial motion on placeholders.

---

## Registry Safety

| Registry | Blocks Used | Safety Gate |
|----------|-------------|-------------|
| shadcn official | Existing `#/components/ui/*` only as needed for layout primitives (e.g. `Button` if CTA is button-styled) | not required |
| Third-party custom registries | **None for Phase 1** — do not add new installs from `@ai-elements` or other URLs during this phase | N/A (`components.json` lists `@ai-elements` for future phases; no Phase 1 task pulls registry blocks without a future vetting sub-run) |

---

## Checker Sign-Off

- [x] Dimension 1 Copywriting: PASS
- [x] Dimension 2 Visuals: PASS
- [x] Dimension 3 Color: PASS
- [x] Dimension 4 Typography: PASS
- [x] Dimension 5 Spacing: PASS
- [x] Dimension 6 Registry Safety: PASS

**Approval:** approved 2026-05-10
