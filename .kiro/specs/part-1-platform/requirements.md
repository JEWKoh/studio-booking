# Part 1: Platform skeleton, requirements

Format: FRAMEWORK.md section 2.1. One F-ID or NF-ID per requirement, one observable behaviour per line, every line testable, an error code named for every failure path. Contracts, error codes, numbers and rules are defined once in SPEC.md and are referred to here, not repeated. Scenarios are in `features/`, tests in the design.md T table, tasks in tasks.md. This file holds 41 requirements.

Status: draft written in the planning task. The build session of this Part reviews and corrects it once against SPEC.md, FRAMEWORK.md and `contracts/` before writing code; SPEC.md wins any conflict.

### F-DATA-01: Data model with constraints (ClassType, Session, Booking)   (Part 1)

- R1. WHEN the migrations are applied THE system SHALL create ClassType, Session and Booking in third normal form with foreign keys, on_delete PROTECT from Session to ClassType and from Booking to Session, and UTC datetimes.
- R2. WHEN a row breaks a rule THE system SHALL refuse it in the database through CHECK constraints (price at least 0, capacity at least 0, participants 1 to 4, status confirmed or cancelled) and UNIQUE constraints (slug, reference, idempotency key).
- R3. IF a class or a session that has bookings is deleted THEN THE system SHALL refuse with a protected-object error and keep every row.
- R4. WHEN money is stored THE system SHALL use DecimalField with max_digits 8 and decimal places 2 and a currency code.

Out of scope: The price snapshot fields (F-BOOK-03) and discount, rate and history tables (Part 4).

### F-DATA-02: Migrations apply from empty and reverse   (Part 1)

- R1. WHEN all migrations are applied to an empty database THE system SHALL finish without error and create every table and constraint.
- R2. WHEN the migrations are reversed one by one to zero THE system SHALL finish without error where a reverse exists, and SHALL list any irreversible migration with a reason.
- R3. IF the models and the migrations differ THEN THE system SHALL fail the check (makemigrations --check).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-DATA-03: Seed command (6 classes, 14 days, fixed anchor, fake data)   (Part 1)

- R1. WHEN the seed command runs with an anchor date THE system SHALL create the six classes of SPEC.md section 5.7 and 14 days of sessions starting at the anchor, closed on Mondays, with start times 10:00, 14:00 or 18:30 studio time.
- R2. WHEN the seed command runs twice THE system SHALL create no duplicate row.
- R3. WHEN the seed command runs THE system SHALL create at least one sold-out session and one nearly full session with fake bookings on the example.com domain, and the sample discount codes and sample rates once Part 4 tables exist.
- R4. IF the environment variable for the admin password is missing and DEBUG is off THEN THE system SHALL refuse to create the staff user and exit non-zero.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-DATA-04: Django admin for staff   (Part 1)

- R1. WHEN staff log in to the Django admin THE system SHALL let them list, create, change and delete ClassType and Session, and list and read Booking.
- R2. WHILE the admin shows a booking THE system SHALL show the version, reference and status read-only.
- R3. IF a visitor who is not logged in opens the admin pages THEN THE system SHALL redirect to the login page and show no data.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-SHELL-01: App shell: banner, header, navigation, footer help and contact, landmarks   (Part 1)

- R1. WHEN any page is shown THE system SHALL show the banner "Demo studio: no real bookings, no real payments", a header with the site name, navigation and the theme control, a main landmark and a footer with help and contact in the same place on every page.
- R2. WHEN the build is the demo build THE system SHALL also show "Demo mode: your booking is kept in this browser only; the real version stores it in a Django database".

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-SHELL-02: Stepper progress indicator   (Part 1)

- R1. WHEN a booking step is shown THE system SHALL show a stepper with the four steps, mark the current step with aria-current="step" and show the step number and name as text.
- R2. WHILE a step is not yet reached THE system SHALL show it as not reached with text, not by colour alone.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-SHELL-03: Friendly error page and 404 page with a way back   (Part 1)

- R1. IF an unknown route is opened THEN THE system SHALL show the 404 page with a link back to Home and to Classes and the status in the page title.
- R2. IF an unexpected error reaches the error handler THEN THE system SHALL show the friendly error page with a way back and SHALL NOT show a stack trace or technical text.
- R3. WHEN the 404 or error page is shown THE system SHALL carry the robots noindex tag.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-SHELL-04: Route announcements, focus move and scroll restoration   (Part 1)

- R1. WHEN the route changes THE system SHALL move focus to the main heading of the new page, announce the page title once through the live region and update the document title.
- R2. WHEN the visitor goes Back THE system SHALL restore the scroll position, and WHEN a new page opens THE system SHALL start at the top.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### F-SHELL-05: One polite live region   (Part 1)

- R1. WHEN a status message is needed THE system SHALL announce it through the single polite live region owned by LiveRegionService and no component SHALL own another live region.
- R2. IF the same message is announced twice in a row THEN THE system SHALL still make the second one audible by clearing the region between them.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-CI-01: ci.yml with jobs build, test, audit, secret-scan   (Part 1)

- R1. WHEN a pull request is opened or a commit is pushed to its branch THE system SHALL run the workflow ci.yml with exactly the jobs named build, test, audit and secret-scan.
- R2. WHEN the jobs build and test run THE system SHALL cover both the frontend and the backend in each job.
- R3. IF any job fails THEN THE system SHALL mark the workflow failed and SHALL NOT skip a job that needs the database.

Out of scope: Required-check settings in GitHub (the owner sets them).

### NF-CI-02: check-docs: PROGRESS.md 25 lines and four lines   (Part 1)

- R1. WHEN check-docs runs THE system SHALL pass only if PROGRESS.md has at most 25 lines.
- R2. WHEN check-docs runs THE system SHALL pass only if PROGRESS.md has one line starting with each of "Last completed Part:", "Branch:" (with "Pull request" on the same line), "Next step:" and "Open problems:".
- R3. IF a required line is missing or the file is longer than 25 lines THEN THE system SHALL exit with a non-zero code and name the missing rule.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-CI-03: check-pr-body: 10 lines, Noticed and Skipped   (Part 1)

- R1. WHEN check-pr-body runs THE system SHALL pass only if the pull request description has at most 10 lines, one line starting with "Noticed, not changed:" and one line starting with "Skipped:".
- R2. IF the description comes from the pull_request event and is missing or invalid THEN THE system SHALL fail the check and say which rule failed.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-CI-04: Licence audit for npm and pip with the allowed ids and recorded exceptions   (Part 1)

- R1. WHEN the licence audit runs on the npm lockfile and on the pinned Python requirements THE system SHALL accept only the allowed licence ids (MIT, ISC, BSD-2-Clause, BSD-3-Clause, Apache-2.0, 0BSD, BlueOak-1.0.0, CC0-1.0, Unlicense) and the exceptions recorded in DECISIONS.md D-05 and D-26.
- R2. WHEN a licence expression has OR THE system SHALL accept it if one alternative is allowed, and WHEN it has AND THE system SHALL accept it only if every part is allowed.
- R3. IF a package has a licence that is neither allowed nor a recorded exception THEN THE system SHALL fail and print the package name, version and licence.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-CI-05: npm audit, pip-audit, exact pins, lockfiles, SHA-pinned Actions, minimal permissions   (Part 1)

- R1. WHEN the audit job runs THE system SHALL run npm audit and pip-audit and fail on a high or critical advisory that is not recorded in DECISIONS.md with a reason and an expiry date.
- R2. WHEN the build job installs packages THE system SHALL use npm ci with --ignore-scripts and pip install with --require-hashes.
- R3. WHEN a workflow file is checked THE system SHALL require every Action to be pinned by its full 40 character commit SHA from DECISIONS.md D-02, an explicit minimal permissions block and no Action outside the recorded eight.
- R4. IF a package.json or requirements file holds a version range THEN THE system SHALL fail the check.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-CI-06: Secret scan   (Part 1)

- R1. WHEN the secret scan runs THE system SHALL fail on a string that matches a listed token or key pattern in any tracked file.
- R2. WHEN the scan finds a match THE system SHALL print the file and line and SHALL NOT print the matched secret.
- R3. WHILE the file .local/ is gitignored THE system SHALL NOT scan or upload it.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-TST-01: Test runners and layout (pytest-django, Vitest, node --test, contracts)   (Part 1)

- R1. WHEN the repository is set up THE system SHALL provide the runners recorded in DECISIONS.md D-19: pytest-django for the backend, Vitest for the frontend, node --test for scripts and Playwright for end-to-end runs in GitHub Actions only.
- R2. WHEN a contract example in contracts/ is added THE system SHALL be read by a backend contract test and a frontend contract test.
- R3. IF a test name has no T-ID THEN THE system SHALL fail the test-name check.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-TST-02: Coverage report per Part against the targets   (Part 1)

- R1. WHEN the coverage report runs for a Part THE system SHALL print the line coverage per package and compare it to the targets of FRAMEWORK.md section 5 (domain 90, API handlers 80, UI components 70).
- R2. IF a target is missed THEN THE system SHALL list the package and the number and the Part SHALL NOT be called done without a recorded decision.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-DB-02: No SQL built from strings (check script)   (Part 1)

- R1. WHEN the SQL check runs on the backend code THE system SHALL fail on raw SQL, string-built queries, cursor.execute with formatted text, extra(), RawSQL and raw() unless a listed exception with a DECISIONS.md reference exists.
- R2. WHEN a migration uses RunSQL THE system SHALL require a listed exception.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEC-03: check-no-unsafe-html for frontend and Django   (Part 1)

- R1. WHEN check-no-unsafe-html runs on frontend/src THE system SHALL fail on [innerHTML], bypassSecurityTrustHtml, bypassSecurityTrustScript, bypassSecurityTrustStyle, bypassSecurityTrustUrl, bypassSecurityTrustResourceUrl, innerHTML, outerHTML, insertAdjacentHTML, document.write, eval, new Function and nativeElement property writes from user text.
- R2. WHEN it runs on the Django code THE system SHALL fail on mark_safe, the safe filter and format_html with a variable that holds user text.
- R3. IF an exception is needed THEN THE system SHALL accept it only when it is listed with a DECISIONS.md reference, and the allowlist starts empty.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEC-05: Secrets from environment, refuse to start without them, ALLOWED_HOSTS   (Part 1)

- R1. WHEN the app starts with DEBUG off THE system SHALL require DJANGO_SECRET_KEY, DJANGO_ALLOWED_HOSTS and DJANGO_ADMIN_PASSWORD from the environment, and no default secret SHALL exist in code.
- R2. IF a required variable is missing THEN THE system SHALL refuse to start and name the missing variable without printing any secret value.
- R3. WHEN ALLOWED_HOSTS is checked THE system SHALL hold only the hosts of the environment variable.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEC-06: Security headers and settings test with DEBUG off, no stack traces   (Part 1)

- R1. WHEN a response is sent with DEBUG off THE system SHALL include X-Content-Type-Options nosniff, a Referrer-Policy, a Cross-Origin-Opener-Policy and clickjacking protection as recorded in docs/SECURITY.md.
- R2. WHEN a settings test runs with DEBUG off THE system SHALL show that HSTS is configured only for HTTPS runs and is off for the local HTTP run.
- R3. IF an unhandled error occurs THEN THE system SHALL answer with a plain error and no stack trace, no settings and no SQL (the E_INTERNAL JSON body for /api/ paths comes with F-API-01).

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEC-07: Django CSP in report-only mode   (Part 1)

- R1. WHEN a Django response is sent THE system SHALL send the policy in Content-Security-Policy-Report-Only using the Django CSP middleware, with the nonce from the csp context processor.
- R2. WHILE the policy is report-only THE system SHALL still send the header on every response, so batch 7.4 can switch it to enforced with no new directive.
- R3. IF the admin needs a different policy THEN THE system SHALL set it for the admin views with the csp override decorator and record it in docs/SECURITY.md.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEC-14: Django admin escapes user text   (Part 1)

- R1. WHEN the admin shows text that a visitor typed THE system SHALL show it escaped, as plain text.
- R2. WHEN the check runs on Django templates and admin code THE system SHALL fail on mark_safe and the safe filter.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEC-19: No third-party scripts, fonts, analytics or CDN   (Part 1)

- R1. WHEN the app is built THE system SHALL contain no third-party script, font, analytics, CDN or tracking pixel.
- R2. WHEN a page loads THE system SHALL make requests to its own origin only.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-SEC-20: No CORS headers and no cookies from the API   (Part 1)

- R1. WHEN any API response is sent THE system SHALL send no Access-Control-Allow header.
- R2. WHEN any API response is sent THE system SHALL set no cookie.
- R3. WHEN the admin is used THE system SHALL set only the Django session and CSRF cookies.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-A11Y-01: Skip link, unique landmarks, one h1, ordered headings   (Part 1)

- R1. WHEN any page loads THE system SHALL provide a skip link as the first focusable item that moves focus to the main landmark.
- R2. WHEN any page is shown THE system SHALL have exactly one h1, headings that do not skip a level and unique landmark labels.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-A11Y-02: Visible focus not hidden by a sticky header   (Part 1)

- R1. WHEN an element receives keyboard focus THE system SHALL show a focus indicator of at least the width and contrast of UIUX.md tokens and SHALL NOT let the sticky header cover it (scroll-padding-top and scroll-margin-top).
- R2. WHEN tabbing down a long page THE system SHALL keep the focused element at least partly visible.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-A11Y-03: Targets at least 44 px (WCAG minimum recorded too)   (Part 1)

- R1. WHEN an interactive control is shown THE system SHALL give it a target of at least 44 by 44 CSS pixels (the project rule), which is larger than the WCAG 2.2 minimum recorded in docs/ACCESSIBILITY.md.
- R2. WHERE a control is inline text in a sentence THE system SHALL follow the inline exception of the criterion and record it.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-A11Y-04: prefers-reduced-motion removes animation   (Part 1)

- R1. WHILE prefers-reduced-motion is reduce THE system SHALL run no animation or transition longer than 0.01 ms and no transform animation.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-A11Y-05: Layout supports zoom, reflow at 320 px and text spacing   (Part 1)

- R1. WHEN the page is zoomed to 200 percent or the viewport is 320 CSS px wide THE system SHALL reflow with no horizontal scroll and no clipped content.
- R2. WHEN the text spacing of WCAG 1.4.12 is injected THE system SHALL show no clipped or overlapping content.
- R3. WHILE the device orientation changes THE system SHALL NOT lock it.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-A11Y-06: axe on the shell pages in both themes   (Part 1)

- R1. WHEN each shell page is checked with axe in the light and the dark theme THE system SHALL report no violation.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-DM-01: Three-way theme control, labelled, keyboard operable   (Part 1)

- R1. WHEN the header is shown THE system SHALL offer a labelled three-way choice System, Light, Dark as a radio group that works with the keyboard, and the default SHALL be System.
- R2. WHEN a choice is made THE system SHALL change the page at once with no reload and announce the choice through the live region.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-DM-02: Choice kept in localStorage and applied before first paint   (Part 1)

- R1. WHEN the choice is made THE system SHALL keep it in localStorage under kc.theme.
- R2. WHEN a page loads THE system SHALL apply the saved choice before the first paint through the external synchronous script theme-init.js in the head, with no inline script.
- R3. IF the stored value is not system, light or dark THEN THE system SHALL ignore it and use System.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-DM-03: Tokens only, no hardcoded colour, color-scheme set   (Part 1)

- R1. WHEN a component is styled THE system SHALL take every colour from the CSS custom properties of UIUX.md tokens, and a lint check SHALL fail on a hex, rgb or named colour outside tokens.css.
- R2. WHEN a theme is active THE system SHALL set the CSS color-scheme property so native controls follow.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-DM-04: Contrast script on all token pairs in both themes   (Part 1)

- R1. WHEN the contrast script runs THE system SHALL compute the contrast of every text token on every surface token, on-accent on accent, and every interface-part token on every surface token, in both themes, against WCAG 2.2 (4.5 to 1 for text, 3 to 1 for large text and interface parts).
- R2. IF a pair is below its threshold THEN THE system SHALL fail CI and print the pair, the theme and the ratio.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-DM-05: Focus ring visible in both themes   (Part 1)

- R1. WHEN an element has keyboard focus THE system SHALL show the focus ring in both themes with at least 3 to 1 contrast against the surface.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-DM-06: Status never by colour alone in either theme   (Part 1)

- R1. WHEN a status is shown (sold out, error, success, warning) THE system SHALL show it with text and an icon shape as well as colour, in both themes.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-DM-09: Forced colours support in the stylesheet   (Part 1)

- R1. WHILE forced-colors is active THE system SHALL keep text, borders and focus visible with system colours, drop shadows and keep borders.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-FE-01: Global ErrorHandler   (Part 1)

- R1. WHEN an unhandled error occurs THE system SHALL pass it to one global ErrorHandler that logs a safe message (no personal data, no newline from user text) and shows the friendly error page.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-FE-08: browserslist from Angular's supported browsers   (Part 1)

- R1. WHEN the app is built THE system SHALL use the browserslist of the browsers Angular 22 supports, recorded in DECISIONS.md.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.

### NF-PERF-03: No web font and no third-party font request   (Part 1)

- R1. WHEN any page loads THE system SHALL request no web font file and no font from another origin, using the system stack of UIUX.md.

Out of scope: anything not listed in the lines above; related behaviour has its own requirement in the index of SPEC.md section 11.
