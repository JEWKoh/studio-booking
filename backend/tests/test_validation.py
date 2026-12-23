"""NF-SEC-01 and NF-SEC-02: the rules of SPEC.md 5.5 on the shared validators (D-42)."""
import pytest

from booking import validation as v


def failure(call, *args, **kwargs):
    with pytest.raises(v.ValidationFailure) as caught:
        call(*args, **kwargs)
    return caught.value.errors


@pytest.mark.parametrize("bad", ["a\x00b", "a\nb", "a\rb", "a\tb", "\x00", "a\x7fb"])
def test_T_SEC_001_control_characters_are_refused(bad):
    errors = failure(v.clean_text, "name", bad, max_length=80)
    assert errors[0]["field"] == "name"
    assert errors[0]["code"] == "control_character"
    assert bad not in str(errors)


@pytest.mark.parametrize("bad", ["\u202eevil", "a\u2066b", "ad\u200bmin", "a\u2060b", "\ufeffname"])
def test_T_SEC_001_bidirectional_and_zero_width_characters_are_refused(bad):
    errors = failure(v.clean_text, "name", bad, max_length=80)
    assert errors[0]["field"] == "name"
    assert bad not in str(errors)


def test_T_SEC_001_control_character_in_a_query_parameter_is_refused(seeded, api):
    response = api.get("/api/v1/classes/", {"level": "begin\x00ner"})
    assert response.status_code == 400
    assert response.json()["errors"][0]["field"] == "level"


def test_T_SEC_001_length_cap_and_empty_text_are_refused():
    assert failure(v.clean_text, "name", "A" * 81, max_length=80)[0]["code"] == "too_long"
    assert failure(v.clean_text, "name", "   ", min_length=1, max_length=80)[0]["code"] == "too_short"
    assert failure(v.clean_text, "name", 5, max_length=80)[0]["code"] == "not_a_string"


def test_T_SEC_002_unknown_query_parameter_is_refused(seeded, api):
    response = api.get("/api/v1/classes/", {"admin": "1"})
    assert response.status_code == 400
    body = response.json()
    assert body["code"] == "E_VALIDATION"
    assert body["errors"][0]["field"] == "admin"
    assert "1" not in body["errors"][0]["message"]


def test_T_SEC_002_unknown_body_field_is_refused():
    errors = failure(v.refuse_unknown_fields, {"name": "Sam", "admin": True}, allowed={"name"})
    assert errors == [{"field": "admin", "code": "unknown_field", "message": errors[0]["message"]}]


def test_T_SEC_002_known_body_fields_pass():
    v.refuse_unknown_fields({"name": "Sam"}, allowed={"name", "email"})


@pytest.mark.parametrize("bad", ["2", 2.0, True, None, 0, 5, -1, [2]])
def test_T_SEC_003_participants_must_be_an_integer_from_1_to_4(bad):
    errors = failure(v.clean_participants, bad)
    assert errors[0]["field"] == "participants"


@pytest.mark.parametrize("good", [1, 2, 3, 4])
def test_T_SEC_003_participants_1_to_4_pass(good):
    assert v.clean_participants(good) == good


def test_T_SEC_004_text_is_normalised_and_trimmed():
    assert v.clean_text("name", "  Ame\u0301lie  ", max_length=80) == "Am\u00e9lie"


def test_T_SEC_004_text_is_not_stripped_or_escaped():
    assert v.clean_text("name", " <b>Sam</b> & co ", max_length=80) == "<b>Sam</b> & co"


@pytest.mark.parametrize("bad", ["kc-abc", "KC-ABCDEFGH", "KC-7QX4M2P", "KC-7QX4M2PDD", "", "KC-7QX4M2P0", None, 12])
def test_T_SEC_005_reference_format_is_exact(bad):
    errors = failure(v.clean_reference, bad)
    assert errors[0]["field"] == "reference"
    if isinstance(bad, str) and bad:
        assert bad not in str(errors)


def test_T_SEC_005_a_valid_reference_passes():
    assert v.clean_reference("KC-7QX4M2PD") == "KC-7QX4M2PD"


def test_T_SEC_005_a_bad_reference_is_never_echoed():
    errors = failure(v.clean_reference, "<script>x</script>")
    assert "script" not in str(errors)


def test_T_SEC_006_text_with_markup_is_stored_as_typed(make_class):
    from booking.models import ClassType

    made = make_class(slug="markup", title="<b>Sam</b> & co", description="<script>x</script>")
    stored = ClassType.objects.get(pk=made.pk)
    assert stored.title == "<b>Sam</b> & co"
    assert stored.description == "<script>x</script>"
