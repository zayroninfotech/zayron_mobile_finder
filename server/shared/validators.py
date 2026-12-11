import re

from django.core.exceptions import ValidationError
from django.core.validators import EmailValidator

from .username_validation import validate_signup_username_strict

_email_validator = EmailValidator()
_username_pattern = re.compile(r"^[A-Za-z0-9._$-]{3,30}$")
_phone_pattern = re.compile(r"^\+[1-9]\d{7,14}$")


def normalize_gmail_address(value: str) -> str:
    email = value.strip().lower()
    _email_validator(email)
    if not email.endswith("@gmail.com"):
        raise ValidationError("Use a Gmail address ending in @gmail.com.")
    return email


def validate_gmail_address(value: str) -> None:
    normalize_gmail_address(value)


def normalize_username(value: str) -> str:
    username = value.strip()
    if not _username_pattern.fullmatch(username):
        raise ValidationError(
            "Username must be 3-30 characters and contain only letters, numbers, '.', '$', '_' or '-'."
        )
    return username


def validate_signup_username(value: str) -> str:
    return validate_signup_username_strict(value)


def validate_phone_number(value: str) -> None:
    normalized = value.replace(" ", "").replace("-", "").replace("(", "").replace(")", "")
    if not _phone_pattern.fullmatch(normalized):
        raise ValidationError("Enter a phone number in international E.164 format.")


class PasswordComplexityValidator:
    def validate(self, password: str, user=None) -> None:
        checks = (
            (lambda value: any(char.islower() for char in value), "at least one lowercase letter"),
            (lambda value: any(char.isupper() for char in value), "at least one uppercase letter"),
            (lambda value: any(char.isdigit() for char in value), "at least one number"),
            (lambda value: any(not char.isalnum() for char in value), "at least one symbol"),
        )
        missing = [description for check, description in checks if not check(password)]
        if missing:
            raise ValidationError(
                "Password must contain " + ", ".join(missing) + ".",
                code="password_complexity",
            )

    def get_help_text(self) -> str:
        return "Use uppercase and lowercase letters, numbers, and symbols."
