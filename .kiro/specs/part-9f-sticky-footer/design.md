# Part 9f: Sticky footer, design

Format: FRAMEWORK.md section 2.3. Contracts and tokens are in SPEC.md and UIUX.md. Decisions: D-115.

## 1. Purpose and boundaries

Makes a short page as high as the screen so the footer sits at the bottom edge. Owns `frontend/src/styles.css`, the tests and the documents. Never changes routes, API, backend, `app.ts`, e2e files, workflows or `layout-shift-budget.json`. No browser ran.

## 2. Endpoints, 3. Errors, 4. Trust boundaries

None. No request, no error code, no visitor value in a template.

## 5. Design

### 5.1 Cause

`app-root` is an unknown element, so it is `display: inline`. Its children (skip link, header, `main`, footer, live region) are blocks inside an inline box, and nothing gives the page a minimum height. Measured by the owner in Chrome at 768 x 844: `/about` has `scrollHeight` 844 and footer bottom 730; `/nope` has footer bottom 627.

### 5.2 Fix

```
app-root { display: flex; flex-direction: column; min-block-size: 100vh; min-block-size: 100svh; }
main { flex: 1 0 auto; }
.site-footer { flex: none; }
@media print { app-root { display: block; min-block-size: 0; } }
```

- The `100vh` line is the fallback; a browser with `svh` reads the second line (same order as the D-99 rule uses `svh` alone for the data pages).
- `main` grows by `flex-grow: 1` and never shrinks below its content (`flex-shrink: 0`, `flex-basis: auto`). A long page is taller than `100svh`, so the footer bottom equals `scrollHeight`.
- Children that are out of flow stay out of flow: `.skip-link`, `.top-sentinel` (absolute), `.live-region` (fixed) and the fixed `.book-bar` and `.continue-row`. The header stays `position: sticky` (a flex item of a column container keeps it). Source order is unchanged, so the focus order is unchanged. `scroll-padding-top` is on `html` and is not touched.
- The D-99 rule stays: the four data pages keep `min-block-size: 100svh` inside `main`. Layout shift: while `.is-pending` the footer is `display: none` and `main` fills the screen; when it appears, it takes the place at the bottom, so nothing moves.
- Print: `app-root` is reset to `display: block; min-block-size: 0`, so the printed page has no extra blank page. The print block already hides the header and footer.
- Forced colours and reduced motion: no rule there is touched.

## 6. F table

| F-ID | Requirement | Scenario file | Part |
|---|---|---|---|
| F-VIS-19 | A short page fills the screen and the footer sits at the bottom | features/visual.feature | 9f |
| NF-VIS-13 | Part 9f changes look only and says it was not seen | features/visual.feature | 9f |

## 7. T table

| T-ID | F-ID | Level | Description |
|---|---|---|---|
| T-VIS-078 | F-VIS-19 | unit | `app-root` is `display: flex`, `flex-direction: column`, `min-block-size: 100vh` declared before `min-block-size: 100svh` |
| T-VIS-079 | F-VIS-19 | unit | `main` is `flex: 1 0 auto`; `.site-footer` is `flex: none` |
| T-VIS-080 | F-VIS-19 | unit | The D-99 rule is unchanged, `.live-region` is fixed, the header is sticky, `.skip-link` and `.top-sentinel` are absolute |
| T-VIS-081 | F-VIS-19 | unit | The print block resets `app-root` to `display: block` and `min-block-size: 0` |
| T-VIS-082 | NF-VIS-13 | script | SPEC.md, design.md, requirements.md and D-115 say that no browser ran and name 844, 730 and 627 |

The real check is the owner's: on a tall screen (768 x 1024) About and 404, the footer touches the bottom edge, no cream strip below; on a long page the footer bottom equals `scrollHeight`.
