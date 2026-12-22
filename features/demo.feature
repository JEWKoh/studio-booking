@area-demo
Feature: Demo build and local run

  # F-DEMO-01: Demo build on GitHub Pages with the demo banner (Part 2, batch 2.5)

  @F-DEMO-01 @part2
  Scenario: The workflow uses the right pieces
    Given .github/workflows/pages.yml
    When it is parsed
    Then it uses the three recorded Pages Actions by SHA and sets pages write and id-token write on the deploy job only

  @F-DEMO-01 @part2
  Scenario: The demo banner is shown
    Given the demo build
    When a page is opened
    Then the banner "Demo mode: your booking is kept in this browser only; the real version stores it in a Django database" is shown

  @F-DEMO-01 @part2
  Scenario: The demo build uses the base href
    Given the demo build
    When index.html is read
    Then the base href is "/studio-booking/"

  # F-DEMO-02: run-local.sh with run, down and reset (Part 2, batch 2.5)

  @F-DEMO-02 @part2
  Scenario: Subcommands exist
    Given scripts/run-local.sh
    When it is read
    Then it handles run, down and reset

  @F-DEMO-02 @part2
  Scenario: Secrets stay local
    Given scripts/run-local.sh
    When it is read
    Then it writes secrets only below .local/ and never prints the secret key

  @F-DEMO-02 @part2
  Scenario: The server answers after a run
    Given a clean checkout
    When run-local.sh runs
    Then "/api/v1/health/" answers 200 on the printed address
