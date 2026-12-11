import re

from django.core.exceptions import ValidationError

_ALLOWED_SIGNUP_CHARS_RE = re.compile(r"^[a-z0-9._$]+$")
_START_WORD_OR_UNDERSCORE_RE = re.compile(r"^[a-z_]")
_TRAILING_SYMBOL_RE = re.compile(r"[.$]$")
_ALPHA_RE = re.compile(r"[a-z]")


def get_signup_username_error(value: str) -> str:
    """Return a validation error message for invalid or spoof-prone signup usernames."""
    username = value.strip()
    if len(username) < 5:
        return "Username must contain at least 5 characters."
    if len(username) > 30:
        return "Username cannot exceed 30 characters."
    if any("A" <= ch <= "Z" for ch in username):
        return "Only lowercase letters are allowed."
    if not _ALLOWED_SIGNUP_CHARS_RE.fullmatch(username):
        return 'Use only lowercase letters, numbers, ".", "$" or "_".'
    if not _START_WORD_OR_UNDERSCORE_RE.match(username):
        return "Username can only start with lowercase letters or underscore (_)."
    if _TRAILING_SYMBOL_RE.search(username):
        return 'Username cannot end with "." or "$".'
    if len(_ALPHA_RE.findall(username)) < 3:
        return "Minimum 3 alphabets are required."
    return ""


def validate_signup_username_strict(value: str) -> str:
    username = value.strip()
    error = get_signup_username_error(username)
    if error:
        raise ValidationError(error)
    return username
