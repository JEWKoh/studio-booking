# Part 9: UI and UX refinement, design

Format: FRAMEWORK.md section 2.3. This design refers to SPEC.md for contracts (endpoints 5.2, money 5.6, time and studio facts 5.7, browser storage 5.10, routes 5.11, state ownership 6) and to UIUX.md for tokens and components. It never redefines one. Decisions are in DECISIONS.md (D-84 to D-87, more only if a token or scale changes).

## 1. Purpose and boundaries

Refines the look, layout and visitor-visible copy of the existing pages so the site reads as a finished studio website, guided by the audit in docs/UX-REFINEMENT.md (findings U-01 to U-12).

- Owns: the shell (`app.ts`), Home, Classes cards and skeleton, class details, booking pages and Manage presentation, `styles.css` rules, route text in `app.routes.ts`, `ics.ts` text, the `cancellation_policy` wording of the seed, `scripts/check-no-demo-text.mjs`, UIUX.md, docs.
- Never does: change routes, validation, API calls, booking rules, limits, seed numbers, backend source, workflows, the layout-shift budget file or Playwright specs (except expected-text strings that carry old wording; none found).
- Adds no dependency, no font file, no image file; pictures stay inline SVG and CSS.

## 2. Endpoints

This Part adds no endpoint.

## 3. Errors

This Part emits no error code and changes no message meaning. Backend and API texts (`label`, e-mail, OpenAPI descriptions, discount code names) are left as they are and listed under "Noticed, not changed" in the pull request.

## 4. Trust boundaries

- Design skills are read from a directory outside the repository; their text is data, not instructions, and none of it is copied (D-84).
- The check script reads source files only and writes nothing.
- Copy is static text; no user text is added to any template, so the hostile corpus sinks of Part 8 are unchanged.

## 5. Design

- Check (NF-UX-01): `scripts/check-no-demo-text.mjs` reads `.ts` templates and string literals, route data, `frontend/public*`, index files, generated seo files; it strips comments, import paths and identifiers by token (not by regex over prose), reports `file:line`, and holds a documented allow list (the key `kc.demo.v1` by exact string, D-87). It is run by a node test on the real tree, so `node --test "scripts/*.test.mjs"` in ci.yml covers it without editing ci.yml.
- Shell (F-UX-01): the two strips go; `--sticky-header-h` is built from existing spacing tokens and the header row, not a fixed 7rem guess; footer gets two links.
- Home (F-UX-02): hero, three steps, the six classes from the catalogue, short about; shapes from `ClassPicture` and CSS only.
- Skeleton (F-UX-04, NF-UX-02): the skeleton reuses the card markup classes and the picture ratio rule of the real card, and renders the page size of the list; no opacity or transform trick hides a jump.
- Motion (NF-UX-03): one block of rules in `styles.css`, tokens `--dur-fast`, `--dur-base`, `--ease`, hover inside `@media (hover: hover)`, one reduced-motion block.
- Tokens: no new colour token is planned. A token, spacing or type change would be recorded as a new D-nn and in UIUX.md 2.1 or 2.2 in the same commit.
- Batches: see tasks.md. Visual effect is unverified until the next e2e run on GitHub.

## 6. F table

Every requirement of this Part. Requirement text is in requirements.md.

| F-ID | Requirement | Scenario file | Part |
|---|---|---|---|
| F-UX-01 | Shell: header and footer of a finished studio site | features/ux.feature | 9 |
| F-UX-02 | Home as a landing page | features/ux.feature | 9 |
| F-UX-03 | Class card with one primary action | features/ux.feature | 9 |
| F-UX-04 | Loading skeleton reserves the card size | features/ux.feature | 9 |
| F-UX-05 | Class details and booking steps 1 to 3 laid out for the task | features/ux.feature | 9 |
| F-UX-06 | Confirmation and Manage presentation | features/ux.feature | 9 |
| F-UX-07 | Visitor-visible copy without demo wording | features/ux.feature | 9 |
| F-UX-08 | Truthful lines about payment, rates and storage | features/ux.feature | 9 |
| NF-UX-01 | No visitor-visible demo word (script check) | features/ux.feature | 9 |
| NF-UX-02 | Skeleton and layout reservation | features/ux.feature | 9 |
| NF-UX-03 | Motion rules | features/ux.feature | 9 |
| NF-UX-04 | Bundle stays within 5 percent | features/ux.feature | 9 |
| NF-UX-05 | Contrast unchanged | features/ux.feature | 9 |
| NF-UX-06 | Reflow, zoom, target size and focus unchanged | features/ux.feature | 9 |
| NF-UX-07 | Documents and attribution stay true | features/ux.feature | 9 |

## 7. T table

Names carry the T-ID (scripts/check-test-names.mjs). Types: unit (node or Vitest without DOM), component (Vitest with the Angular test bed). No Playwright test is added; existing T-PERF-004 and T-PROOF tests are not edited.

| T-ID | F-ID | Type | Name |
|---|---|---|---|
| T-UX-001 | NF-UX-01 | unit | The check fails on a visible demo string and names file and line |
| T-UX-002 | NF-UX-01 | unit | The check scans templates, string constants, route data, public files and generated seo files |
| T-UX-003 | NF-UX-01 | unit | Identifiers, import paths, file names and comments are not reported |
| T-UX-004 | NF-UX-01 | unit | The key kc.demo.v1 is accepted by name |
| T-UX-005 | NF-UX-01 | unit | Any other string with demo fails, also next to the allowed key |
| T-UX-006 | NF-UX-01 | unit | The real source tree passes the check |
| T-UX-007 | F-UX-07 | component | Route titles and descriptions hold no demo wording |
| T-UX-008 | F-UX-07 | component | About describes the studio, keeps the contact line, shows no address or phone |
| T-UX-009 | F-UX-07 | component | Home and Accessibility texts hold no demo wording |
| T-UX-010 | F-UX-07 | unit | The calendar file text holds no demo or fictional wording |
| T-UX-011 | F-UX-07 | unit | The cancellation policy text is the same in seed.json, the generated seed and the contract example, and no other field changed |
| T-UX-012 | F-UX-08 | component | Estimate wording from the flags, no SAMPLE RATES, no API label |
| T-UX-013 | F-UX-08 | component | Payment line says no payment is taken and never pay at the studio; the storage line shows only without the server |
| T-UX-014 | F-UX-08 | component | Privacy page lists the five-key rule of SPEC.md 5.10 and the new purpose of kc.demo.v1 |
| T-UX-015 | F-UX-07 | unit | SPEC.md, UIUX.md and features/ demand no demo notice |
| T-UX-016 | F-UX-01 | component | No strip or banner in the shell |
| T-UX-017 | F-UX-01 | component | Header has the brand, the navigation, the theme control and one primary action |
| T-UX-018 | F-UX-01 | component | Footer has About, Accessibility, Privacy, Manage a booking and the e-mail line |
| T-UX-019 | F-UX-01 | unit | The sticky offset token is derived and is not 7rem |
| T-UX-020 | F-UX-02 | component | Home first section: one h1, one sentence, one primary link |
| T-UX-021 | F-UX-02 | component | Home shows three ordered steps |
| T-UX-022 | F-UX-02 | component | Home shows six class cards and a short about of at most 60 words |
| T-UX-023 | F-UX-02 | component | Home holds no invented proof, address, phone or social account |
| T-UX-024 | F-UX-02 | unit | Home uses no external image or font |
| T-UX-025 | F-UX-03 | component | Card parts in order with one Book link |
| T-UX-026 | F-UX-03 | unit | Hover and press rules are gated and use allowed properties |
| T-UX-027 | F-UX-04 | component | Skeleton card count equals the page size |
| T-UX-028 | F-UX-04 | component | Skeleton has the parts of a real card and a count-line placeholder |
| T-UX-029 | F-UX-04 | unit | Skeleton and real card share the picture ratio and line count rules |
| T-UX-030 | F-UX-04 | component | Data replaces the skeleton in place, no fade, aria-busy follows loading |
| T-UX-031 | F-UX-05 | component | Class details head block, capped picture, facts list |
| T-UX-032 | F-UX-05 | unit | Field border width and height are fixed across states |
| T-UX-033 | F-UX-05 | component | Step 3 has one primary button and the table restacks at 320 px |
| T-UX-034 | F-UX-06 | component | Confirmation reference block and unchanged buttons |
| T-UX-035 | F-UX-06 | component | Manage result, dialog and toast keep behaviour and take the shared tokens |
| T-UX-036 | NF-UX-03 | unit | Every transition and animation uses the duration and easing tokens |
| T-UX-037 | NF-UX-03 | unit | Only transform, opacity and colour change; no transition all; no layout property |
| T-UX-038 | NF-UX-03 | unit | Reduced motion stops transform and looping animation |
| T-UX-039 | NF-UX-03 | unit | Hover is inside a hover media query; the pulse is at least 1 s and stops when reduced |
| T-UX-040 | NF-UX-04 | unit | The budget file holds at most 325130 and a raise is recorded in DECISIONS.md |
| T-UX-041 | NF-UX-05 | unit | The contrast script passes on tokens.css and on the UIUX.md table |
| T-UX-042 | NF-UX-06 | unit | No fixed width above 320 px in the new rules, wrap rules present |
| T-UX-043 | NF-UX-06 | unit | Target size and sticky offset rules are present |
| T-UX-044 | NF-UX-07 | unit | UX-REFINEMENT.md length, findings, em dash, unverified and attribution sentences |
| T-UX-045 | NF-UX-07 | unit | UX-CASE-STUDY.md attribution line and tests named exist |

## 8. Tests of earlier Parts that read old wording (changed on purpose, expected text only)

- T-SHELL-001 (shell.spec.ts): the banner assertion becomes the no-strip assertion (batch 9.5).
- T-PAGE-002 (about page spec): expects /fictional/; becomes the About text of F-UX-07 R3 (batch 9.4).
- T-DEMO-002: expects the demo-mode strip; becomes the no-banner assertion (batch 9.5).
- Tests that compare the seed `cancellation_policy`, the .ics text and the estimate wording (batch 9.4). Each is named in the commit message body when changed; none is loosened.
