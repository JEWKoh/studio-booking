# UIUX.md: studio-booking look and behaviour

Status: Parts 1 to 10b are built (Part 10 is the calendar of 4.14); Part 9b is the visual design pass (SPEC.md 4.11, D-96 to D-103, section 4.10 below). The end-to-end proof ran green on main ([run 51606230117](https://github.com/JEWKoh/studio-booking/actions/runs/51606230117), 23 tests passed). The tokens below are defined once here and copied unchanged into `frontend/src/styles/tokens.css` (batch 1.3). Requirements that refer to the look say "per UIUX.md". Decisions: D-05 (Tailwind with tokens as CSS custom properties), D-06 (system fonts), D-24 (theme script). Contrast numbers in section 1.3 were computed in the planning task with a scratch script using the WCAG relative luminance formula; the script of batch 1.3 (NF-DM-04) is the authority and CI fails below the thresholds (text 4.5:1, large text 3:1, interface parts and focus indicators 3:1, S-13 success criteria 1.4.3 and 1.4.11).

## 1. Design principles

- Calm, tactile and warm: the look comes from clay, glaze and paper, drawn with flat original shapes. No stock photos.
- One task per screen. The visitor always knows where they are (stepper), what comes next (one primary button) and how to go back (Back works, nothing is lost).
- State is never shown by colour alone: every status has a word and an icon shape (sold out, full, error, success, warning, draft restored).
- Every error says what happened and what to do, next to the field and in one summary, and never loses what the visitor typed.
- No timers on anything the visitor must act on (WCAG 2.2.1): an Undo stays until dismissed.

## 2. Tokens

### 2.1 Colour (two themes)

Tokens are CSS custom properties. `:root` and `[data-theme="light"]` hold the light values, `[data-theme="dark"]` the dark values. With no `data-theme` attribute (theme choice "System"), `@media (prefers-color-scheme: dark)` selects the dark values. `theme-init.js` sets `data-theme` (only for Light and Dark) and `color-scheme` before first paint (NF-DM-02). Part 9b (D-97) adds a second accent hue (glaze teal), four section bands and six class tints. The dark theme is designed on its own (D-97): surfaces step lighter with height, accents are lighter and a little softer, bands are warm browns and greens that stay distinct from the page, and shadows are replaced by a 1 px ring.

| Token | Role | Light | Dark |
|---|---|---|---|
| `--c-bg` | page background (cream paper) | #FBF7F2 | #1A1411 |
| `--c-surface` | cards, fields, dialogs | #FFFFFF | #241C17 |
| `--c-surface-2` | table header, skeleton, wells | #F3EBE1 | #2E241E |
| `--c-text` | body text (ink) | #2B1E18 | #F5EBDD |
| `--c-text-muted` | secondary text | #5E5147 | #C2B4A6 |
| `--c-border` | borders of fields, buttons, cards (interface parts, 3:1) | #7D6E61 | #8F7F70 |
| `--c-accent` | terracotta: primary button fill, selected state | #A8472A | #E58A67 |
| `--c-on-accent` | text on accent | #FFFFFF | #1A1411 |
| `--c-link` | links in running text | #8C3A20 | #F0A585 |
| `--c-focus` | focus ring | #0F5C63 | #7CC4CB |
| `--c-success` | success text and icon | #1E6B3A | #7FD39A |
| `--c-error` | error text and icon | #B3261E | #FF9A91 |
| `--c-warning` | warning text and icon | #7A4F00 | #E3B450 |
| `--c-info` | info text and icon | #1F4E79 | #8DBEF0 |
| `--c-teal` | glaze teal: second accent, text and fill | #1D5C5A | #7CC4BE |
| `--c-on-teal` | text on teal | #FFFFFF | #1A1411 |
| `--c-band-sage` | sage band | #DDE8DC | #22302A |
| `--c-band-butter` | butter band | #F6E3B4 | #352B1B |
| `--c-band-clay` | deep clay band: hero and footer | #3B2218 | #3A2318 |
| `--c-on-clay` | text and outline on the clay band | #FBF3EA | #F5EBDD |
| `--c-on-clay-muted` | secondary text on the clay band | #E6D6C6 | #D9C9B8 |
| `--c-focus-on-clay` | focus ring on the clay band | #7CC4CB | #7CC4CB |

Class tints (D-97): one per class, used on its card, its details header and its drawing. The `tint` is the background, the `deep` is the glaze colour of the drawing; the drawing's lines are the ink. The tint follows the `picture` name of the class.

| Token | Role | Light | Dark |
|---|---|---|---|
| `--c-tint-wheel` | wheel throwing tint | #F4D9CC | #3D2A22 |
| `--c-deep-wheel` | wheel glaze | #A8472A | #E58A67 |
| `--c-tint-bowl` | hand-building tint | #DDE8DC | #27332B |
| `--c-deep-bowl` | bowl glaze | #4F6B4A | #9DBE93 |
| `--c-tint-glaze` | glazing tint | #D3E8E6 | #1F3331 |
| `--c-deep-glaze` | glaze glaze | #1D5C5A | #7CC4BE |
| `--c-tint-kids` | small hands tint | #F6E3B4 | #3A3220 |
| `--c-deep-kids` | small hands glaze | #9A6A12 | #E3B450 |
| `--c-tint-mug` | mug tint | #F3D6D2 | #3C2628 |
| `--c-deep-mug` | mug glaze | #B04A4A | #E59A9A |
| `--c-tint-vase` | vase tint | #DCE5EE | #252F3B |
| `--c-deep-vase` | vase glaze | #3F5F86 | #8FB1DC |

Colours of the Home still life on the clay band (decorative, the same in both themes because the band is dark in both):

| Token | Role | Light | Dark |
|---|---|---|---|
| `--c-art-1` | terracotta pot | #E58A67 | #E58A67 |
| `--c-art-2` | teal pot | #7CC4BE | #7CC4BE |
| `--c-art-3` | butter pot | #F6E3B4 | #F6E3B4 |
| `--c-art-4` | sage pot | #DDE8DC | #DDE8DC |

Shadows are tokens too and differ per theme: light `--shadow-1`, `--shadow-2` and `--shadow-bar` are soft warm drops; dark replaces them by a 1 px ring (`0 0 0 1px` of the text colour at 8 percent), so a card edge is visible without a glow. Forced colours drop shadows and keep borders.

Rules: no component, template or SVG holds a colour value. Utilities and components read the variables (Tailwind theme maps `bg-bg`, `text-text`, `border-border`, `bg-accent` and so on to the variables). Illustrations and icons use `currentColor` and token variables. On the clay band the primary button is the cream `--c-on-clay` fill with clay text and the secondary button is a 2 px cream outline, because terracotta and teal fills do not reach 3 to 1 against the clay band in the light theme. Disabled controls are exempt from contrast by WCAG, but still show a text reason where the action is unavailable. `forced-colors: active`: rely on system colours (`ButtonText`, `Canvas`, `Highlight`, `LinkText`), keep borders on buttons and fields, keep the focus ring as an `outline` (not `box-shadow`), and use `forced-color-adjust: auto` (default) everywhere except drawn pictures, which set `forced-color-adjust: none` only with `currentColor` fills.


### 2.2 Other tokens

| Group | Tokens |
|---|---|
| Type (system stack, D-06) | `--font-sans: system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`; `--font-serif: "Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif` for headings; sizes in `rem`: `--text-xs .8125`, `--text-sm .9375`, `--text-base 1.0625` (17 px, 1.125 from 48rem), `--text-lg 1.1875`, and fluid `clamp()` values for `--text-xl` (1.5 to 1.875), `--text-2xl` and `--text-3xl` (2.375 to 4.5, the Home hero) (D-102); line heights `--lh-tight 1.15`, `--lh-body 1.6`; weights 400, 600, 700 |
| Spacing (4 px grid, `rem`) | `--s-1 .25`, `--s-2 .5`, `--s-3 .75`, `--s-4 1`, `--s-5 1.5`, `--s-6 2`, `--s-7 3`, `--s-8 4` |
| Radius | `--r-sm .375rem`, `--r-md .75rem`, `--r-lg 1.25rem`, `--r-pill 999px` |
| Elevation | `--shadow-1: 0 1px 2px rgb(0 0 0 / .12)`, `--shadow-2: 0 4px 12px rgb(0 0 0 / .18)`; in dark the shadow is paired with a 1 px border so the card edge is visible; in forced colours shadows are dropped and borders remain |
| Motion | `--dur-fast 120ms`, `--dur-base 200ms`, `--ease: cubic-bezier(.23, 1, .32, 1)` (D-101); under `prefers-reduced-motion: reduce` every duration is `0.01ms` and no transform animation runs (NF-A11Y-04). One rule (U-02): durations only from the two tokens (the skeleton pulse is `calc(var(--dur-base) * 6)`, 1.2 s, opacity only, declared only for `no-preference`), one curve `--ease`, never `transition: all`, only `transform`, `opacity` and colour properties change, never a size or position. Card hover (border colour) sits in `@media (hover: hover)`; button press is `scale(.97)` on `:active:not(:focus-visible)`; the skip link and every keyboard action appear without animation. Tests T-UX-036 to T-UX-039 |
| Scale rules (U-04 to U-09, D-93) | Headings take their size from the type tokens: `h1` `--text-2xl` (`--text-3xl` in the Home hero from 48rem), `h2` `--text-xl`, `h3` `--text-lg`; card titles are `--text-lg`. Prose in `main` has a line length of at most `65ch`. Space between blocks comes from `--s-3` to `--s-7`, never a literal. No new token. Tests T-UX-033 |
| Layout | `--content-max 72rem`, `--target-min 2.75rem` (44 px), `--focus-ring 3px`, `--focus-offset 2px`, `--sticky-header-h 4rem` (the header is one row of at most 64 px at every width, D-98, D-106) used by `scroll-padding-top` and `scroll-margin-top`, `--bar-h 4.5rem` (the fixed bottom bar) used by `scroll-padding-bottom`, `--chip-h 2rem`, `--section-y` (a clamp of 3 to 6rem), `--z-bar 20`, `--z-header 40`, `--z-skip 60` |
| Breakpoints | 320 (base, no horizontal scroll), 40rem (two card columns), 48rem (body 18 px, filters shown, details card beside the text, two-column bands), 64rem (menu row instead of the panel, three card columns, summary beside the form) and 1280 CSS px; layout is mobile first |

Sizes in `rem` so text zoom to 200 percent and 400 percent reflow works (NF-A11Y-05). The 44 px target size is the project rule; the WCAG 2.2 Target Size (Minimum) criterion asks for 24 by 24 CSS px, with exceptions (S-13). Both are recorded in docs/ACCESSIBILITY.md.

### 2.3 Contrast (computed in the planning task, scratch script, not the CI script)

Light: text on bg 14.78, muted on bg 7.18, on-accent on accent 5.83, link on bg 7.18, error on bg 6.13, success on bg 6.12, warning on bg 6.68, info on bg 8.12; border on bg 4.61 and on surface-2 4.16; focus on bg 7.21; accent on bg 5.47.
Dark: text on bg 15.33, muted on bg 9.00, on-accent on accent 6.94, link on bg 9.05, error on bg 8.93, success on bg 10.14, warning on bg 9.47, info on bg 9.34; border on bg 4.72, on surface 4.34, on surface-2 3.92; focus on bg 9.21; accent on bg 6.94.
Every pair listed in the table of section 2.1 against `--c-bg`, `--c-surface` and `--c-surface-2` was at or above its threshold in both themes in this run. Pairs the CI script must check (NF-DM-04): every text token on every surface token, `on-accent` on `accent`, and every interface-part token (`border`, `focus`, `accent`) on every surface token.

Part 9b: `scripts/check-contrast.mjs` checks 113 pairs in each theme (226 in all) of the table in 2.1: text tokens on the surfaces, the bands (sage, butter, clay), the six class tints and the four art colours, `on-teal` on teal, `on-clay` and `on-clay-muted` on the clay band, and the interface parts (border, focus, teal, accent, the art colours as 3:1 parts). Text needs 4.5, a part of the interface needs 3. On the clay band the primary button is cream and the secondary is a cream outline, because terracotta is 2.5 and teal is 1.9 against light clay (D-97). Tests T-VIS-035, T-VIS-036 and T-UX-041. Part 10 adds the 8 named pairs of the calendar (`CALENDAR_PAIRS`: day number, days before the cutoff on both stripes of the hatch, chosen day, dot, cutoff ring, focus ring), so the script checks 121 pairs in each theme (242 in all); no new token.

## 3. Page chrome (F-SHELL-01 to 05)

- Order in the DOM: skip link, header (brand "Kiln and Clay Studio", primary navigation, theme control), `<main id="main">`, footer. There is no banner and no strip about demo status on any page or build (D-85, F-UX-01); the README states the demo status.
- Header is not sticky below 768 px; where it is sticky (from 48rem), `scroll-padding-top` equals the real header height. From 48rem the header always has two rows: the brand with the theme control, then the navigation on its own row (`flex-basis: 100%`), so one token value, `--sticky-header-h: 8rem` (2 x 2.75rem + 0.75rem row gap + 1.5rem padding + 1px = 7.8125rem, rounded up), holds at every wider width and the header's `min-block-size` equals it (D-88, D-89). Computed from the CSS, not measured. A focused element is never hidden (WCAG 2.2 Focus Not Obscured). The DOM order is brand, theme control, navigation, the same as the visual order. The offline banner, when shown, makes the header taller than the token while it shows.
- Navigation: Home, Classes, Book a class (the one primary action of the header: `btn btn-primary`, links to `/book`), Manage a booking, About (plain links). The current page has `aria-current="page"` and a visible non-colour marker (underline).
- Theme control: a labelled radio group "Theme" with System, Light, Dark (visible text labels, not icons alone), arrow keys move inside the group.
- Footer (help and contact, same place on every page, WCAG 2.2 Consistent Help): the line "Need help? Email hello@example.com" (a reserved example domain, kept as the pages hold it), links to About, Accessibility, Privacy and Manage a booking in a `nav` labelled "Footer", and the studio name (F-UX-01). The footer content is centred in the same `--content-max` container as the header and the main region.
- One live region (polite, `LiveRegionService`) announces: result counts, route changes, saved or restored drafts, price changes, cancel and restore results, 429 waits.
- Each route change moves focus to the page `h1` (steps: the step heading) and sets the document title.
- Landmarks: `header`, `nav` (labelled "Main"), `main`, `footer`; the classes search is a `search` landmark with a visible label; breadcrumb is `nav` labelled "Breadcrumb".

## 4. Components

Common rules: native elements first (`button`, `a`, `input`, `select`, `fieldset`, `table`); minimum target 44 by 44 px; visible focus ring `outline: var(--focus-ring) solid var(--c-focus)` with offset, in both themes; no tooltip carries essential information; no hover-only information.

### 4.1 Button
- Variants: primary (accent fill, on-accent text), secondary (surface, 2 px border), quiet (text link style, still 44 px), destructive (error text and border with an icon; fill is never red alone).
- Label names the action: "Book this class", "Continue to your details", "Confirm booking", "Cancel this booking", "Restore booking". Never "Submit", "OK" or "Click here".
- States: default, hover, focus-visible, active, disabled (stays in the tab order only when it explains why; otherwise `aria-disabled` with the reason in text), busy (label stays, a spinner shape is added, `aria-busy`, the button is not clickable twice).

### 4.2 Field (text, e-mail, number, select, search)
- Visible label above the field, never a placeholder only. Instruction text above the form and a hint line under the label when needed, linked with `aria-describedby`.
- Types and tokens: name `autocomplete="name"`, e-mail `type="email"` `autocomplete="email"` `inputmode="email"`, no `maxlength` that silently truncates (limit shown as a counter and an error), paste always allowed.
- Validation: appears after the field is left (blur) the first time, then live; on submit an error summary at the top of the form takes focus and lists each error as a link to its field. Each error message: icon, text "Enter your name" style, `id` linked from the field by `aria-describedby`, field has `aria-invalid="true"`.
- States: default, focus, filled, error, disabled, read-only. The border is 2px in every state: focus adds the outline, error changes the border colour to `--c-error` (`aria-invalid="true"`), neither changes a width, height or padding, so a field never moves. The label is bold (600). The error summary and each message stay next to the fields (U-06, T-UX-032).

### 4.3 Stepper (F-SHELL-02)
- An ordered list "Step 1 of 4: Choose a time" with four items: Choose a time, Your details, Review, Confirmation. Current item `aria-current="step"`; done items carry a check shape and the text ", done" for screen readers ("Choose a time, done"); future items are not links. Below 40rem the stepper is one row of at most 56 px: four circles and "Step 2 of 4: Your details" (D-107). Done items link back to their route.
- At 320 px it shows "Step 2 of 4: Your details", a progress bar with text, and the four items as one column of rows of at least 44 px (no bullets, the current row has a 4px accent bar and bold text); from 40rem the four items sit in one row of four equal columns. Links in the list keep the 44 px target (U-05, T-UX-033).

### 4.4 Session card (F-SESS-02 to 04)
- A `fieldset` of radio-style options per day (heading per day, in studio time): each option is a labelled radio button showing time (studio zone named once per day heading), seats left ("3 seats left", plural handled), and the visitor's local time when the zone differs.
- States: available, selected (border plus check shape plus accent), low seats (text "Only 2 seats left" with a warning icon), sold out (text "Sold out", disabled radio, visible reason "All 6 seats are booked", and a link "Next available: Thursday 10:00"), too few seats for the chosen participants ("Needs 3 seats, 2 left").
- Not drag, not a pop-up. Since Part 10 the day is chosen in a month calendar (4.14) and only the sessions of that day are listed as these radio rows.

### 4.5 Toast
- Appears in the live region area bottom-left (top at 320 px), has text, an icon shape and a Dismiss button. A toast with an action (Undo, Restore) stays until dismissed or until the action is used. No auto-dismiss on actionable toasts; informational toasts also stay until dismissed.
- States: info, success, error, warning; entering respects reduced motion.

### 4.6 Dialog
- Built on the CDK dialog and focus trap: opens with focus on the heading or the first safe action, traps focus, closes on Escape and returns focus to the trigger. Title via `aria-labelledby`, description via `aria-describedby`. The cancel dialog's default focus is the safe choice ("Keep my booking"). Buttons name actions ("Cancel this booking", "Keep my booking").

### 4.7 Price breakdown table (F-PRICE-09)
- A `table` with `caption` ("Price breakdown"), `th scope` for headers: Price per person, People, Subtotal, Discount, Total. Money formatted with `Intl.NumberFormat`. A line "No payment is taken. This is the amount the studio would charge." sits above. At 40rem and narrower the table restacks: the head row is hidden from the eye only (it stays in the document), each cell is a row with its label from `data-label` (the same text as the column head) and its value at the end, so five columns never cause a page-level scroll at 320 px (U-07, T-UX-033). The studio currency is stated (SGD). When a display currency is chosen a second line shows the estimate with rate and as-of date and the words "Rates are set by the studio and are for guidance only. The studio charges SGD." (F-UX-08; the API label is not printed).
- "Have a code?" is a disclosure button (`aria-expanded`) revealing a labelled field, "Apply" and, once applied, "Remove". The result ("Code applied: 10 percent off" or "That code can't be used for this booking") is announced in the live region.

### 4.8 Cards, picture and class summary
- Class card: drawn picture (decorative `alt=""` where the title is next to it, otherwise meaningful alt), title (link), level, duration, price per person ("SGD 85.00 per person"), next session, Book button. Level is text plus a shape, not colour.
- Classes page card (U-03), parts in order: picture slot, title (`h2` with the view link), summary, facts, next session, one primary Book button as the last part, at the foot (`margin-block-start: auto`; the grid gives equal row heights, the card is a flex column). Hover changes the border colour only.
- Loading placeholder (U-01): `app-class-card-skeleton` (`ui/class-card-skeleton.ts`) is used by Classes and Home. It is a `.class-card` with the same slot classes as the real parts, so padding, gap, border, the picture ratio (120 by 90) and the minimum heights are one set of rules: title 2 lines, summary 3 lines, facts 2 lines, next session 2 lines, button `--target-min`, all `min-block-size` in rem so text zoom keeps them. The Classes page also reserves the result-count line (`.result-count`, one line) and shows six placeholders, the six classes of the studio (the API default page size is 12). The grid is `.class-grid`, `minmax(min(16rem, 100%), 1fr)`. Nothing fades or is delayed.

### 4.8a Home (F-UX-02)
- Sections in order, one `h1`, then `h2` for each section and `h3` for card titles: hero (`h1` "Kiln and Clay Studio", one sentence, the one primary link "Book a class" to `/book`, an inline drawing), "How booking works" (an ordered list of three steps: choose a class and a time, enter your name and e-mail, review and confirm; the step label is generated content, the list keeps `role="list"`), "Our classes" (all six classes as compact cards, then a plain "Browse classes" link), "About the studio" (two sentences and a link to About).
- The hero drawing is inline SVG in `currentColor` with `aria-hidden`, no image file, no animation; it takes `--c-text` and follows forced colours. Colours, spacing and type come from the tokens above; no new token.
- Compact card: picture, title (link), level, duration and price, and one "View and book" link in the primary button style that goes to the class page. The picture slot has the ratio of the drawing (120 by 90); the title and facts have `min-block-size` for two lines, in rem. The loading state shows six placeholder cards made of the same parts, so the heights match; the section is `aria-busy` while loading, and an error shows the message and Retry. Nothing fades or is delayed to hide a change.
- At 320 px the grids are one column (`minmax(min(14rem, 100%), 1fr)`), grid children have `min-inline-size: 0`, text wraps. The hero, step and about boxes and the cards keep a 2px border in forced colours.
- No testimonial, rating, award, press logo, staff name or photo, street address, phone number or social account.

### 4.8b Class details, confirmation and plain pages (U-04, U-08, U-09)
- Class details: one `.class-head` block holds the `h1`, the summary (`.lead`), the facts as a column list, and the one primary link "Book this class"; the drawing sits in `.class-head-art` (capped at 20rem, `--c-surface-2`, 1px border, `--r-lg`) below the text at 320 px and beside it (3fr, 2fr) from 48rem. The prose headings follow: `h2` About this class, Good to know (`h3` for each part), Upcoming sessions. T-UX-031.
- Confirmation: the reference is in `.reference-box`, a framed block (2px `--c-border`, `--c-surface-2`, `--r-md`, no fixed height) with the label and the reference in `--text-2xl` serif. After the table come the estimate line (unchanged), "No payment was taken.", and, only when the site runs without the booking server, "Your booking is kept in this browser." The buttons (Add to calendar is the one primary, Print this page, the Manage link) are in `.no-print`. Print keeps the box together and hides header, footer and buttons. T-UX-034.
- Manage: the found booking is a `.review-section`; the dialog and the toast keep their local styles, which use tokens only and declare no motion. T-UX-035.
- Error and 404 pages: one `h1`, one sentence, `.page-actions` with one primary link ("Go to the home page" or "Back to Home") and, on 404, the secondary "Browse classes" link. About, Accessibility and Privacy: one `h1`, `h2` sections, prose at most 65ch.
- Forced colours: `.reference-box`, `.review-section`, `.session`, `.price-area`, `.state-box`, `.problem-box` and `.class-head-art` keep a 2px border in `ButtonText`.

### 4.9 Banners and notices
- Offline banner ("You are offline. Your details are saved on this device. Reconnect to continue."), draft restored notice ("Draft restored. Start over" with a button), price changed notice, rate limit notice ("Too many tries. You can try again in 12 seconds." with a countdown in text updated in the live region at most once per 5 seconds).

### 4.10 Visual design of Part 9b (F-VIS-01 to F-VIS-08, D-96 to D-103)

Not seen in a browser; judged from templates and style sheets until the owner's screenshots and the next e2e run.

- Header: sticky at every width, one row of `--sticky-header-h`, the brand mark (SVG) and name on the left, the navigation (Classes, About, Manage a booking), the primary link "Book a class" and one theme button. The scroll shadow is the opacity of a pseudo element, switched by an IntersectionObserver sentinel. Below 64rem the links fold into a panel opened by the menu button (`aria-expanded`, `aria-controls`); Escape closes it and returns the focus to the button, a focus that leaves the header closes it, and opening it has no animation. The current page is a pill with a 2 px border and `aria-current="page"`.
- Theme button: one button that cycles System, Light and Dark with a sun, moon or half-circle icon; the storage key `kc.theme` is unchanged; the name states the current and the next choice and the live region says the new one.
- Footer: a deep clay band with three columns (studio, links, help); not shown until the first navigation has ended (NF-VIS-02).
- Bands: sage, butter and clay change the paper; a band's padding follows the content width so it runs edge to edge.
- Class card: the tint of its class (`data-tint`), a large drawing, the level as a teal pill, duration and price as chips, the next session with seats, ONE link styled as the primary button and no link on the title (one tab stop, D-100). It lifts by `translateY(-4px)` only for a pointer that hovers or for `:focus-within`, and never under reduced motion. The grid is 1 column at 320 px, 2 from 40rem and 3 from 64rem.
- Home: a clay hero with a fluid headline, one line, two buttons and a layered SVG still life; a wave; three numbered steps with icons in a tinted band; the six cards; a "Next available" strip of three sessions with a book link each and a same-size placeholder; About in two columns; no testimonials, ratings, logos or photos.
- Classes page: a sage band with the h1 and one line, the search with an icon, a "Filters" button below 48rem (count badge, `aria-expanded`, `aria-controls`) over level, price, duration and day, removable chips, and the sort field outside the panel. Field ids, names and labels are unchanged.
- Class details: a head band in the tint of the class; from 48rem a sticky booking card (price, sessions, "Book this class") beside the text; below 48rem its one action is a bar fixed to the bottom with `env(safe-area-inset-bottom)`, `scroll-padding-bottom` and extra page padding through the `has-bar` class on the root. Cancellation is its own section.
- Booking steps: the stepper shows each step as a number in a circle (a check when done, a ring when current, an outline when next) with the state as hidden text after a comma (", done") and `aria-current="step"`. A summary card (class, time on step 1, people, total) sits beside the form from 64rem and is a button that opens a list below it. The Continue and Review buttons are a bottom bar below 48rem. A field has a 2 px border in every state; its error shows an icon, the word Error and the text under the field. Placeholders have a rule with a reserved size.
- Confirmation: a ring and two strokes drawn by transform transitions and `@starting-style` (no keyframes, only with `no-preference`), the reference in a frame with a "Copy reference" button that says "Copied" only after the clipboard accepted it, then Add to calendar (primary), Print this page and Manage this booking.
- Links: underlined in running text only. Navigation, buttons, cards, the stepper, the breadcrumb and the footer use a pill, a border, a bar, a button shape or weight, never colour alone.
- Type and motion: system fonts only, a serif stack for headings, body 17 px (18 px from 48rem), prose at most 65 characters; durations from the two tokens, transform and opacity only, `prefers-reduced-motion` honoured.

### 4.11 Phone rules of Part 9c (F-VIS-09 to F-VIS-15, D-104 to D-111)

Not seen in a browser; every width is calculated from the style sheets (design.md 5.2) and unverified until the owner's screenshots and the next e2e run.

- Header: one row of at most 64 px (`--sticky-header-h 4rem`). The brand is the mark (hidden under 22.5rem, where it does not fit) and "Kiln and Clay" at 17 px under 40rem and "Kiln and Clay Studio" from 40rem, `nowrap`; the link name is always "Kiln and Clay Studio". Menu, theme button and the primary link are `flex: none`, `nowrap`, at least 44 by 44 px. The menu button is named "Menu" by `aria-label` at every width; the word shows from 27rem. The primary link reads "Book" on a phone and is named "Book a class".
- Stepper: under 40rem one compact row; from 40rem the grid of four. The state is text after a comma, never brackets.
- Class details: one primary action "Book this class" (the bar below 48rem, the booking card from 48rem), on one line with the price; no gap over 24 px above the drawing.
- Class card: the one link is stretched over the card (one tab stop, the focus ring on the card). Home name "View and book <title>"; Classes name "Book <title>" (D-110).
- Time page: placeholders have the height of the loaded rows, summary and quote (`--session-row-h`, `--quote-h`).
- Every page at 320 px: flex and grid children can shrink, long words break (`overflow-wrap: anywhere`), short button labels do not wrap, primary buttons are at least 44 px high and other controls at least 24 px. Not testable without a browser: real wrapping, clipping and scroll width.

### 4.12 Phone rules of Part 9e (F-VIS-16 to F-VIS-18, D-113, D-114)

Not seen in a browser; unverified until the owner's screenshots.

- Price table: under 40rem the table is blocks; its caption is `display: block` and full width, and the table has explicit ARIA roles.
- Hidden text: `.visually-hidden` clips its text (`overflow: clip`, never `hidden`); the live region is `position: fixed` so the page ends at the footer.
- Home steps: under 40rem one row per step (number circle, icon, text), at most 88 px; from 40rem the cards of Part 9b.

### 4.13 Sticky footer of Part 9f (F-VIS-19, D-115)

Not seen in a browser; unverified until the owner's check.

- Page: `app-root` is a flex column at least one screen high (`100vh`, then `100svh`); `main` grows (`flex: 1 0 auto`), the footer does not (`flex: none`). Print resets `app-root` to a block.
- Manual check: on a tall screen (768 x 1024) About and 404: the footer touches the bottom edge, no cream strip below. On a long page the footer bottom equals `scrollHeight`.

### 4.14 Calendar of Part 10 (F-CAL-01 to F-CAL-07, NF-CAL-01 to NF-CAL-04, D-117, D-118)

Not seen in a browser; unverified until the owner's check.

- Page order on `/book/time`: h1, stepper, filters (Class with "All classes" first, Participants, Level with "All classes"), the calendar, the sessions of the chosen day, the booking summary, the price area, the Continue row. From 64rem the summary card sits beside the content and is sticky. Below 64rem it is below the list, closed, and Continue stays the bottom bar. On the details step the summary stays above the form.
- Calendar: a title row (Previous month, "December 2026", Next month), a grid with seven weekday headers (Monday first, as the site's day list) and six rows, so its height never changes. Every day of the month is a button of at least 44 px high (at 320 px about 38 px wide, never under 24 px). Cells outside the month are empty. Columns are `minmax(0, 1fr)` so the grid shrinks with text spacing.
- Day states, none by colour alone: a day with sessions has a dot; a day without a session is plain and can be chosen; a day before the cutoff is struck through, lighter and hatched, `aria-disabled`, off the Tab order but reachable by arrow keys; the cutoff day has a bar under its number; the chosen day is filled with a bold number and `aria-pressed="true"`. The accessible name is the full date and the state: "Saturday 26 December 2026, 3 sessions", "..., no classes", "..., not available", "..., first day you can choose".
- Keys: one Tab stop (the chosen day, else the cutoff day); arrows move by day and week; Home and End go to the start and end of the week; PageUp and PageDown change the month; Enter and Space choose; the month follows the focus; moves outside the first and last allowed month do nothing. Focus uses the normal ring and the scroll padding of the sticky header and the bar.
- Day list: a heading with the date, a status line with the count ("3 sessions on Saturday 26 December 2026") or "No classes on this day." with a hint only when it is true; the same sentence is said in the polite live region of the page when the day changes (not for the first text after the page opens). With "All classes" the sessions are grouped by class with the name, level, duration and price per person. Rows are the radio rows of 4.4.
- Placeholders: the calendar skeleton is the same grid with empty cells; the day list has a reserved minimum height.
- Colours: existing tokens only; the pairs are in `scripts/check-contrast.mjs` (`CALENDAR_PAIRS`). Forced colours: the dot, the chosen day and the cutoff bar use system colours. Print: the print rules of section 8 are unchanged; the calendar is not on the confirmation page.

## 5. Content rules

- Plain language, short sentences, no jargon ("Choose a time", not "Select a session slot"). Reading level around grade 8.
- Buttons and links name the action or the destination. No "Click here".
- Errors: what happened, then what to do. "We could not reach the booking service. Your details are saved. Try again." Never "Error 500" or a code in the visible text (the code is for logs and tests).
- Numbers and plurals: "1 person", "2 people", "1 seat left", "5 classes found" through one helper.
- Time: "Tuesday 5 January, 10:00 SGT (Singapore time)", and "Your time: Mon 4 Jan, 21:00 PST" when different.
- Money: "SGD 85.00"; display estimates "About USD 63.75 (estimate, rate from 22 Dec 2026, for guidance only)".
- Always say no payment is taken (review, confirmation, README). Never write that the visitor pays at the studio: no code path takes or asks for payment. The site never uses the word demo or a disclaimer about the studio being made up (D-85); that statement is in the README.
- Sentence case for headings and buttons. No exclamation marks, no emoji, no marketing superlatives.

## 6. States every screen has

| Screen | Loading | Empty | Error | Other |
|---|---|---|---|---|
| Classes | skeleton cards (`aria-busy`) | "No classes match 'xyz'", clear filters button, popular classes | message and Retry, query kept in the URL | too-long query note |
| Class details | skeleton | n/a | Retry; unknown slug shows the 404 page | no upcoming sessions: "No sessions in the next 14 days" |
| Step 1 | skeleton days | "No sessions with these filters", clear filters | message and Retry, class and participants kept | all sold out: next available shown |
| Step 2 | n/a | n/a | inline errors and summary | draft restored notice |
| Step 3 | quote loading | n/a | E_PRICE_CHANGED explained, new breakdown, must confirm again; E_SESSION_FULL alternatives | each section has an Edit link |
| Step 4 | n/a | n/a | n/a | reference, .ics button, print, no-payment note, "Manage this booking" |
| Manage | lookup busy | n/a | "We could not find a booking with those details" (same text for a wrong e-mail and an unknown reference); rate limit wait | cancelled state with Restore; changed-by-another-edit E_VERSION_CONFLICT asks to reload |
| Error page, 404 | n/a | n/a | friendly text and "Go to the home page" | route change announced |

## 7. Responsive behaviour

- Manual check (Part 9d, F-VIS-OVF-1): at 320, 360, 390 and 430 px on /book/time, /book/details, /book/review and the confirmation page, `document.documentElement.scrollWidth` equals `clientWidth` (no sideways scroll), and the "Your booking" toggle is at least 48 px high, one line at 390 px and wider (at 320 px with text spacing it may wrap, and the chevron must not sit alone on its own line). Tests T-VIS-066 to T-VIS-069 read the style sheet only.
- Manual check (Part 9g, F-VIS-OVF-2): at 320 px with text spacing 1.4.12 (line height 1.5, letter spacing .12em, word spacing .16em, paragraph spacing 2x): no icon or text beyond the right edge, on every page; the "Your booking" chevron is inside its button and the toggle wraps to two lines when needed. Tests T-VIS-083 to T-VIS-085 read the style sheet only.
- 320 px: single column, stepper collapsed, no horizontal scroll at any state (checked at 200 percent text zoom and at 400 percent zoom equivalent). 768 px: two-column class grid, filters beside results. 1280 px: three columns, content width capped by `--content-max`.
- Orientation is never locked. Text spacing overrides (line height 1.5, paragraph spacing 2x, letter spacing .12em, word spacing .16em, S-13 text-spacing criterion) do not clip content (test in batch 8.2).

## 8. Print

- The confirmation page has a print stylesheet: always light (white background, black text), hides header, footer, navigation and buttons, shows reference, class, time (studio zone), participants, price snapshot and the line "No payment was taken." (NF-DM-08).

## 9. Pictures

- Six original SVG drawings (`wheel`, `bowl`, `glaze`, `kids`, `mug`, `vase`) made of simple shapes with `currentColor` and token variables so they read in both themes and in forced colours. No raster images except one drawn Open Graph image (static PNG made from the same shapes).
