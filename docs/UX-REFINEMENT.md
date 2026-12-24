# UX refinement audit (Part 9)

Status: audit of the code at 4c0a1d1, written in batch 9.1 (K-9.1.2) and closed in batch 9.8 (section 4a lists the result of each finding). Nothing was seen on a screen: no browser ran, so every row below is judged from templates, `frontend/src/styles.css`, `tokens.css`, UIUX.md and docs/ACCESSIBILITY.md. Requirements are F-UX-nn and NF-UX-nn in SPEC.md (batch 9.2). Look and copy change; behaviour, API, backend, limits and seed numbers do not.

## 1. What is true about payment

SPEC.md:19 says "No payment is taken anywhere", SPEC.md:15 says no real payments, and the booking code has no payment step or "pay at the studio" path (the review and details pages say "No payment is taken."). So the site may say "No payment is taken" and nothing about paying at the studio. Rates: the studio sets them, they are for guidance only, the studio charges SGD (price-area.ts and quote-table.ts already say the last part).

## 2. Findings

Order: Classes, class details, time, details, review, confirmation, Manage, then shell and Home. Skills: UIP = ui-ux-pro-max, HM = hallmark, TS = taste-skill (design-taste-frontend), EM = emil.

| ID | Page | Visitor sees now | Skill and principle (own words) | Change | Files |
|---|---|---|---|---|---|
| U-01 | Classes | The loading list is 3 boxes of 8rem with two bars and no count line; the real list has taller cards, up to 6, so the page jumps (CLS 0.1747 in run 51510693939) | EM fix-layout-shift: a placeholder must have the final size before data arrives, never hide or fade a jump. UIP: reserve space for async content | Skeleton cards use the same parts, same picture ratio and same line count as real cards, a count-line placeholder, as many cards as a normal page shows; no fade to mask | classes-page.ts, styles.css |
| U-02 | Classes, all pages | No hover, press or state change on cards and buttons; one infinite 1.2 s opacity pulse | EM animate and animation-performance: short, purposeful, only transform and opacity, never layout. HM: only transform and opacity, a reduced-motion fallback on every animation. UIP: one rhythm for all motion | One motion rule: `--dur-fast` for press and colour, `--dur-base` for entrances, curve `--ease` (ease-out style), listed properties only, never `transition: all`, hover gated by `(hover: hover)`, reduced motion keeps opacity only; the skeleton pulse runs once per second at most and stops under reduced motion | styles.css |
| U-03 | Classes | Cards are plain boxes; the Book link is the same weight as text facts | UIP: one primary action per screen area. HM: surfaces climb one rung at a time, one radius per level | Card: picture on top, title, summary, facts, next session, one primary Book button at the foot (aligned across cards by equal heights) | classes-page.ts, styles.css |
| U-04 | Class details | The drawing fills the whole column (up to 72rem wide) and pushes the title block far down; the Book button comes after all facts | HM: pictures are big only when they carry a fact; the action stays near the head. UIP: visual hierarchy by size and spacing | Picture capped to a fixed width beside or above the facts, Book button in the head block, facts as a tidy list | class-details-page.ts, styles.css |
| U-05 | Time | Plain radio rows, the price area below the list and the Continue button far down | UIP: multi-step flows show progress and keep the next action visible. TS: group related items | Session rows get the card rung, price area keeps its order, Continue row stays after the list with the same primary style | time-page.ts, styles.css |
| U-06 | Details | Two fields in a plain column, hints in muted text | HM: a visible label above each field, field height equals the button beside it, state moves colour never border width. UIP: error under the field | Field spacing and width from the scale; border width fixed so focus and error do not shift the field | details-page.ts, styles.css |
| U-07 | Review | Three bordered boxes of equal weight and a wide price table | HM: tables keep the naming column in view on a phone, one filled primary per page | Review boxes share one rung, the price table restacks at 320 px, Confirm is the one primary | review-page.ts, quote-table.ts, styles.css |
| U-08 | Confirmation | Reference sits in a plain paragraph; notes say "Demo studio"; estimate says SAMPLE RATES | TS writing: say what happened, what comes next, keep terms with the choice. UIP: success feedback is brief and clear | Reference set large in a framed block, plain lines: no payment taken, bookings kept in this browser (only when the site runs without the server), estimate wording of section 3 | confirmation-page.ts, styles.css |
| U-09 | Manage | One form, then result boxes; the cancel dialog and toast carry their own local styles | UIP: confirm destructive actions, keep them apart from normal ones. EM interrupt-ui: state changes on the click, not at animation end | Result section on the review rung; dialog and toast keep behaviour, take the shared tokens and the motion rule of U-02 | manage-page.ts, styles.css |
| U-10 | Header, footer | Two demo strips above the header, brand "Studio booking", footer with only e-mail, Accessibility and Privacy; header height is a fixed 7rem guess | HM: one line nav, clear brand, consistent footer links. UIP: a fixed header must not hide the focused element | No strips; brand "Kiln and Clay Studio"; one primary link "Book a class"; footer links About, Accessibility, Privacy, Manage a booking; `--sticky-header-h` set to the real header height | app.ts, styles.css |
| U-11 | Home | A heading, two sentences, a link and a three-item list | HM: a page is built from the visitor's job, one idea per screen, no invented proof. TS: say the offer in three seconds, one short paragraph | Hero with the studio name, one sentence and Book a class; how booking works in three steps; the six classes as compact cards; a short about; own SVG shapes only; no testimonials, ratings, logos or photos | home-page.ts, styles.css |
| U-12 | All pages | Copy that says demo, fictional, SAMPLE RATES, made up | TS writing: keep the facts a visitor needs (limits, what happens next) beside the action in plain words, and never invent outcomes. HM: write as the owner would say it at a counter, no invented facts | Plain site copy from the table in section 3; the true lines stay (no payment, rates for guidance, SGD, bookings in this browser) | files of section 3 |

## 3. Visible hits and their new text

Searched: frontend/src (templates, constants, route titles and descriptions), frontend/public, frontend/public-demo, index.html and index.demo.html, core/seo.ts, ics.ts, scripts/gen-seo-files.mjs output, the 404 pages. core/seo.ts holds no JSON-LD, so there is none to change. robots.txt, sitemap.xml, 404.html, og-image.png (no text) and the page titles hold no hit.

| File | Old text | New text |
|---|---|---|
| app.ts:17 | Demo studio: no real bookings, no real payments | (strip removed) |
| app.ts:19 | Demo mode: your booking is kept in this browser only; the real version stores it in a Django database | (strip removed; the storage line moves to the confirmation and Privacy pages) |
| app.routes.ts:19 | Kiln and Clay Studio is a fictional pottery studio. Browse six classes and try the demo booking flow. | Kiln and Clay Studio is a pottery studio in Singapore. Browse six classes and book a place online. |
| app.routes.ts:23 | Search the six pottery classes of the fictional Kiln and Clay Studio by name, level, price, length and day. | Search the six pottery classes of Kiln and Clay Studio by name, level, price, length and day. |
| app.routes.ts:29 | About Kiln and Clay Studio: a fictional pottery studio made up for a booking demo. | About Kiln and Clay Studio and its six pottery classes. |
| app.routes.ts:32 | What this demo site keeps in your browser, that it sets no cookies of its own, and how to clear it. | What this site keeps in your browser, that it sets no cookies of its own, and how to clear it. |
| home-page.ts:10 | Kiln and Clay Studio is a fictional studio. This site is a demo: nothing you book here is real and no payment is taken. | Book a place in a class in three steps. No payment is taken when you book. |
| about-page.ts:9 | Kiln and Clay Studio is a fictional pottery studio. It was made up for a demo project that shows how a booking site can be built. | Kiln and Clay Studio teaches pottery in six classes: wheel, hand-building, glazing, mugs, vases and one for small hands. |
| about-page.ts:10 | There is no real studio behind it. For that reason this site gives no street address and no phone number, and nothing you book is real. | To reach the studio, write to hello@example.com. |
| about-page.ts:11 | The six classes, their texts and their drawings were written for this project. Times are shown in the studio zone, Singapore time. | Times are shown in the studio zone, Singapore time. |
| accessibility-page.ts:8 | This demo site is built towards WCAG 2.2 level AA. | This site is built towards WCAG 2.2 level AA. |
| privacy-page.ts:11 | the demo bookings of this browser (the demo site has no server) | the bookings made in this browser when the site runs without the booking server |
| privacy-page.ts (key list) | key name kc.demo.v1 printed verbatim | name unchanged (renaming would change stored data); allowed by name in the Part 9 check, see DECISIONS.md |
| confirmation-page.ts:45 | Estimate, SAMPLE RATES. The studio charges SGD. | Rates are set by the studio and are for guidance only. The studio charges SGD. |
| confirmation-page.ts:48 | No payment was taken. Demo studio. | No payment was taken. (plus, only when the site runs without the server: Your booking is kept in this browser.) |
| quote-table.ts:34 | Estimate, SAMPLE RATES. The studio charges SGD. | Rates are set by the studio and are for guidance only. The studio charges SGD. |
| ics.ts:9 | Kiln and Clay Studio (fictional), Singapore | Kiln and Clay Studio, Singapore |
| ics.ts:47 | No payment was taken. Demo studio. | No payment was taken. |
| ics.ts:51 | PRODID -//Kiln and Clay Studio//Booking demo//EN | -//Kiln and Clay Studio//Booking//EN |
| contracts/seed.json:20,39,58,77,96,115 (six copies; also demo-seed.ts lines 22 to 117 by generator, and contracts/classes.detail.response.json:27) | Cancel in the app up to the session start. Fictional studio: no payment is taken. | Cancel in the app up to the session start. No payment is taken. |

Noticed, not changed: `SAMPLE_LABEL` in backend/booking/quote.py:21 and the `label` field of the exchange-rates answer (the UI no longer renders it), contracts and OpenAPI descriptions, backend e-mail text, discount codes SAMPLE10, SAMPLE5OFF and SAMPLEGROUP (typed by the visitor), the word fictional in backend serializers and models.

The check that guards these rows is `scripts/check-no-demo-text.mjs` (NF-UX-01). It reads string literals and template text of the frontend `.ts` files, the text and attributes of the `.html` files and the files of `public*/`, and skips comments, import paths, bindings, class and id values, spec files and `src/testing`. It bans demo, SAMPLE RATES, fictional, fake, not real and made up. Its allow list has three entries, each with a reason in the script header: the key name `kc.demo.v1` (D-87), the `label` of the generated rates data and the `description` of the generated seed (neither is rendered). It has no workflow step because `.github/workflows` is not edited in Part 9; `node --test "scripts/*.test.mjs"` runs it on the real tree (T-UX-006).

## 4. Not done and why

- No web font and no photo: the CSP allows the own origin only and the budget has no room; pictures stay own SVG and CSS.
- No new colour token unless it is added to UIUX.md 2.1 and passes `scripts/check-contrast.mjs`.
- No behaviour change: routes, validation, API calls, booking rules, limits and seed numbers stay.
- No invented testimonials, ratings, awards, staff, street address, phone number or social account. The contact e-mail stays as the pages hold it.
- No page transition, parallax, scroll reveal or carousel: they add motion on pages visitors see once per step.
- API labels, e-mail text and discount code names stay (section 3).

## 4a. Result per finding

- U-10 (batch 9.5, K-9.5.2): brand "Kiln and Clay Studio" (also the page title suffix and both index files), one primary link "Book a class", footer navigation labelled "Footer" with the studio name and the contact line kept, header always two rows from 48rem with one token of 8rem (D-89). Tests: T-UX-016, T-UX-017, T-UX-018, T-UX-019 (shell.spec.ts, a11y.spec.ts).
- U-11 (batch 9.5, K-9.5.2): Home with hero, three steps, the six classes as compact cards with a loading state of the same parts and a Retry state, and a short about. Tests: T-UX-020 to T-UX-024 (pages/home-page.spec.ts).

- U-01 (batch 9.6, K-9.6.2): one skeleton component for Classes and Home (`ui/class-card-skeleton.ts`) with the slot classes of the real card parts; six placeholders; the result-count line is reserved; the old 8rem box and the two bars are removed. Tests: T-UX-027, T-UX-028, T-UX-029, T-UX-030 (features/classes/class-card-skeleton.spec.ts).
- U-03 (batch 9.6, K-9.6.2): the Classes card has the slot parts in order with the one primary Book button last and at the foot, the title link on the `h2`. Test: T-UX-025 (same spec).
- U-02 (batch 9.6, K-9.6.2): audit of styles.css found three motion declarations. The skip link transition on focus is removed (a keyboard action must not animate). The skeleton pulse takes `var(--ease)` and `calc(var(--dur-base) * 6)` instead of 1.2s ease-in-out, with opacity only, only for `no-preference`. Added: card hover border colour inside `(hover: hover)`, button press scale on `:active:not(:focus-visible)`. No component or template declares a transition or animation. Tests: T-UX-036 to T-UX-039 (motion.spec.ts). The 1.2 s pulse is written as 6 times `--dur-base` so no third duration token is added.

- U-04 to U-09 (batch 9.7, K-9.7.2): class details head block with a capped drawing and the Book link in it (U-04, T-UX-031); the session rows, price area and Continue row keep their markup and take the shared scale (U-05, T-UX-033, T-UX-043); field borders fixed in every state, bold labels, error colour on the border (U-06, T-UX-032); price table restacks at 40rem and narrower with a label on every cell, review lists use `minmax(0, ...)` columns (U-07, T-UX-033); confirmation reference in a framed block, print keeps it together (U-08, T-UX-034); Manage keeps its form, result and dialog, only checked (U-09, T-UX-035). Also: stepper rows of 44 px at 320 px and four columns from 40rem, one primary link on the 404 and error pages, h2, h3 and prose measure on the token scale (D-93), forced-colours borders for the new boxes. Tests: `booking-layout.spec.ts` (T-UX-031 to T-UX-035, T-UX-042, T-UX-043), including the one-h1 and one-primary-button checks of About, Accessibility, Privacy, 404 and error.
- U-12 (batches 9.3 and 9.4, K-9.3.2, K-9.4.2): every row of section 3 is rewritten, the check `scripts/check-no-demo-text.mjs` guards it. Tests: T-UX-001 to T-UX-015 (scripts/check-no-demo-text.test.mjs, scripts/ux-close-out.test.mjs, pages/static-pages.spec.ts, features/booking specs).
- Not implemented, with the reason: the time page session rows have no new markup (U-05 takes the shared scale only, because the rows needed no markup change to follow the scale, and none was made without a browser to check it); the Manage dialog and toast are checked and not restyled (U-09, they already use tokens and no motion); the sticky header height (U-10) is computed, not measured (D-89); the Home placeholders use the shared skeleton and not a second set (U-11). Also not done, for the owner: lowering `layout-shift-budget.json` after the next e2e run (not edited in Part 9).
- Not done in batch 9.7: the session rows of the time page got no new markup (U-05 is the shared scale only); the Manage dialog and toast styles stay in the component, not moved to styles.css (they already use tokens and no motion); no `h1` text, label, button name or selector changed except the confirmation label, which keeps its text. Markup changed on purpose: `.class-head` wrapper and `.class-head-art` in class details, `data-label` on the price table cells, `.reference-label` span in the confirmation, `.page-actions` and `btn btn-primary` on the 404 and error links. No existing unit test needed an edit.

## 5. Not verified

Visual effect and layout shift are unverified until the next e2e run on GitHub (`e2e.yml`); the layout-shift budget file is not edited in Part 9.

## 6. Sources

The four skills (ui-ux-pro-max, hallmark, taste-skill, emil; names and URLs: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill, https://github.com/nutlope/hallmark, https://github.com/leonxlnx/taste-skill, https://github.com/emilkowalski/skills; MIT) were read from a directory outside the repository and are guidance only; no text of them is copied here.

## Pass 2 (Part 9b, visual design)

Part 9 fixed copy and structure; the owner's screenshots showed the look was still plain. Pass 2 is the visual pass of Part 9b (SPEC.md 4.11, D-96 to D-103). One line per component: the principle that drove the choice, from which skill, in my words. Where the owner's brief and a skill disagree the brief wins (D-96). Not verified: no browser ran, so every row is judged from templates and style sheets, and the look is unverified until the owner's screenshots and the next e2e run.

| # | Component | Skill and principle that drove the choice |
|---|---|---|
| 1 | Header | ui-ux-pro-max: a fixed bar must not hide a focused element, so the root has scroll-padding-top of the bar height. hallmark: one line of links, folded behind a menu button when they no longer fit. emil: a menu opened by keyboard gets no animation. |
| 2 | Home | hallmark: a hero is a headline, one sentence and two actions, and bands change the paper tone in steps. taste-skill: a drawing is large, lit from one side, has a contact shadow and a name for screen readers. hallmark forbids drawn art; the brief wins, so the drawing is kept to three tones. |
| 3 | Class cards | ui-ux-pro-max: one primary action in each area, so one button and one tab stop per card. hallmark: a tint is a well, and hover gives one signal. emil: lift only with a pointer that hovers, and only by transform. |
| 4 | Classes page | ui-ux-pro-max: reveal advanced filters on demand and keep the active ones visible as chips that wrap. A count badge reserves its place so the button does not jump. emil: state changes on the click. |
| 5 | Class details | ui-ux-pro-max: a fixed bottom bar needs padding at the page end and scroll-padding so nothing hides behind it. hallmark: the action repeats beside the content. taste-skill: the price sits next to the choice it belongs to. |
| 6 | Booking flow | ui-ux-pro-max: a multi-step flow shows where you are, and an error sits under its field. hallmark: border width never changes between states. emil: the error row has a reserved size so nothing shifts. |
| 7 | Confirmation | emil: draw one stroke, then the next, and with reduced motion show the end state. hallmark: success is quiet. taste-skill: a Copy button says Copied only after the copy worked. |
| 8 | Typography | hallmark: display text has tight leading and balanced lines. ui-ux-pro-max: body at 16 px or more and 65 to 75 characters a line. emil and the mobile notes: text size follows the screen width by a clamp, in rem. |
| 9 | Motion | emil: short durations, one curve, exits faster than entrances, and only transform and opacity. hallmark: every entrance is visible without script. Two duration tokens and one curve cover all of it. |
| 10 | Links | ui-ux-pro-max: a state is never shown by colour alone, so the current page is a pill and a cue of shape. hallmark: navigation links keep one weight. Links are underlined in running text only. |
