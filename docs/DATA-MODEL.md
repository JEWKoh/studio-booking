# Data model

Status: Parts 1 to 10b are built; the end-to-end proof ran green on main ([run 51606230117](https://github.com/JEWKoh/studio-booking/actions/runs/51606230117), 23 tests passed). Field limits come from the rules of [SPEC.md](../SPEC.md) section 5.5; money rules are SPEC.md 5.6; the decision for SQLite and for overbooking protection is D-08 and D-09 in [DECISIONS.md](../DECISIONS.md). Every rule below has a test (requirement IDs in brackets).

## 1. Diagram

```
 ClassType (1) ---------< Session (1) ---------< Booking >--------- DiscountCode (0..1)
     |  slug*                 class_id  PROTECT      session_id PROTECT     code*
     |  price_per_person      starts_at (UTC)        reference*              type, value
     |                        capacity               idempotency_key*        used_count <= max_total_uses
     +-----< PriceHistory                            version, status
             class_id PROTECT                        price snapshot (write-once)

 ExchangeRate   currency + as_of  (unique together), stands alone
 * = UNIQUE
```

## 2. Tables

Types: `Decimal(8,2)` is Django `DecimalField(max_digits=8, decimal_places=2)`. All instants are `DateTimeField` with `USE_TZ = True`, stored in UTC (F-DATA-01, NF-API-03).

### 2.1 ClassType (F-DATA-01)

| Field | Type | Rule |
|---|---|---|
| slug | text, max 60 | UNIQUE, pattern of SPEC.md 5.5 |
| title | text, max 80 | required |
| summary | text, max 200 | required |
| description | text | required |
| level | text | CHECK in beginner, intermediate, advanced |
| duration_minutes | integer | CHECK from 1 to 1440 |
| price_per_person | Decimal(8,2) | CHECK at least 0 |
| currency | text, 3 | ISO code, default SGD |
| min_age | integer | CHECK at least 0 |
| max_group_size | integer | CHECK from 1 to 4 |
| included, what_to_bring, accessibility_notes, cancellation_policy | text | required, original text |
| tags | text | space-separated lowercase words, at most 5 (see 4) |
| picture | text | CHECK in wheel, bowl, glaze, kids, mug, vase (the fixed set of SPEC.md 5.7) |

### 2.2 Session (F-DATA-01)

| Field | Type | Rule |
|---|---|---|
| class_type | FK to ClassType | on_delete PROTECT |
| starts_at | datetime (UTC) | indexed |
| capacity | integer | CHECK at least 0 |
| | | UNIQUE (class_type, starts_at) |

Seats left is computed, never stored: capacity minus the sum of `participants` of the session's confirmed bookings (SPEC.md 5.7). A stored counter would be a derived value that can drift and would break third normal form.

### 2.3 Booking (F-DATA-01, F-BOOK-03, NF-PRICE-03)

| Field | Type | Rule |
|---|---|---|
| reference | text, 11 | UNIQUE, format of SPEC.md 5.5 |
| name | text, max 80 | stored as typed after trim and NFC |
| email | text, max 254 | stored as typed after trim and NFC |
| participants | integer | CHECK from 1 to 4 |
| status | text | CHECK in confirmed, cancelled |
| session | FK to Session | on_delete PROTECT |
| version | integer | CHECK at least 1, starts at 1, raised on every change (optimistic concurrency) |
| idempotency_key | UUID | UNIQUE |
| request_fingerprint | text, 64 | SHA-256 of the canonical create body; the same key with another body is E_IDEMPOTENCY_CONFLICT (empty for seeded rows) |
| created_at, updated_at | datetime (UTC) | |
| discount | FK to DiscountCode, null | on_delete SET_NULL (the snapshot below keeps the code text) |
| class_title, unit_price, currency, subtotal, discount_code, discount_amount, total | snapshot | write-once, see 3 |
| display_currency, rate, rate_as_of, converted_total, rate_is_sample | snapshot, null | filled only when a display currency was shown |

Table CHECK constraints: `subtotal >= 0`, `discount_amount >= 0`, `discount_amount <= subtotal`, `total = subtotal - discount_amount`. No column can hold a float.

### 2.4 DiscountCode (Part 4, F-PRICE-04)

| Field | Type | Rule |
|---|---|---|
| code | text, max 32 | UNIQUE, stored upper case, pattern of SPEC.md 5.5 |
| kind | text | CHECK in percentage, fixed |
| value | Decimal(8,2) | CHECK above 0; percentage also at most 100 |
| valid_from, valid_until | datetime (UTC) | CHECK valid_until after valid_from |
| max_total_uses | integer | CHECK at least 1 |
| used_count | integer | CHECK at least 0 and at most max_total_uses |
| class_type | FK, null | optional restriction, on_delete PROTECT |
| min_participants | integer, null | CHECK from 1 to 4 |
| active | boolean | |
| is_sample | boolean | true for the three seeded codes |

### 2.5 ExchangeRate (Part 4, F-PRICE-06)

| Field | Type | Rule |
|---|---|---|
| currency | text, 3 | CHECK in SGD, USD, EUR, GBP, JPY |
| rate | Decimal(12,4) | CHECK above 0; units of the currency for 1 SGD |
| as_of | date | |
| is_sample | boolean | seed rates are labelled SAMPLE RATES in the API; the UI shows its own wording (rates are set by the studio, for guidance only, the studio charges SGD) |
| | | UNIQUE (currency, as_of) |

### 2.6 PriceHistory (Part 4, F-PRICE-01)

Written by the admin save when the class price changes: `class_type` (FK, PROTECT), `changed_by` (FK to the staff user, SET_NULL) and `changed_by_name` (text, so the name survives), `changed_at`, `old_price`, `new_price` (Decimal(8,2)). Shown read-only in the admin. Never edited or deleted through the API.

## 3. The write-once snapshot

Fields: `class_title`, `unit_price`, `currency`, `participants`, `subtotal`, `discount_code`, `discount_amount`, `total`, `display_currency`, `rate`, `rate_as_of`, `converted_total` (SPEC.md 5.6). They are copied from the server's calculation inside the booking transaction. The API has no way to send them, the admin shows them read-only, and a model-level guard refuses an update that changes one. A test changes the class price and deletes the code afterwards and shows the booking is unchanged (NF-PRICE-03). Changing the session to another time of the same class keeps the snapshot; another class is refused (F-MAN-04).

## 4. Normal form and one deliberate exception

The model is in third normal form: each fact is stored once (class facts on ClassType, time and capacity on Session, the person and the agreed price on Booking), with foreign keys. Two recorded exceptions:

- `Booking.discount_code`, `class_title` and `unit_price` repeat values that live elsewhere. This is on purpose: they are a snapshot of what the visitor agreed to, and they must not change when the source changes.
- `ClassType.tags` is one text field, not a Tag table with a many-to-many link. The tags are at most five lowercase words per class, they are only searched, and staff edit them as one line in the admin. A Tag table would add two tables and a join to every search for no feature that needs it (D-35). The search treats the tag text like any other text field.

## 5. on_delete choices

| Relation | on_delete | Why |
|---|---|---|
| Session.class_type | PROTECT | a class with sessions must not disappear |
| Booking.session | PROTECT | a session with bookings must not disappear (audit) |
| Booking.discount | SET_NULL | deleting a code must not change or delete a booking; the snapshot keeps the code text |
| DiscountCode.class_type | PROTECT | a restriction must not silently widen |
| PriceHistory.class_type | PROTECT | history stays with its class |

A test proves that deleting a class or session with bookings raises a protected error and keeps every row (F-DATA-01).

## 6. Indexes (NF-DB-01)

Planned from the filters the API offers. UNIQUE constraints create their own indexes.

| Index | Serves |
|---|---|
| ClassType.slug (unique) | class by slug |
| Session (class_type, starts_at) (unique) | sessions of a class in time order, upcoming sessions |
| Session.starts_at | sessions by date and day |
| Booking (session, status) | seats taken: sum of participants of confirmed bookings of a session |
| Booking.reference (unique) | lookup |
| Booking.idempotency_key (unique) | replay |
| DiscountCode.code (unique) | code lookup |
| ExchangeRate (currency, as_of) (unique) | latest rate per currency |

Indexes added in batch 2.2 for the class list filters: `classtype_title_idx`, `classtype_level_idx`, `classtype_price_idx`, `classtype_duration_idx` (migration 0002). The day filter reads the sessions index `Session.starts_at` and the class sessions index (class, starts_at); the weekday itself is computed from the stored UTC instant plus the studio offset (+8 hours, SPEC.md 5.7).

### Query plans (NF-DB-01)

Run in the sandbox with SQLite 3.40.0 on the seeded database (anchor 2027-01-04) by `EXPLAIN QUERY PLAN` through the ORM's `QuerySet.explain()`. T-DB-001 asserts that each plan names an index and does not scan a whole table without one; T-DB-002 asserts that this table holds a row for each plan and names the index the plan uses. The text is pasted as it was printed; another SQLite version may word it differently.

| Plan | Query | Plan text |
|---|---|---|
| class by slug | `ClassType` where `slug = ?` | `SEARCH booking_classtype USING INDEX sqlite_autoindex_booking_classtype_1 (slug=?)` |
| sessions by start date | `Session` where `starts_at` is after the first instant and before the last | `SEARCH booking_session USING INDEX booking_session_starts_at_5cfc0685 (starts_at>? AND starts_at<?)`, then `USE TEMP B-TREE FOR RIGHT PART OF ORDER BY` |
| sessions of a class in time order | `Session` where `class_type_id = ?` and `starts_at > ?`, ordered by `starts_at` | `SEARCH booking_session USING INDEX sqlite_autoindex_booking_session_1 (class_type_id=? AND starts_at>?)` |
| seats taken of a session | `Booking` where `session_id = ?` and `status = 'confirmed'` | `SEARCH booking_booking USING INDEX booking_session_status_idx (session_id=? AND status=?)`, then `USE TEMP B-TREE FOR ORDER BY` |
| classes by level | `ClassType` where `level = ?` | `SEARCH booking_classtype USING INDEX classtype_level_idx (level=?)` |
| classes by price | `ClassType` where `price_per_person <= ?` | `SEARCH booking_classtype USING INDEX classtype_price_idx (price_per_person<?)` |
| classes by duration | `ClassType` where `duration_minutes` between two values | `SEARCH booking_classtype USING INDEX classtype_duration_idx (duration_minutes>? AND duration_minutes<?)` |
| classes ordered by title | `ClassType` ordered by `title` | `SCAN booking_classtype USING INDEX classtype_title_idx` |
| classes ordered by price | `ClassType` ordered by `price_per_person` | `SCAN booking_classtype USING INDEX classtype_price_idx` |

The classes table has six rows, so the planner would be right to scan it; the indexes are there because the requirement asks for one per filter and ordering, and the plans show them used. A filter that is combined with an ordering may use the ordering index and apply the filter to each row; that case is not recorded as a separate plan. The ordering `next_session` is computed from a subquery on the sessions index and has no index of its own.

## 7. Migrations (F-DATA-02)

Migrations are committed. A test applies all of them to an empty SQLite database and reverses them to zero; an irreversible migration is listed with its reason. `makemigrations --check` fails CI when models and migrations differ. No `RunSQL` is used without a recorded exception (NF-DB-02). All queries go through the ORM or parameterised queries; no SQL is built from strings.

## 8. Transactions and capacity (D-09)

`DATABASES["default"]["OPTIONS"] = {"transaction_mode": "IMMEDIATE", "timeout": 20}`. Create, change and restore run in `transaction.atomic()`, take the write lock at `BEGIN`, read the confirmed seat total of the session, compare with capacity and then write. `select_for_update` has no effect on SQLite and is not relied on. A lock timeout answers 503 `E_BUSY` and never creates a booking. The proof is the parallel-request test against the real server (F-CONC-01, F-CONC-02) in batch 7.3, not a mock. The discount use is taken with `UPDATE ... WHERE used_count < max_total_uses` in the same transaction.

## 9. Seed (F-DATA-03)

`manage.py seed --anchor YYYY-MM-DD` creates the six classes of SPEC.md 5.7 and 14 days of sessions from the anchor (closed Mondays; 10:00, 14:00 or 18:30 studio time), at least one sold-out and one nearly full session with fake bookings on `example.com`, and after Part 4 the three sample discount codes and the sample rates. Running it twice creates no duplicate. With DEBUG off the staff user is created only when `DJANGO_ADMIN_PASSWORD` is set.
