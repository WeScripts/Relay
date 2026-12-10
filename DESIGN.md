---
version: "1.0.0"
name: "Relay — AI Coding Agent Monitor"
description: "High-density, developer-first observability aesthetic pairing crisp light/dark surfaces with semantic status tokens and monospace telemetry."
license: "MIT"
spec: "https://github.com/voltagent/awesome-design-md"
colors:
  primary: "#4F46E5"          # indigo-600 (light primary CTA)
  primary-dark: "#6366F1"     # indigo-500 (dark primary CTA & focus ring)
  canvas: "#F8FAFC"           # slate-50 (light app background)
  canvas-dark: "#020617"      # slate-950 (dark app background)
  surface: "#FFFFFF"          # white (cards, drawers, modals)
  surface-dark: "#0F172A"     # slate-900 (dark cards, drawers, modals)
  hairline: "#E2E8F0"         # slate-200 (light 1px borders)
  hairline-dark: "#1E293B"    # slate-800 (dark 1px borders)
  ink: "#0F172A"              # slate-900 (primary light text)
  ink-muted: "#64748B"        # slate-500 (timestamps, metadata)
  ink-dark: "#F8FAFC"         # slate-50 (primary dark text)
  status-working: "#0EA5E9"   # sky-500 (pulsing active step)
  status-done: "#10B981"      # emerald-500 (completed step)
  status-error: "#F43F5E"     # rose-500 (failure / danger)
  status-blocked: "#F59E0B"   # amber-500 (blocked step)
  status-waiting: "#8B5CF6"   # violet-500 (waiting_user approval gate)
  status-skipped: "#94A3B8"   # slate-400 (skipped step)
  status-canceled: "#A1A1AA"  # zinc-400 (canceled step)
  status-note: "#6366F1"      # indigo-500 (meta notes & file locks)
typography:
  sans: "Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
  mono: "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
  scale:
    display: { size: "1.25rem", weight: 600, lineHeight: "1.75rem", tracking: "-0.02em" }
    heading: { size: "0.9375rem", weight: 600, lineHeight: "1.375rem", tracking: "-0.01em" }
    body: { size: "0.875rem", weight: 400, lineHeight: "1.375rem", tracking: "0" }
    caption: { size: "0.75rem", weight: 500, lineHeight: "1rem", tracking: "0.01em" }
    mono-badge: { size: "0.6875rem", weight: 500, lineHeight: "1rem", tracking: "0" }
spacing:
  base: 4
  card-padding: "16px"
  compact-gap: "8px"
  section-gap: "24px"
rounded:
  sm: "6px"
  md: "8px"    # rounded-lg (buttons, inputs, badges)
  lg: "12px"   # rounded-xl (cards, drawers, modals)
  pill: "9999px"
---

# Relay Design System (`DESIGN.md`)

> Written in the [`awesome-design-md`](https://github.com/voltagent/awesome-design-md) format so AI coding agents and human contributors share a single source of truth for Relay's visual language.

## 1. Visual Direction

Relay favors **clarity and signal density over decoration**. Modeled after modern developer observability consoles (Linear, Vercel, Raycast), every surface uses crisp `1px` hairline borders (`{colors.hairline}` / `{colors.hairline-dark}`), high-contrast typography, and disciplined semantic color reserved strictly for step status and primary actions.

## 2. Typography Principles

- **UI & Prose (`{typography.sans}`)**: Use `Inter` for navigation, filter controls, summaries, and headings. Apply tight negative tracking (`-0.02em`) on header titles and tabular numbers (`tabular-nums`) on all step counters, durations, and token metrics.
- **Telemetry & Code (`{typography.mono}`)**: Use `JetBrains Mono` for file paths, `/api/...` routes, commit SHAs, HTTP status codes, and generated prompts.
- **Semantic Token Highlighting**: Inside step messages (`TimelineItem`), highlight `[Role]` prefixes, file paths, `/api/...` endpoints, and HTTP status codes inline so operators can scan logs without reading full sentences.

## 3. Layout, Grid & Spacing

- **Viewport & Container**: Configurable page width container (`Standard`, `Wide`, `Full Width`, `Full No-Limit`, and `Custom px` from `640px` to `3840px`) with `16px`–`24px` horizontal gutters and a sticky top navigation bar housing tab switches (**Stream**, **Runs**, **Velocity**, **AI Prompt**, **API Guide**), SSE connection indicator, and theme toggle.
- **4px Base Grid**: All gaps and paddings derive from `4px` increments (`8px` compact control gaps, `16px` card padding, `24px` section separation).
- **Stream Ergonomics**: Long multi-line updates (e.g., milestone closeouts) collapse cleanly with an inline expand toggle; live SSE updates respect an **Auto-refresh: Live / Paused** toggle so reading never jumps mid-inspection.

## 4. Color & Contrast Rules

- **Keep Primary Scarce**: `{colors.primary}` (`#4F46E5`) is reserved for the primary CTA in a view (e.g., **Compose** or **Copy Prompt**) and active focus rings (`focus-visible:ring-2`). Secondary actions use `{colors.surface}` with `{colors.hairline}` borders.
- **Strict Semantic Status Mapping**: Never invent ad-hoc status colors. Every `StepStatus` maps 1:1 to `STATUS_META` in `src/lib/status.ts`:
  - `working` → Sky (`#0EA5E9`) with pulsing indicator dot
  - `done` → Emerald (`#10B981`)
  - `error` → Rose (`#F43F5E`)
  - `blocked` → Amber (`#F59E0B`)
  - `waiting_user` → Violet (`#8B5CF6`) with pulsing indicator dot
  - `skipped` → Slate (`#94A3B8`)
  - `canceled` → Zinc (`#A1A1AA`)
  - `note` → Indigo (`#6366F1`)
- **Dual Theme Parity (Dark Default)**: Dark mode (`slate-950` canvas, `slate-900` surface, `html.dark { color-scheme: dark; }`) is active by default, with full support for Light (`slate-50` canvas, `white` surface) and System modes.
- **Status-Coded Cards & Table Rows**: Both `TimelineItem` cards and `StreamTable` rows support optional 4px left-accent status borders and subtle tinted surfaces (`colorCodedCards = true` by default).
- **Adjustable Density & Font Scale**: Stream supports `tight` / `cozy` / `normal` / `relaxed` density and `xs` (`11.5px`) / `sm` (`13px`) / `base` (`14.5px`) / `lg` (`16px`) typography presets.

## 5. Component Specifications

- **Buttons (`src/components/ui/Button.tsx`)**:
  - Variants: `primary`, `secondary`, `ghost`, `danger`.
  - Sizes: `sm` (`h-7 px-2.5 text-xs`), `md` (`h-9 px-3.5 text-sm`).
  - Radius: `rounded-lg` (`8px`), `font-medium`, `focus-visible:ring-2 focus-visible:ring-indigo-500`.
- **Cards & Drawers (`Card.tsx`, `Drawer.tsx`, `Modal.tsx`)**:
  - `rounded-xl` (`12px`), `1px` border (`border-slate-200 dark:border-slate-800`), minimal or zero drop shadow in dark mode.
- **Status & Role Badges (`Badge.tsx`)**:
  - Pill or `rounded-md` chips with `1px` tinted borders and optional animated status dot (`animate-pulse` only for active `working` and `waiting_user` states).

## 6. Implementation Constraints

- Do not add heavy drop shadows, glassmorphism, or decorative gradients to data cards.
- Keep `src/lib/status.ts` as the single source of truth for status labels, colors, and relative time formatting.
- Verify all UI changes with `npm run lint`, `npm test`, and `npm run build`.
