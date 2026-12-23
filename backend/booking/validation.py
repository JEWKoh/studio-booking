"""Server validators of SPEC.md 5.5, shared by every endpoint (NF-SEC-01).

Every failure is a ValidationFailure that holds a list of {field, code, message}. Messages are fixed text and never
hold the raw input (SPEC.md 5.3). Text is stored as typed after trim and NFC; it is never escaped or stripped (NF-SEC-02).
"""
import re
import unicodedata

NAME_MAX = 80
SEARCH_MAX = 64
FORBIDDEN_FORMAT = re.compile("[\u202a-\u202e\u2066-\u2069\u200b-\u200d\u2060\ufeff]")
REFERENCE = re.compile(r"^KC-[ABCDEFGHJKMNPQRSTVWXYZ23456789]{8}$")
SAFE_FIELD_NAME = re.compile(r"^[A-Za-z][A-Za-z0-9_]{0,39}$")
UNKNOWN_FIELD_NAME = "_unknown"


class ValidationFailure(Exception):
    def __init__(self, errors):
        super().__init__("validation failed")
        self.errors = errors


def problem(field, code, message):
    return {"field": field, "code": code, "message": message}


def fail(field, code, message):
    raise ValidationFailure([problem(field, code, message)])


def has_control_character(value):
    return any(unicodedata.category(ch) == "Cc" for ch in value)


def clean_text(field, value, *, min_length=0, max_length):
    """A general text field: a string, no control, bidirectional or zero-width characters, NFC, trimmed, within the caps."""
    if not isinstance(value, str):
        fail(field, "not_a_string", "This must be text.")
    # The forbidden characters are checked on the raw value, before trim and NFC.
    if has_control_character(value):
        fail(field, "control_character", "This must not contain control characters.")
    if FORBIDDEN_FORMAT.search(value):
        fail(field, "forbidden_character", "This must not contain hidden direction or zero-width characters.")
    text = unicodedata.normalize("NFC", value).strip()
    if len(text) < min_length:
        fail(field, "too_short", "This is too short.")
    if len(text) > max_length:
        fail(field, "too_long", "This is too long.")
    return text


def clean_participants(value):
    """A JSON integer from 1 to 4; a string, float or boolean is refused."""
    if isinstance(value, bool) or not isinstance(value, int):
        fail("participants", "not_an_integer", "Use a whole number.")
    if not 1 <= value <= 4:
        fail("participants", "out_of_range", "Choose from 1 to 4 people.")
    return value


def clean_reference(value):
    if not isinstance(value, str) or not REFERENCE.fullmatch(value):
        fail("reference", "invalid_format", "This is not a booking reference.")
    return value


def refuse_unknown_fields(body, *, allowed):
    """Unknown fields are refused. A name is shown only when it is a plain identifier, so raw input is never echoed."""
    unknown = [name for name in body if name not in allowed]
    if unknown:
        raise ValidationFailure(
            [problem(n if SAFE_FIELD_NAME.fullmatch(n) else UNKNOWN_FIELD_NAME, "unknown_field", "This field is not accepted.") for n in sorted(unknown)]
        )


def normalise_search(value):
    """The q rule of SPEC.md 5.5: NFC, whitespace runs to one space, control characters removed, trimmed, cut to 64.

    Returns (text, truncated). Nothing here refuses: a hostile value is searched as plain text.
    """
    text = unicodedata.normalize("NFC", value)
    text = re.sub(r"\s+", " ", text)
    text = "".join(ch for ch in text if unicodedata.category(ch) != "Cc").strip()
    if len(text) > SEARCH_MAX:
        return text[:SEARCH_MAX].rstrip(), True
    return text, False
