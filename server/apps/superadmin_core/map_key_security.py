import math
import re
from collections import Counter

from django.core.exceptions import ValidationError

GOOGLE_API_KEY_PREFIX = "AIza"
GOOGLE_API_KEY_TOTAL_LENGTH = 39
GOOGLE_API_KEY_SUFFIX_RE = re.compile(r"^[A-Za-z0-9_-]{35}$")
INJECTION_OR_CONTROL_RE = re.compile(r"[\s<>\"'`?;\\/&=%{}\[\]()]")
REPEATED_CHAR_RUN_RE = re.compile(r"(.)\1{3,}")
REPEATED_CHUNK_RE = re.compile(r"([A-Za-z0-9_-]{2,4})\1{2,}")

DISALLOWED_POSTFIXES = {
    "0000",
    "1111",
    "1234",
    "4321",
    "9999",
    "aaaa",
    "xxxx",
    "test",
    "fake",
    "demo",
    "none",
    "null",
    "====",
}

SUSPICIOUS_KEY_TOKENS = (
    "fake",
    "test",
    "dummy",
    "sample",
    "example",
    "placeholder",
    "yourkey",
    "your_api",
    "changeme",
    "qwerty",
    "asdfgh",
    "zxcvbn",
    "admin",
    "password",
    "zayrofinder",
    "123456",
    "654321",
    "000000",
    "111111",
    "aaaaaa",
    "xxxxxx",
)


def _shannon_entropy(value: str) -> float:
    counts = Counter(value)
    length = len(value)
    return -sum((count / length) * math.log2(count / length) for count in counts.values())


def _has_sequential_alphanumeric_run(value: str, min_run: int = 5) -> bool:
    asc = 1
    desc = 1
    for idx in range(1, len(value)):
        prev = ord(value[idx - 1])
        curr = ord(value[idx])
        alnum_prev = (48 <= prev <= 57) or (65 <= prev <= 90) or (97 <= prev <= 122)
        alnum_curr = (48 <= curr <= 57) or (65 <= curr <= 90) or (97 <= curr <= 122)
        if alnum_prev and alnum_curr and curr - prev == 1:
            asc += 1
            desc = 1
            if asc >= min_run:
                return True
        elif alnum_prev and alnum_curr and prev - curr == 1:
            desc += 1
            asc = 1
            if desc >= min_run:
                return True
        else:
            asc = 1
            desc = 1
    return False


def validate_google_maps_api_key_format(raw_key: str) -> str:
    """
    Validate Google Maps browser API key prefix, length, postfix, anti-fake patterns,
    and entropy on the server so Postman/tampered clients cannot bypass frontend checks.
    """
    trimmed = (raw_key or "").strip()
    if not trimmed:
        raise ValidationError("Google Maps API key is required.")

    if INJECTION_OR_CONTROL_RE.search(trimmed):
        raise ValidationError(
            "Rejected API key: contains spaces or disallowed characters."
        )

    if not trimmed.startswith(GOOGLE_API_KEY_PREFIX):
        raise ValidationError(
            'Invalid Google Maps API key format: key must begin with "AIza".'
        )

    if len(trimmed) != GOOGLE_API_KEY_TOTAL_LENGTH:
        raise ValidationError(
            f"Invalid Google Maps API key length ({len(trimmed)} chars); expected 39."
        )

    suffix = trimmed[len(GOOGLE_API_KEY_PREFIX) :]
    if not GOOGLE_API_KEY_SUFFIX_RE.fullmatch(suffix):
        raise ValidationError(
            'Invalid Google Maps API key characters: only letters, digits, "-" and "_" are allowed.'
        )

    tail4 = suffix[-4:].lower()
    if tail4 in DISALLOWED_POSTFIXES or len(set(tail4)) == 1:
        raise ValidationError(
            "Rejected API key: suspicious or placeholder postfix detected."
        )

    lower_suffix = suffix.lower()
    if any(token in lower_suffix for token in SUSPICIOUS_KEY_TOKENS):
        raise ValidationError(
            "Rejected API key: placeholder or synthetic pattern detected."
        )

    if (
        REPEATED_CHAR_RUN_RE.search(suffix)
        or REPEATED_CHUNK_RE.search(suffix)
        or _has_sequential_alphanumeric_run(suffix, 5)
    ):
        raise ValidationError(
            "Rejected API key: repetitive or sequential fake-key pattern detected."
        )

    unique_chars = len(set(suffix))
    class_count = sum(
        (
            any("a" <= ch <= "z" for ch in suffix),
            any("A" <= ch <= "Z" for ch in suffix),
            any("0" <= ch <= "9" for ch in suffix),
            any(ch in "_-" for ch in suffix),
        )
    )
    if unique_chars < 14 or class_count < 2 or _shannon_entropy(suffix) < 3.4:
        raise ValidationError(
            "Rejected API key: key entropy is too low and appears synthetically generated."
        )

    return trimmed
