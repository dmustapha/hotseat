# Hot Seat design system

Source of truth: the tokens at the top of `src/index.css` (two palette blocks, then the scale block) and the layout classes in `src/App.css`. This file documents what shipped, extracted from that code on 2026-11-30 after three design directions were built and compared. It does not redefine anything. A palette swap edits only the two `PALETTE` blocks.

## Identity
- **World statement:** the quiet room where a strict examiner reads your own words back to you and refuses to give a mark you cannot quote. Late-night revision, one honest voice, nothing flattering.
- **Accent:** one hue, the red pen. `--pen-fill` #b83a22 for fills, `--pen` #a8321b for text and lines (darker so it clears 4.5:1 on every paper surface). Every tint is an opacity step of the same hue (`--pen-soft` 10 percent, `--pen-line` 55 percent). The semantic route colours (green, blue) are status colours, not a second brand hue.
- **Signature element: the red-pen receipt.** A mark appears as the examiner's red underline under the exact words of YOUR answer that earned it (`mark` / `.script-quote`), with the point's "Your words" quote beside it. It is visible in the first viewport on Home (the word "bluff" is underlined in the headline) and is the thing a person describes afterwards: "it underlines what I actually said".
- **Second signature: the route slip.** A captioned table that says which path decided each feature (laptop or cloud) with a big latency number, drawn as stamps. It must stay legible in a 1080p screen recording.
- **Invariant phrase:** "No quote, no mark." (reused verbatim in the UI, README, JUDGES.md and the Devpost text).
- **Dark must re-earn its place** (a design rule): the light paper direction scored 22 against 19 for the dark one when three directions were compared, so paper is the default and the dark lamp look is an opt-in alternate theme.

## Logo
- **Mark:** a chair in side view in round-capped line (tall back post, short front leg, one rail); the seat is a single thick red pen stroke. Hot seat is the chair, the red pen is the examiner. It stays legible at 16px.
- **Wordmark:** "Hot" in Fraunces 800 roman (ink), "Seat" in Fraunces 800 italic (red pen), outlined to paths so the SVG needs no font.
- **Files:** `public/logo.svg` (lockup), `logo-dark.svg`, `logo-mark.svg`, `logo.png` (512), `favicon.svg`, `favicon.ico` (16/32/48), `apple-touch-icon.png`, `og-image.png` (1200x630). In the app: `src/ui/LogoMark.tsx` in the header and on the closing card.
- Clear space: the stroke width of the seat on every side. Never recolour the seat; never stretch.

## Tokens
### Palette (default: marked script, paper)
| Token | Paper (default) | Dark lamp (opt-in) | Role |
|---|---|---|---|
| `--bg` | #ece3ce | #12100d | the desk (darker than the sheet so the page lifts), under a top light and faint ruled lines |
| `--surface-1` | #fbf7ec | #1b1612 | the page (sheet) |
| `--surface-2` | #fffdf6 | #251e18 | cards, route slip, margin notes |
| `--surface-3` | #ece3cf | #30271f | buttons, selected tab |
| `--surface-hover` | #ddd1b6 | #3a3025 | button hover |
| `--ink` / `--ink-2` | #231c13 / #5b4e3c | #f4ebde / #b9ab98 | text, secondary text |
| `--slate` | #5f543f | #b0a28e | captions, idle chips |
| `--pen` / `--pen-fill` | #a8321b / #b83a22 | #e8a93a / #e8a93a | the one accent |
| `--green` | #1a5e26 | #79c97d | on device, credited |
| `--cloud` | #184a8c | #82b6ff | in the cloud |
| `--red` | #a8321b | #f59a92 | failed, locked, no quote |
Contrast: every text pair is checked at 4.5:1 or better in both themes by `src/ui/design.test.ts` (minimum 4.53:1, paper pen on its own soft fill). `node docs/contrast-check.mjs` prints the table.

### Type (self-hosted, bundled with the app, works offline)
- Display and examiner voice: **Fraunces Variable** (weight and optical-size axes, roman and italic, SIL Open Font License, via Fontsource). Hero at weight 800, the one red-penned word in italic. Falls back to Charter, Georgia.
- Handwriting: **Caveat 600** (SIL OFL). Only two jobs: the examiner's red-pen margin notes and the student's own transcribed words on the script. Never a control, a number or a heading.
- Reading text: `'Charter', 'Bitstream Charter', 'Sitka Text', Cambria, Georgia, serif`. UI: `system-ui` stack. Mono, for data only (latencies, counts): `ui-monospace` stack.
- Scale: hero `clamp(2.8rem, 1rem + 4.5vw, 5.4rem)`, examiner question `clamp(1.6rem, .9rem + 2vw, 2.6rem)`, countersign latency `clamp(2.5rem, 4.6vw, 4rem)`, returned mark `clamp(5.5rem, 4rem + 8vw, 11rem)`. Nothing else above 40px.

### Spacing
`--space-1` 0.25rem, `--space-2` 0.5rem, `--space-3` 0.75rem, `--space-4` 1rem, `--space-5` 1.5rem, `--space-6` 2.25rem, `--space-7` clamp(1.75rem, 5vw, 4.5rem); page gutter `--gutter` clamp(1.125rem, 3vw, 2.25rem); touch target `--touch` 2.75rem.

### Radius (CF-1, by role)
`--radius-xs` 3px (stamps, tags), `--radius-sm` 3px, `--radius-md` 6px (controls), `--radius-lg` 10px (pages, cards), `--radius-full` 999px (pills, switch). No ad-hoc `border-radius` literals in components.

### Shadow philosophy (CF-5): soft-elevation ladder
One lit edge, one contact shadow, one long soft fall. `--elev-1` rests (route slip, cards), `--elev-2` is the page and anything lifted. In the dark theme the same ladder runs with `--shadow-k: 4` so depth also comes from lighter surfaces. No single-blur orphan shadows, no pixel-offset, no glow except the primary button (`--glow-pen`).

### Ready-to-paste block (this project uses plain CSS custom properties, not Tailwind `@theme`; the same names map 1:1)
```css
:root {
  --bg: #ece3ce; --surface-1: #fbf7ec; --surface-2: #fffdf6; --surface-3: #ece3cf;
  --ink: #231c13; --ink-2: #5b4e3c; --slate: #5f543f;
  --pen: #a8321b; --pen-fill: #b83a22; --pen-ink: #fff8f3;
  --green: #1a5e26; --cloud: #184a8c;
  --radius-xs: 3px; --radius-md: 6px; --radius-lg: 10px; --radius-full: 999px;
  --font-body: 'Charter', Georgia, serif; --font-ui: system-ui, sans-serif; --font-mono: ui-monospace, monospace;
}
:root[data-theme='dark'] {
  --bg: #12100d; --surface-1: #1b1612; --surface-2: #251e18; --surface-3: #30271f;
  --ink: #f4ebde; --ink-2: #b9ab98; --slate: #b0a28e;
  --pen: #e8a93a; --pen-fill: #e8a93a; --pen-ink: #1b1206;
  --green: #79c97d; --cloud: #82b6ff;
}
```

### Do and do not
- Do keep one accent hue; vary surfaces by opacity and elevation.
- Do show the path (laptop or cloud) on every AI result; the Routing Board is never hidden.
- Do keep colour redundant: every status has text and a shape (stamp border, glyph).
- Do not add a second hue, an ad-hoc `border-radius`, a colour literal outside the two palette blocks (a test enforces this), or a network font.
- Do not use fade-up as the only entrance motion, `transition: all`, gradient blobs, glass without an inset highlight, or 3-up equal card grids.

## Status Legend
| Colour | State token (as shown) | Meaning for the student |
|---|---|---|
| Green `#1a5e26` | `on_device` / Credited | decided on this laptop, nothing left it; a credited point carries your own quote |
| Blue `#184a8c` | `in_cloud` | the cloud decided (forge, an appeal, the report); the chip shows the latency |
| Pen red `#a8321b` | Disputed, `NO QUOTE, NO MARK`, locked, offline | the two checkers disagreed, or no verified quote: nothing is given until an appeal lands |
| Slate, dashed | `not used yet`, open, `DRAFT` | idle, still open, or draft content not signed by a clinician |

## Craft
- **Radius scale (CF-1):** tokens above; components reference tokens only (`src/ui/design.test.ts` asserts it).
- **Elevation (CF-2):** two levels, each a surface step plus the layered shadow; borders accompany elevation, never replace it.
- **Glass (CF-3):** not used. Nothing is blurred; the sticky bar is an opaque surface with a hairline.
- **Hover (CF-4):** inside `@media (hover: hover)`, buttons lift 1 to 2px and step up their shadow; nav links shift 1px and show a pen underline; never colour alone.
- **Focus-visible (CF-4):** a double ring, a 2px paper gap then a 2px pen ring (`--focus-ring`), with a transparent outline kept so forced-colours mode still shows a ring. Programmatic focus on `main` shows no ring.
- **Type scale (CF-6):** tokenised, display uses `clamp()` and tuned tracking.
- **Component fidelity (CF-7):** components use the primitives below; the 375px render and axe-core (0 violations on six routes) passed on the live site.
- **Backgrounds:** an authored construction, never a bare fill: a top light, faint writing-paper rules, a corner tint, over the base paper.

## Primitives (class sets in `src/index.css` and `src/App.css`)
- `.page` / `.sheet`: the paper surface with `--elev-2`, a faint pen margin rule on the left.
- `.board` (route slip): captioned grid of features; 1 column below 640px, 2 columns to 1024px, 4 above. `.board.idle` is the same list before anything is used: one compact strip (feature and mode inline, a quiet 'not used yet', no stamp border, no rotation, no latency row; a tight 4-row list on a phone) with the plain-language line under the caption. The first answer brings back the full slip. `.row-note` and `.why` reserve their height so the sticky bar never jumps.
- `.chip` and the stamp: 1.5px border, `rotate: -1.5deg`, tone classes `on_device`, `in_cloud`, `idle`, `off`, `warn`, `draft`.
- `.script`, `.script-text`, `mark` / `.script-quote`, `.script-named`: the answer on ruled paper with red-pen receipts and dashed named-not-answered words.
- `.mark-row`: a ruled list row with a glyph column (tick, open circle, cross, dash), title, status, quote, appeal, source stamp.
- `.note` / `.drawer`: margin notes (Data Window, Examiner's Report, see-it-in-ten-seconds).
- `button`, `.quiet`, `.switch`, `textarea`: controls with `--touch` minimum height, `--focus-ring`. A disabled button, primary included, is neutral paper (`--surface-3` fill, `--ink-2` text), never a faded pen.
- `summary`: every disclosure shows a CSS chevron (rotates when open) instead of the browser triangle.
- `.table-scroll`: a focusable, named region that scrolls a wide table sideways. `.caveat`: quiet italic `--ink-2` for caveats; pen stays for underlines, stamps and the one primary action.
- `.score`: the viva score as a large mono figure, a polite status region.
- Forced-colors and print blocks sit at the end of `src/index.css`: controls get a `ButtonText` border, the switch and meter use `Highlight`, stamps keep a border; print hides the bar, footer and drawer and keeps receipts as a 2px bottom border.

## V2 stage layer (src/stage.css, direction in the design-team record)
- **Concept:** one exam script on an examiner's desk under a single lamp; every mark is countersigned in the margin by the machine that decided it. Red pen is a verb: it only underlines the student's own words.
- **Shell:** a 56px header with a stepper (Notes, Rubric, Viva, Report; Report is the finished state of the viva) and the privacy switch, then a sticky 40px night-ink path ribbon (Forge, Marking, Appeals, Report with their stamps and latency, Online, Cloud KB, a Details popover). Nothing is fixed to the bottom of the screen.
- **Home:** the headline and a live script sheet that runs the real keyword checker; the visitor's own words get the pen as they type (dashed: named; solid: answered). Set-up (paste notes) comes before the explanation band.
- **Viva:** one question, the answer box above the fold, the script in the student's handwriting with receipts drawn from the exact quote range (`PenQuote`), the **Countersign** stamp (ON THIS LAPTOP or IN THE CLOUD, with the latency at display size) after each mark, a spoiler-safe mark sheet (open points are blank lines until earned).
- **Returned script:** the report as a returned exam paper, the mark circled in one pen stroke, the examiner's notes each cited to a line of the student's own notes.
- New tokens: `--night`, `--night-2`, `--night-ink`, `--night-ink-2`, `--night-line`, `--night-pen`, `--night-green`, `--night-cloud` (both themes). The routing truth is unchanged: stamps still read the raw `inferenceSource`.

## Motion
- Keyframes are named after the state they show, not the motion: `rise` (a mark row or report item arrives, 220ms), `settle` (a route chip lands, 200ms), `pen-draw` (a receipt underline is drawn left to right, 260ms).
- Chip colour changes use a 150ms ease-out on background, colour and shadow only (never `all`).
- The `pen-draw` keyframe names only its start, so each element ends at its own size: a 2px receipt under a mark, a 3px pen line under the headline word.
- All of it runs only inside `@media (prefers-reduced-motion: no-preference)`.
