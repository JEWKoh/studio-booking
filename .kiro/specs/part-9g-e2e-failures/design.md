# Part 9g: Failures of the end-to-end run, design

Format: FRAMEWORK.md section 2.3. Contracts and tokens are in SPEC.md and UIUX.md.

## 1. Purpose and boundaries

Fixes the two failures of the owner's end-to-end run. Owns `frontend/src/styles.css`, the tests and the documents. Never changes routes, API, backend, `app.ts`, workflows or `layout-shift-budget.json`; the only e2e change is the failure message of T-PROOF-007 (the limit line stays). No browser ran.

## 2. Endpoints, 3. Errors, 4. Trust boundaries

None. No request, no error code, no visitor value in a template.

## 5. Design

### 5.1 The two failure messages

- T-PROOF-008 (1280 px, text spacing): `div.visually-hidden.live-region` is reported as an element that overflows its container, with `scrollWidth` over `clientWidth` and a computed `overflow` of `clip`.
- T-PROOF-007 (320 px, text spacing): the chevron `app-icon` of `.summary-toggle` has its right edge at 345 against a viewport of 320.

### 5.2 Cause

- `overflow: clip` (D-112, D-113) clips painting but the box stays a clipped container whose content is wider than the box (`scrollWidth` over `clientWidth`). The check of T-PROOF-008 reads that as an overflow. `overflow: hidden` is forbidden (T-A11Y-008).
- `.summary-toggle` is a `nowrap` flex row with `max-block-size: 3rem` and `nowrap` spans (D-112). With letter, word and line spacing of WCAG 1.4.12 the label and price are wider than 320 px minus padding, the spans cannot shrink (`min-inline-size: auto`) and the chevron is pushed out.

### 5.3 Fix

- `.visually-hidden`, `.step-state` and the narrow `.step-label`: remove `overflow: clip`, add `contain: paint`. Paint containment clips the painting to the padding box, which is 1px, so the text is not drawn outside. The computed overflow is `visible` and there is no clipped container. `clip-path`, the 1px size, `nowrap` and `position: absolute` stay.
- `.summary-toggle`: `flex-wrap: wrap` is allowed, children get `min-inline-size: 0` and normal white space, the chevron gets `flex: none`, `max-block-size` and the fixed height are removed, `min-block-size: 48px`, `padding-inline` is set. The toggle grows by one line when the text needs it.
- The same pattern is read in the stepper row, the header, the Filters toggle, the continue row and the copy button (T-VIS-085).
- The failure message of T-PROOF-007 lists the first five elements whose right edge is beyond the viewport, so the next run names the element.

## 6. F table

| F-ID | Requirement | Scenario file | Part |
|---|---|---|---|
| F-VIS-OVF-1 | A hidden-text box never widens the page (follow-up) | features/visual.feature | 9g |
| F-VIS-OVF-2 | At 320 px with text spacing nothing is beyond the right edge | features/visual.feature | 9g |

## 7. T table

| T-ID | F-ID | Level | Description |
|---|---|---|---|
| T-VIS-083 | F-VIS-OVF-1 | unit | `.visually-hidden`, `.step-state` and the narrow `.step-label` have `contain: paint` and no `overflow` declaration; `clip-path`, 1px, `nowrap`, absolute stay; `.live-region` is fixed |
| T-VIS-084 | F-VIS-OVF-2 | unit | `.summary-toggle` children have `min-inline-size: 0` and no `nowrap`, the toggle has no fixed or maximum block size, `min-block-size` 48px, `padding-inline`, and the chevron is `flex: none` |
| T-VIS-085 | F-VIS-OVF-2 | unit | Audit: no `nowrap` rule outside the short-label list; stepper, header, continue row and bar price can shrink |
| T-VIS-086 | F-VIS-OVF-2 | script | The failure message of T-PROOF-007 lists the first five elements beyond `clientWidth`; the limit line is unchanged |
| T-VIS-087 | F-VIS-OVF-2 | unit | The toggle is a flex row with a gap, no width on label, price or chevron, and border, block padding and one line fit in 48px (replaces the one-line part of T-VIS-068) |
| T-VIS-088 | F-VIS-OVF-2 | script | The T-PROOF-007 message reads `getAttribute('class')`, not `className` |

Changed on purpose: T-VIS-066, T-VIS-072, T-VIS-074 (assert `contain: paint` instead of `overflow: clip`) and T-VIS-068 (no `nowrap`, no maximum height). The real check is the owner's end-to-end run: T-PROOF-007 and T-PROOF-008.
