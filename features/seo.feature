@area-seo
Feature: SEO and privacy

  # NF-SEO-01: Unique title, description, canonical, one h1, lang per public page (Part 2, batch 2.4)

  @NF-SEO-01 @part2
  Scenario: Public pages have the metadata
    Given the built public pages
    When each page head is read
    Then each has a unique title, a description, a canonical URL, one h1 and lang "en"

  @NF-SEO-01 @part2
  Scenario: Titles are unique
    Given the built public pages
    When all titles are collected
    Then no two are equal

  # NF-SEO-02: Open Graph and Twitter tags with an original image (Part 2, batch 2.4)

  @NF-SEO-02 @part2
  Scenario: Social tags exist
    Given a built public page
    When its head is read
    Then it has og:title, og:description, og:image and twitter:card

  @NF-SEO-02 @part2
  Scenario: The image is original and local
    Given the og:image URL
    When it is requested
    Then it is on the same site and the file exists

  # NF-SEO-03: sitemap.xml from public routes and robots.txt with Sitemap line (Part 2, batch 2.4)

  @NF-SEO-03 @part2
  Scenario: The sitemap lists public pages only
    Given the built sitemap.xml
    When its URLs are read
    Then they are the public routes and no private route

  @NF-SEO-03 @part2
  Scenario: robots.txt has a Sitemap line
    Given the built robots.txt
    When it is read
    Then it has a Sitemap line and no Disallow for the private routes

  # NF-SEO-04: Private pages carry noindex and are not disallowed (Part 2, batch 2.4)

  @NF-SEO-04 @part2
  Scenario: Private pages are noindex
    Given the private routes
    When each head is read
    Then each has robots "noindex"

  # NF-SEO-05: Prerendered public routes and Pages 404 fallback (Part 2, batch 2.4)

  @NF-SEO-05 @part2
  Scenario: Public routes exist as files
    Given the demo build
    When the output folder is listed
    Then each public route has an HTML file with its own content

  @NF-SEO-05 @part2
  Scenario: A known private path is restored
    Given the 404.html script
    When it gets "/studio-booking/manage"
    Then it redirects to the app root with the validated path

  @NF-SEO-05 @part2
  Scenario: An open redirect is refused
    Given the 404.html script
    When it gets a path "//evil.example"
    Then it goes to Home

  # NF-SEO-06: check-seo script in CI (Part 2, batch 2.4)

  @NF-SEO-06 @part2
  Scenario: A duplicate title fails
    Given two built pages with the same title
    When check-seo runs
    Then it exits with a non-zero code and names both pages

  @NF-SEO-06 @part2
  Scenario: A private page without noindex fails
    Given a built "/manage" page without noindex
    When check-seo runs
    Then it exits with a non-zero code

  @NF-SEO-06 @part2
  Scenario: A good build passes
    Given a built folder that follows every rule
    When check-seo runs
    Then it exits with code 0

  @NF-SEO-06 @part2
  Scenario: A sitemap entry for a missing file fails
    Given a sitemap URL with no file in the build
    When check-seo runs
    Then it exits with a non-zero code

  # NF-SEO-07: Lighthouse numbers recorded only if it runs free in Actions (Part 8, batch 8.2)

  @NF-SEO-07 @part8
  Scenario: A score needs a run
    Given the proof report with a Lighthouse entry that has no run id
    When the report is validated
    Then it fails

  @NF-SEO-07 @part8
  Scenario: Not run is allowed
    Given a Lighthouse entry "not run" with a reason
    When the report is validated
    Then it passes

  # NF-PRIV-01: No cookies of its own, localStorage listed, only name and e-mail kept (Part 2, batch 2.4)

  @NF-PRIV-01 @part2
  Scenario: No cookie from the app
    Given the built app
    When a page is loaded and the cookies are read
    Then the app set none

  @NF-PRIV-01 @part2
  Scenario: Only listed keys are written
    Given a full booking flow in the demo build
    When localStorage is read
    Then every key is on the Privacy list
