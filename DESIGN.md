# Design System — Branching Chat Canvas

## Product Context

- **What this is:** A web app that turns linear AI chat into a navigable branch topology on an infinite canvas: fork threads, explore detours, merge insights back, and re-orient with minimap and breadcrumbs.
- **Who it's for:** Solo deep-dive learners (user-zero wedge), not team collaboration in v1.
- **Space/industry:** AI conversation UX × infinite canvas / spatial productivity tools (peers include branching chat patterns, Obsidian-style canvases, diagram tools).
- **Project type:** Data-dense web application with a spatial hero surface (canvas) and disciplined application chrome.

## Aesthetic Direction

- **Direction:** Topo-utilitarian with subtle editorial warmth (map-like, instrument-grade, not playful whiteboard).
- **Decoration level:** Intentional minimal (spatial texture on canvas only; no decorative blobs or hero illustration clichés).
- **Mood:** Calm, trustworthy, orientation-forward. The product should feel like serious tooling for thought, not a viral consumer toy.
- **Reference patterns:** Branching chat UX guides (explicit fork, inheritance, merge); canvas minimap and viewport conventions from productivity canvases; density posture closer to Obsidian-style restraint than Miro-style chrome.

## Typography

- **Display/Hero:** **Fraunces** (variable opsz). Use for thread titles, major landmarks, empty-state headlines. Rationale: distinctive without gimmick; signals “chapter breaks” in a learning journey.
- **Body:** **Manrope.** Primary UI and reading comfort at panel widths; pairs cleanly with Fraunces.
- **UI/Labels:** Same as body (Manrope), weight hierarchy for emphasis.
- **Data/Tables:** **IBM Plex Mono** with `font-variant-numeric: tabular-nums` for branch IDs, depths, token counts, timestamps.
- **Code:** **IBM Plex Mono** (inline code and technical excerpts align with data layer).
- **Loading:** Google Fonts CDN for preview; in production prefer self-hosted subsets or `font-display: swap` with fallbacks.
- **Scale (rem):** xs 0.75 / sm 0.875 / base 0.9375 / md 1 / lg 1.125 / xl 1.25 / display sm 1.5 / display lg 2 / display xl 2.25 (tune per viewport).

**Implementation note:** Retire default **Inter** as the primary sans once Manrope is wired everywhere; Inter remains available only if explicitly requested for compatibility.

## Color

- **Approach:** Restrained (one navigational accent, neutrals carry structure).

| Token | Light | Usage |
|-------|-------|--------|
| Canvas field | `#F4F5F7` | Infinite canvas background |
| Surface | `#FFFFFF` | Panels, cards, nodes |
| Text primary | `#0F1419` | Primary copy |
| Text muted | `#5C6B7A` | Metadata, hints |
| Accent | `#0D9488` | Active branch, focus ring, primary CTA |
| Accent hover | `#0F766E` | Hover states (light) |
| Amber | `#CA8A04` | Sparse secondary emphasis (merge/sync cues) |
| Danger | `#DC2626` | Errors, destructive |
| Border | `#E2E5EA` | Dividers, node outlines |

- **Dark mode:** Background `#12151A`, surface `#1A1F26`, text `#E8EAEF`, muted `#94A3B8`, accent `#14B8A6` (slightly brighter than light for contrast), borders `#2A3140`. Reduce perceived saturation ~15% on large accent fills versus light mode.

- **Semantic:** Success aligns with accent teal for positive merge/sync; warning uses amber; error uses danger; info uses muted slate backgrounds (avoid loud blues).

**Anti-patterns:** Purple-gradient heroes, rainbow accent scatter, default “AI SaaS violet” as primary without semantic role.

## Spacing

- **Base unit:** 4px.
- **Density:** Comfortable-compact in panels; slightly looser padding on canvas-mounted nodes for legibility at zoom.
- **Scale:** 2xs 2px · xs 4px · sm 8px · md 12px · lg 16px · xl 24px · 2xl 32px · 3xl 48px.

## Layout

- **Approach:** Hybrid — grid-disciplined chrome (header, side panels); free spatial layout on canvas.
- **Grid:** 12 columns at ≥1024px; collapse to single column on narrow viewports with canvas full-bleed where possible.
- **Max content width:** 1120px for marketing or docs-style pages; canvas is unconstrained.
- **Border radius:** sm 6px (inputs, chips), md 10px (cards), lg 14px (panels), full pill for counts and status chips only.

## Motion

- **Approach:** Minimal-functional.
- **Easing:** Enter `ease-out`, exit `ease-in`, spatial pan/zoom `ease-in-out`.
- **Duration:** Micro 50–100ms · short 150–220ms · medium 250–400ms (avoid long choreography on nodes).

## Decisions Log

| Date | Decision | Rationale |
|------|----------|-----------|
| 2026-05-09 | Initial design system (`DESIGN.md`) | Established topo-utilitarian direction, teal navigational accent, Fraunces + Manrope + IBM Plex Mono stack after `/gstack-design-consultation` + competitive pattern scan |
| 2026-05-09 | Deprecate Inter as default sans | Inter is category-generic; Manrope matches instrument-like positioning |
