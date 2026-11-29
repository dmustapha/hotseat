# Hot Seat design system

Source of truth: the tokens at the top of `src/index.css` (palette block, then scale block) and the layout classes in `src/App.css`. This file documents them; it does not redefine them. A palette swap edits only the two `PALETTE` blocks.

Concept: an examiner's room. A dark, warm room with one lamp (amber) is the default; a light paper theme is opt-in from the footer. Colour is never the only signal: every status has text and a shape.

## Brand mark
Amber lamp dot (`.lamp`, 0.8rem, glow `--lamp-glow`) beside the serif wordmark "Hot Seat" (`.brand`, display font, 700). Files: `public/favicon.svg`, `public/logo.svg`, `public/apple-touch-icon.png` (180), `public/og-image.png` (1200x630). `brand.json` carries the same values.

## Palette
| Token | Dark (default) | Paper | Role |
|---|---|---|---|
| `--bg` | #12100d | #f5efe3 | page, under two soft radial glows |
| `--surface-1` | #1b1612 | #fbf8f1 | wells, inputs, board |
| `--surface-2` | #251e18 | #fffdf8 | cards |
| `--surface-3` | #30271f | #e9dfcc | buttons, lifted cards, selected tab |
| `--surface-hover` | #3a3025 | #ddd1ba | button hover |
| `--ink` / `--ink-2` | #f4ebde / #b9ab98 | #241d14 / #5a4d3d | text / secondary text |
| `--amber` | #e8a93a | #7a4a00 | accent text, links, focus ring |
| `--amber-fill` / `--amber-ink` | #e8a93a / #1b1206 | same | primary button, lamp |
| `--green` | #79c97d | #19601f | on device, credited |
| `--cloud` | #82b6ff | #174f98 | in the cloud |
| `--red` | #f59a92 | #9e2018 | failed, off, missed stamp |
Soft fills (`--*-soft`) are 10 to 14 percent tints of the accent; lines (`--*-line`, `--hairline`, `--hairline-strong`) are translucent. Paper uses a darker amber for text because the bright lamp amber fails on cream; the lamp and primary fill keep the bright amber in both themes.

## Type
Fonts are system stacks (nothing downloaded): display `'Iowan Old Style', Palatino, Georgia, serif` for h1, the examiner's question, the wordmark and point numerals; body `system-ui`; mono `ui-monospace` for chips and code.
Scale: `--fs-xs` 0.8125rem, `--fs-sm` 0.9375rem, `--fs-md` 1.0625rem (body, line-height 1.55), `--fs-lg` clamp(1.2rem..1.5rem), `--fs-xl` clamp(1.5rem..2.1rem), `--fs-display` clamp(2rem..3.4rem, tracking -0.025em). Sizes are rem so user zoom works.

## Spacing, radius, elevation, motion
- Spacing: `--space-1..6` = 0.25, 0.5, 0.75, 1, 1.5, 2.25 rem. Touch target `--touch` 2.75rem minimum.
- Radius by role: `--radius-sm` 6px (stamps, mark), `--radius-md` 10px (controls), `--radius-lg` 18px (cards), `--radius-full` (chips, switches, meter).
- Elevation, dark glow world: lighter surface steps plus layered shadow. `--elev-1` (cards), `--elev-2` (hover, lifted), `--glow-amber` (primary), `--well` (inset, inputs), `--focus-ring` (2px bg gap then 2px amber).
- Motion: `--ease` 150ms, `--ease-in` 200ms, opacity and transform only. `rise` 220ms (mark rows, strip results), `settle` (route chips). All disabled under `prefers-reduced-motion: reduce`.
- Layout: `.shell` max 72rem; breakpoints 480 (compact cards), 640 (2-col board), 900 (hero and steps), 1024 (4-col board, viva drawer, sticky bar when also 820px tall).

## Chip semantics
`.chip` is a mono pill with a leading shape. Never colour alone.
| Meaning | Class | Colour | Shape |
|---|---|---|---|
| On device | `.chip.on_device` (or `.ok`) | green | filled dot |
| In the cloud | `.chip.in_cloud` | blue | filled square |
| Locked, not yet run | `.chip` (default) | grey | filled dot |
| Disputed, needs a look | `.chip.warn` or `.draft`, and `.mark-row.disputed` edge | amber | filled dot |
| Off or failed | `.chip.off` or `.bad` | red | filled dot |
| Idle or not applicable | `.chip.idle` | grey | hollow ring |
Mark rows add a 4px left edge (`.credited` green, `.disputed` amber) next to a text state (`.state.tick`, `.state.amber`).

## Components (class names)
- Shell and a11y: `.shell`, `.skip` (skip link), `.sr-only`, `main[tabindex=-1]`.
- Routing bar: `.bar`, `.bar-top`, `.brand`, `.lamp`, `.nav`, `.status`, `.board-wrap`, `.board`, `.feat`, `.mode`, `.row-note`, `.ms`, `.why`.
- Buttons: `button` (default), `button.primary`, `button.quiet`, `button.big`, `.btn-link`, `.cta`, `.switch` (restyled checkbox), `.tabs` with `aria-selected`.
- Surfaces: `.card`, `.card.lifted`, `.callout`, `.error`, `.empty`, `.eyebrow`, `.help`.
- Home: `.hero-grid`, `.display`, `.lead`, `.who`, `.strip`, `.strip-result`, `.strip-actions`, `.kw` (`.grey`, `.green`), `.ask`, `.steps`, `.grid-2`, `.resume`, `.meter`.
- Rubric: `.meta`, `.counts`, `.points`, `.notes`, `.notes-text`.
- Viva: `.viva-head`, `.score`, `.viva-grid`, `.examiner-card`, `.examiner`, `.progress-line`, `.answer`, `.hedge`, `.mic`, `.tray`, `.done`, `.drawer`.
- Mark sheet: `.marks`, `.mark-row` (`.credited`, `.disputed`), `.mark-head`, `.state`, `.quote`, `.stamp`, `.appeal`, `.appeal-text`.
- Drawer and diagnostics: `.jobs`, `.job-state`, `.meter-line`, `.report-items`, `.cal`, `.progress`, `.label`.
- Footer and close: `.foot`, `.foot-links`, `.limits`, `.closing`, `.closing-rule`, `.closing-back`.

## Contrast (WCAG 2.x)
Computed by `node docs/contrast-check.mjs` (tokens copied from `src/index.css`; translucent chip fills composited over the surface they sit on). Every pair used for text passes AA (4.5:1).
| Pair | Dark | Paper |
|---|---|---|
| ink on bg / surface-1..3 | 16.09 / 15.20 / 13.92 / 12.39 | 14.54 / 15.70 / 16.38 / 12.60 |
| ink-2 on bg / s1 / s2 / s3 | 8.45 / 7.98 / 7.31 / 6.51 | 7.15 / 7.72 / 8.06 / 6.20 |
| ink-2 on surface-hover | 5.73 | 5.42 |
| amber on bg / s1 / s2 / s3 | 9.20 / 8.69 / 7.96 / 7.08 | 6.53 / 7.05 / 7.36 / 5.66 |
| amber-ink on amber-fill (primary) | 8.95 | 8.95 |
| green chip (on s3 / s2) | 5.63 / 6.35 | 4.89 / 6.26 |
| red chip | 5.61 / 6.33 | 5.07 / 6.51 |
| cloud chip | 5.46 / 6.16 | 5.25 / 6.75 |
| amber chip | 5.34 / 6.04 | 4.79 / 6.12 |
Minimum: 4.79 (paper, amber chip on surface-3). `src/ui/design.test.ts` guards the same rule in CI.

## Do
- Reference tokens only; add a role token before adding a literal.
- Pair every status colour with text and a shape.
- Keep a 2.75rem touch target and the amber `--focus-ring` on every control.
- Give cards elevation (surface step plus shadow), never a flat border alone.
- Animate opacity and transform only, under 250ms, behind `prefers-reduced-motion`.
- Name the route (on device or cloud) wherever a result appears.

## Do not
- Do not use `--amber` text on paper without the darker paper value, or the bright amber for small text on light surfaces.
- Do not add web fonts, marquees, tickers, or decorative flat colour bands.
- Do not use red for "wrong answer" shaming; red marks a missed point or a failed run only.
- Do not hide the cloud route or imply a cloud result is on device.
- Do not use em dashes in copy.
