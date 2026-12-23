@area-security
Feature: Security and input handling

  # NF-SEC-01: Server validation rules of 5.5 on every boundary (Part 2, batch 2.2)

  @NF-SEC-01 @part2
  Scenario: Control characters are refused
    Given a text field with a NUL character
    When it is validated
    Then the result is E_VALIDATION naming the field

  @NF-SEC-01 @part2
  Scenario: Unknown fields are refused
    Given the classes list with a query parameter "admin=1" and a body with a field "admin": true
    When the list is requested and the body is checked by the shared body validator (D-42)
    Then both fail with the code "E_VALIDATION" naming "admin"

  @NF-SEC-01 @part2
  Scenario: Participants must be an integer
    Given participants "2" as a string
    When it is checked by the shared participants validator (D-42)
    Then the result is E_VALIDATION naming "participants"

  @NF-SEC-01 @part2
  Scenario: Text is normalised and trimmed
    Given the name "  Ame\u0301lie  "
    When it is validated
    Then the stored value is "Amélie" in NFC without the spaces

  @NF-SEC-01 @part2
  Scenario: The reference format is exact
    Given the reference "kc-abc"
    When it is checked by the shared reference validator (D-42)
    Then it is refused with a rule code and the value is never echoed; the lookup answer E_NOT_FOUND arrives in Part 6

  # NF-SEC-02: Store text as typed, escape on output, no stripping (Part 2, batch 2.2)

  @NF-SEC-02 @part2
  Scenario: Text with markup is stored as typed
    Given the name "<b>Sam</b>"
    When it is saved and read back
    Then the stored value is "<b>Sam</b>"

  @NF-SEC-02 @part2
  Scenario: JSON output is JSON
    Given a stored name with a script tag
    When the API returns it
    Then the content type is application/json and the value is a JSON string

  @NF-SEC-02 @part2
  Scenario: Components render text
    Given a component that shows a name with a script tag
    When it renders
    Then the page shows the characters and creates no script element

  # NF-SEC-03: check-no-unsafe-html for frontend and Django (Part 1, batch 1.1)

  @NF-SEC-03 @part1
  Scenario: innerHTML binding is refused
    Given a template containing "[innerHTML]"
    When check-no-unsafe-html runs
    Then it exits with a non-zero code and prints the file and line

  @NF-SEC-03 @part1
  Scenario: bypassSecurityTrust is refused
    Given a TypeScript file calling "bypassSecurityTrustHtml"
    When check-no-unsafe-html runs
    Then it exits with a non-zero code

  @NF-SEC-03 @part1
  Scenario: mark_safe is refused in Django code
    Given a Python file calling "mark_safe"
    When check-no-unsafe-html runs
    Then it exits with a non-zero code

  @NF-SEC-03 @part1
  Scenario: A clean tree passes with an empty allowlist
    Given a tree with none of the patterns and an empty allowlist
    When check-no-unsafe-html runs
    Then it exits with code 0

  # NF-SEC-04: Client validators for API responses and storage (Part 2, batch 2.2)

  @NF-SEC-04 @part2
  Scenario: A wrong API shape gives an error state
    Given a classes response where "price_per_person" is a number
    When the client validates it
    Then the result is E_BAD_RESPONSE and the page shows the error state

  @NF-SEC-04 @part2
  Scenario: A corrupt storage value is discarded
    Given kc.currency holds "BTC"
    When it is read
    Then it is ignored and the default is used

  @NF-SEC-04 @part2
  Scenario: A valid shape passes
    Given every example response in contracts/
    When each is validated
    Then all pass

  # NF-SEC-05: Secrets from environment, refuse to start without them, ALLOWED_HOSTS (Part 1, batch 1.2)

  @NF-SEC-05 @part1
  Scenario: A missing secret stops the start
    Given DEBUG is off and DJANGO_SECRET_KEY is not set
    When the settings are loaded
    Then start-up fails with a message that names DJANGO_SECRET_KEY

  @NF-SEC-05 @part1
  Scenario: No secret is printed
    Given DEBUG is off and DJANGO_SECRET_KEY is not set
    When start-up fails
    Then the message and the logs contain no secret value

  @NF-SEC-05 @part1
  Scenario: A host not in ALLOWED_HOSTS is refused
    Given ALLOWED_HOSTS is "127.0.0.1"
    When a request has the Host header "evil.example"
    Then the response status is 400

  # NF-SEC-06: Security headers and settings test with DEBUG off, no stack traces (Part 1, batch 1.2)

  @NF-SEC-06 @part1
  Scenario: Security headers are present
    Given DEBUG is off
    When any page is requested
    Then the headers X-Content-Type-Options, Referrer-Policy and Cross-Origin-Opener-Policy are present

  @NF-SEC-06 @part1
  Scenario: Clickjacking is blocked
    Given DEBUG is off
    When any page is requested
    Then the page cannot be framed (X-Frame-Options or frame-ancestors as recorded)

  @NF-SEC-06 @part1
  Scenario: HSTS follows the scheme
    Given the settings for a local HTTP run
    When the HSTS settings are read
    Then HSTS is off

  @NF-SEC-06 @part1
  Scenario: No stack trace in a 500
    Given a view that raises an error and DEBUG is off
    When it is requested
    Then the body contains no "Traceback", no setting name and no SQL

  # NF-SEC-07: Django CSP in report-only mode (Part 1, batch 1.2)

  @NF-SEC-07 @part1
  Scenario: Report-only header on a response
    Given DEBUG is off
    When the health endpoint is requested
    Then the response has a Content-Security-Policy-Report-Only header

  @NF-SEC-07 @part1
  Scenario: The header has no inline allowance
    Given the report-only header
    When its script-src is read
    Then it has no "unsafe-inline" and no "unsafe-eval"

  @NF-SEC-07 @part1
  Scenario: The admin has its own policy
    Given the admin login page
    When it is requested
    Then its policy header is the admin policy of docs/SECURITY.md

  # NF-SEC-08: CSP switched to enforced, Trusted Types (Part 7, batch 7.4)

  @NF-SEC-08 @part7
  Scenario: The header is enforced
    Given the real build
    When "/" is requested
    Then the response has Content-Security-Policy and no Content-Security-Policy-Report-Only

  @NF-SEC-08 @part7
  Scenario: Trusted Types are required
    Given the enforced policy
    When it is read
    Then it holds "require-trusted-types-for 'script'" and the Angular policy names

  @NF-SEC-08 @part7
  Scenario: The app runs under the policy
    Given the enforced policy
    When a page is loaded in a browser
    Then no securitypolicyviolation event is seen

  # NF-SEC-09: Django serves the Angular build with the strict policy and nonce (Part 2, batch 2.5)

  @NF-SEC-09 @part2
  Scenario: index.html carries the nonce
    Given the server runs
    When "/" is requested twice
    Then the nonce in the header and in the root element is the same within one response and differs between responses

  @NF-SEC-09 @part2
  Scenario: The policy has no unsafe allowances
    Given the response for "/"
    When its Content-Security-Policy header is read
    Then script-src has no "unsafe-inline" and no "unsafe-eval"

  @NF-SEC-09 @part2
  Scenario: Hashed files are served
    Given the built app
    When a hashed script is requested
    Then the response is 200 from the same origin

  # NF-SEC-10: Pages build meta CSP with supported directives only (Part 2, batch 2.5)

  @NF-SEC-10 @part2
  Scenario: The meta policy is valid for meta
    Given the demo index.html
    When the meta policy is read
    Then it has no frame-ancestors, report-uri or sandbox directive

  @NF-SEC-10 @part2
  Scenario: The README states the limit
    Given README.md
    When it is read
    Then it says the Pages site is less protected than the real build

  # NF-SEC-11: .ics output rules (escaping, folding, file name) (Part 5, batch 5.4)

  @NF-SEC-11 @part5
  Scenario: Special characters are escaped
    Given a name with a newline, a comma, a semicolon and a backslash
    When the .ics is made
    Then each is escaped and the text has no raw newline inside a value

  @NF-SEC-11 @part5
  Scenario: A fake property line stays text
    Given the name "x\nATTENDEE:mailto:evil@example.com"
    When the .ics is parsed
    Then the property list has no ATTENDEE from the name

  @NF-SEC-11 @part5
  Scenario: Lines are folded
    Given a long summary
    When the .ics is made
    Then no line is longer than 75 octets

  @NF-SEC-11 @part5
  Scenario: The file name is the reference
    Given the reference "KC-7QX4M2PD"
    When the download is made
    Then the file name is "KC-7QX4M2PD.ics"

  @NF-SEC-11 @part5
  Scenario: The file parses with the expected properties
    Given a booking
    When the .ics is parsed
    Then it holds exactly the expected properties for one event

  # NF-SEC-12: URL output rules (route parameters validated, no user text in href, src, style) (Part 2, batch 2.4)

  @NF-SEC-12 @part2
  Scenario: A bad slug is not used
    Given the route "/classes/javascript:alert(1)"
    When it is opened
    Then the 404 page is shown and nothing is requested

  @NF-SEC-12 @part2
  Scenario: Visitor text never reaches href
    Given a name that looks like a URL
    When it is shown in any page
    Then it is text and no anchor has it as href

  # NF-SEC-13: Log and mail output rules (no newlines, no personal data) (Part 5, batch 5.2)

  @NF-SEC-13 @part5
  Scenario: Logs hold no personal data
    Given a created booking with a name and an e-mail
    When the log output is read
    Then it holds neither

  @NF-SEC-13 @part5
  Scenario: A newline is not logged
    Given a request with a CRLF in a field
    When the request is refused
    Then the log has no line break from the input

  # NF-SEC-14: Django admin escapes user text (Part 1, batch 1.2)

  @NF-SEC-14 @part1
  Scenario: Hostile names are escaped in the admin list
    Given a booking whose name is a script tag from contracts/hostile-inputs.json
    When the staff user opens the booking list
    Then the page source holds the escaped text and no script element from the name

  # NF-SEC-15: Hostile corpus file and search API tests (Part 2, batch 2.2)

  @NF-SEC-15 @part2
  Scenario: Corpus values on search
    Given every entry of contracts/hostile-inputs.json
    When each is sent as q
    Then the status is 200 and no response is a 500

  @NF-SEC-15 @part2
  Scenario: Corpus file is valid
    Given contracts/hostile-inputs.json
    When it is parsed
    Then it has all required categories and each entry has an id, a category and an expectation

  # NF-SEC-16: Hostile corpus on the booking API (Part 5, batch 5.2)

  @NF-SEC-16 @part5
  Scenario: Corpus on the booking API
    Given every entry of contracts/hostile-inputs.json
    When each is used as name and as e-mail in a booking
    Then forbidden values give 400 "E_VALIDATION" and allowed values are returned unchanged as JSON strings

  @NF-SEC-16 @part5
  Scenario: No 500 from the corpus
    Given the corpus
    When all entries are sent
    Then no response is 500

  # NF-SEC-17: Hostile corpus in Angular component tests (Part 5, batch 5.4)

  @NF-SEC-17 @part5
  Scenario: Corpus in the details form and review
    Given every entry of the corpus
    When it is shown in the review and confirmation components
    Then each is text and no script flag is set

  @NF-SEC-17 @part5
  Scenario: Corpus in the .ics builder
    Given every entry
    When the .ics is made
    Then the file holds only the expected properties

  # NF-SEC-18: Hostile corpus wired into the Playwright helpers and a registry of text sinks (Part 7, batch 7.4)

  @NF-SEC-18 @part7
  Scenario: The registry is complete
    Given the registry and the pages
    When every text sink is listed from the templates
    Then each is in the registry

  @NF-SEC-18 @part7
  Scenario: The corpus runs through every sink
    Given the registry
    When the Playwright helper runs
    Then each corpus entry is entered or shown in each sink

  # NF-SEC-19: No third-party scripts, fonts, analytics or CDN (Part 1, batch 1.3)

  @NF-SEC-19 @part1
  Scenario: No third-party host in the build
    Given the built app
    When all URLs in the built files are listed
    Then none points to another host except links in text that are not loaded

  # NF-SEC-20: No CORS headers and no cookies from the API (Part 1, batch 1.2)

  @NF-SEC-20 @part1
  Scenario: No CORS headers
    Given a request with the header "Origin: https://evil.example"
    When the classes endpoint is requested
    Then no response header starts with "Access-Control-"

  @NF-SEC-20 @part1
  Scenario: No cookie from the API
    Given a fresh client
    When the classes endpoint is requested
    Then the response has no Set-Cookie header

  # NF-SEC-21: Cache-Control no-store on booking responses (Part 5, batch 5.2)

  @NF-SEC-21 @part5
  Scenario: No-store on booking responses
    Given the create, read and change responses
    When the headers are read
    Then Cache-Control is "no-store"
