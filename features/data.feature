@area-data
Feature: Data model, seed and admin

  # F-DATA-01: Data model with constraints (ClassType, Session, Booking) (Part 1, batch 1.2)

  @F-DATA-01 @part1
  Scenario: A negative price is refused by the database
    Given a ClassType with price_per_person -1.00
    When it is saved
    Then the database raises an integrity error

  @F-DATA-01 @part1
  Scenario: Participants outside 1 to 4 are refused by the database
    Given a Booking with participants 5
    When it is saved
    Then the database raises an integrity error

  @F-DATA-01 @part1
  Scenario: A duplicate slug is refused
    Given a ClassType with the slug "wheel-throwing-basics" exists
    When another ClassType with that slug is saved
    Then the database raises an integrity error

  @F-DATA-01 @part1
  Scenario: A class with sessions cannot be deleted
    Given a session of the class "wheel-throwing-basics" has a booking
    When the class is deleted
    Then a protected error is raised and the booking still exists

  @F-DATA-01 @part1
  Scenario: Timestamps are stored in UTC
    Given a session starting at 10:00 in Asia/Singapore
    When it is read from the database
    Then its starts_at is 02:00 UTC

  # F-DATA-02: Migrations apply from empty and reverse (Part 1, batch 1.2)

  @F-DATA-02 @part1
  Scenario: Migrations apply to an empty database
    Given an empty SQLite database
    When migrate runs
    Then it exits without error and the table "booking_booking" exists

  @F-DATA-02 @part1
  Scenario: Migrations reverse
    Given a fully migrated database
    When the booking app is migrated back to zero
    Then it exits without error

  @F-DATA-02 @part1
  Scenario: Model and migration drift is caught
    Given a model change without a migration
    When makemigrations --check runs
    Then it exits with a non-zero code

  # F-DATA-03: Seed command (6 classes, 14 days, fixed anchor, fake data) (Part 1, batch 1.2)

  @F-DATA-03 @part1
  Scenario: The seed creates six classes and 14 days
    Given an empty migrated database
    When "seed --anchor 2027-01-04" runs
    Then there are 6 classes and sessions on every day from 2027-01-05 to 2027-01-17 except Mondays

  @F-DATA-03 @part1
  Scenario: The seed is repeatable
    Given the seed has run once
    When it runs again with the same anchor
    Then the row counts are unchanged

  @F-DATA-03 @part1
  Scenario: The seed has a sold-out and a nearly full session
    Given the seed has run
    When the seats left are computed
    Then one session has 0 seats left and one session has 1 seat left

  @F-DATA-03 @part1
  Scenario: All seeded personal data is fake
    Given the seed has run
    When all booking e-mails are read
    Then each one ends with "@example.com"

  @F-DATA-03 @part1
  Scenario: The staff user needs a generated password
    Given DJANGO_ADMIN_PASSWORD is not set and DEBUG is off
    When the seed command runs
    Then it exits non-zero and creates no staff user

  # F-DATA-04: Django admin for staff (Part 1, batch 1.2)

  @F-DATA-04 @part1
  Scenario: Staff can manage classes
    Given a logged in staff user
    When the staff user opens the class list in the admin
    Then the six seeded classes are listed

  @F-DATA-04 @part1
  Scenario: A visitor cannot read the admin
    Given no login
    When the admin class list is requested
    Then the response is a redirect to the login page

  @F-DATA-04 @part1
  Scenario: Booking identity fields are read-only
    Given a logged in staff user and a booking
    When the booking change page is opened
    Then the reference and version fields are not editable
