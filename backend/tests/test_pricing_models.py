"""F-PRICE-01, F-PRICE-04, F-PRICE-06 and NF-PRICE-02 on the data side (features/pricing.feature, T-PRICE-001..004, 014..019, 026, 027, 047)."""
from datetime import date, datetime, timezone
from decimal import Decimal

import pytest
from django.db import IntegrityError, transaction

from conftest import https_client

OPEN = {"valid_from": datetime(2026, 1, 1, tzinfo=timezone.utc), "valid_until": datetime(2099, 12, 31, tzinfo=timezone.utc)}


@pytest.fixture
def staff_client(db, django_user_model):
    user = django_user_model.objects.create_superuser("tester", "tester@example.com", "throwaway-test-password-2")
    client = https_client()
    client.force_login(user)
    return client


def save_class_in_admin(client, class_type, price):
    """Open the change page, then post it back with a new price, as staff do."""
    url = f"/admin/booking/classtype/{class_type.pk}/change/"
    page = client.get(url)
    assert page.status_code == 200
    data = {name: ("" if value is None else value) for name, value in page.context["adminform"].form.initial.items()}
    data["price_per_person"] = price
    for inline in page.context["inline_admin_formsets"]:
        for key, value in inline.formset.management_form.initial.items():
            data[f"{inline.formset.prefix}-{key}"] = value
    return client.post(url, data)


def test_T_PRICE_001_a_price_change_is_recorded(staff_client, make_class, django_user_model):
    from booking.models import PriceHistory

    wheel = make_class()
    response = save_class_in_admin(staff_client, wheel, "90.00")
    assert response.status_code == 302
    rows = list(PriceHistory.objects.all())
    assert len(rows) == 1
    row = rows[0]
    assert (row.class_type, row.old_price, row.new_price) == (wheel, Decimal("85.00"), Decimal("90.00"))
    assert row.changed_by == django_user_model.objects.get(username="tester")
    assert row.changed_by_name == "tester"
    assert row.changed_at is not None
    wheel.refresh_from_db()
    assert wheel.price_per_person == Decimal("90.00")


def test_T_PRICE_002_no_history_when_the_price_is_unchanged(staff_client, make_class):
    from booking.models import PriceHistory

    wheel = make_class()
    assert save_class_in_admin(staff_client, wheel, "85.00").status_code == 302
    assert PriceHistory.objects.count() == 0


def test_T_PRICE_003_history_is_read_only(staff_client, make_class):
    from booking.models import PriceHistory

    wheel = make_class()
    save_class_in_admin(staff_client, wheel, "90.00")
    page = staff_client.get(f"/admin/booking/classtype/{wheel.pk}/change/")
    assert page.status_code == 200
    html = page.content.decode()
    assert "85.00" in html and "90.00" in html
    assert "pricehistory_set-0-old_price" not in html
    for inline in page.context["inline_admin_formsets"]:
        assert not inline.has_add_permission and not inline.has_change_permission and not inline.has_delete_permission
    row = PriceHistory.objects.get()
    assert staff_client.post(f"/admin/booking/pricehistory/{row.pk}/delete/", {"post": "yes"}).status_code in (302, 403, 404)
    assert PriceHistory.objects.count() == 1


def test_T_PRICE_004_existing_bookings_keep_their_price(staff_client, make_class, make_session, make_booking):
    wheel = make_class()
    booking = make_booking(session=make_session(wheel), participants=2)
    assert booking.total == Decimal("170.00")
    save_class_in_admin(staff_client, wheel, "90.00")
    booking.refresh_from_db()
    assert (booking.unit_price, booking.subtotal, booking.total) == (Decimal("85.00"), Decimal("170.00"), Decimal("170.00"))


def code(**overrides):
    from booking.models import DiscountCode

    values = {"code": "TESTCODE", "kind": "percentage", "value": Decimal("10.00"), "max_total_uses": 10, **OPEN}
    values.update(overrides)
    return DiscountCode.objects.create(**values)


def test_T_PRICE_014_codes_are_stored_upper_case(db):
    created = code(code="sample10")
    created.refresh_from_db()
    assert created.code == "SAMPLE10"
    assert created.used_count == 0 and created.active is True and created.is_sample is False


def test_T_PRICE_019_a_duplicate_code_is_refused(db):
    code(code="SAMPLE10")
    with pytest.raises(IntegrityError), transaction.atomic():
        code(code="sample10")


@pytest.mark.parametrize(
    "overrides",
    [
        {"value": Decimal("0.00")},
        {"value": Decimal("100.01")},
        {"valid_until": datetime(2025, 1, 1, tzinfo=timezone.utc)},
        {"max_total_uses": 0},
        {"used_count": 11},
        {"min_participants": 5},
        {"kind": "bogus"},
    ],
)
def test_T_PRICE_019_the_database_refuses_a_code_that_breaks_a_rule(db, overrides):
    with pytest.raises(IntegrityError), transaction.atomic():
        code(**overrides)


def test_T_PRICE_019_a_fixed_code_may_be_worth_more_than_100(db):
    assert code(code="BIG", kind="fixed", value=Decimal("500.00")).pk is not None


def test_T_PRICE_027_only_supported_currencies_are_stored(db):
    from booking.models import ExchangeRate

    ExchangeRate.objects.create(currency="USD", rate=Decimal("0.7400"), as_of=date(2027, 1, 1), is_sample=True)
    with pytest.raises(IntegrityError), transaction.atomic():
        ExchangeRate.objects.create(currency="XXX", rate=Decimal("1.0000"), as_of=date(2027, 1, 1))
    with pytest.raises(IntegrityError), transaction.atomic():
        ExchangeRate.objects.create(currency="EUR", rate=Decimal("0.0000"), as_of=date(2027, 1, 1))
    with pytest.raises(IntegrityError), transaction.atomic():
        ExchangeRate.objects.create(currency="USD", rate=Decimal("0.7500"), as_of=date(2027, 1, 1))


def test_T_PRICE_026_the_seed_creates_labelled_sample_rates_and_codes(seeded):
    from booking.models import DiscountCode, ExchangeRate

    rates = {r.currency: r for r in ExchangeRate.objects.all()}
    assert set(rates) == {"SGD", "USD", "EUR", "GBP", "JPY"}
    assert all(r.is_sample and r.as_of == date(2027, 1, 1) for r in rates.values())
    assert rates["USD"].rate == Decimal("0.7400") and rates["JPY"].rate == Decimal("110.0000")
    codes = {c.code: c for c in DiscountCode.objects.all()}
    assert set(codes) == {"SAMPLE10", "SAMPLE5OFF", "SAMPLEGROUP"}
    assert all(c.is_sample and c.active for c in codes.values())
    assert (codes["SAMPLE10"].kind, codes["SAMPLE10"].value) == ("percentage", Decimal("10.00"))
    assert (codes["SAMPLE5OFF"].kind, codes["SAMPLE5OFF"].value) == ("fixed", Decimal("5.00"))
    assert (codes["SAMPLEGROUP"].value, codes["SAMPLEGROUP"].min_participants) == (Decimal("15.00"), 3)


def test_T_PRICE_026_the_seed_twice_creates_no_duplicate(seeded, monkeypatch):
    from django.core.management import call_command

    from booking.models import DiscountCode, ExchangeRate

    monkeypatch.setenv("DJANGO_ADMIN_PASSWORD", "throwaway-test-password-1")
    call_command("seed", "--anchor", "2027-01-04", verbosity=0)
    assert (DiscountCode.objects.count(), ExchangeRate.objects.count()) == (3, 5)


def test_T_PRICE_047_a_converted_amount_is_kept_apart_from_the_total(make_booking):
    booking = make_booking(
        participants=2, display_currency="USD", rate=Decimal("0.7400"), rate_as_of=date(2027, 1, 1), converted_total=Decimal("125.80"), rate_is_sample=True
    )
    booking.refresh_from_db()
    assert booking.total == Decimal("170.00") and booking.currency == "SGD"
    assert booking.converted_total == Decimal("125.80")
    with pytest.raises(IntegrityError), transaction.atomic():
        make_booking(participants=2, total=Decimal("125.80"), display_currency="USD", converted_total=Decimal("125.80"))


def test_T_PRICE_004_a_booking_can_point_at_a_code_that_is_later_deleted(make_booking):
    used = code(code="USEDCODE")
    booking = make_booking(discount=used, discount_code="USEDCODE", discount_amount=Decimal("17.00"), total=Decimal("153.00"))
    used.delete()
    booking.refresh_from_db()
    assert booking.discount is None and booking.discount_code == "USEDCODE" and booking.total == Decimal("153.00")


def test_T_PRICE_026_staff_keep_the_rates_and_codes_in_the_admin(staff_client, seeded):
    rates = staff_client.get("/admin/booking/exchangerate/")
    codes = staff_client.get("/admin/booking/discountcode/")
    assert rates.status_code == 200 and codes.status_code == 200
    assert "JPY" in rates.content.decode() and "SAMPLE10" in codes.content.decode()
    assert staff_client.get("/admin/booking/exchangerate/add/").status_code == 200
    page = staff_client.get("/admin/booking/discountcode/add/")
    assert page.status_code == 200 and 'name="used_count"' not in page.content.decode()
