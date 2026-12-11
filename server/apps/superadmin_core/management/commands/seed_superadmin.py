import os

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import IntegrityError, transaction

from apps.user_core.models import User
from apps.user_core.permanent_superadmin import (
    PERMANENT_SUPERADMIN_EMAIL,
    ensure_permanent_superadmin,
)
from shared.validators import normalize_gmail_address, normalize_username


class Command(BaseCommand):
    help = "Ensure the built-in SuperAdmin or custom SUPERADMIN_* environment SuperAdmin exists."

    def handle(self, *args, **options):
        has_any_env = any(
            os.environ.get(name, "").strip()
            for name in ("SUPERADMIN_EMAIL", "SUPERADMIN_USERNAME", "SUPERADMIN_PASSWORD")
        )
        if not has_any_env:
            created = ensure_permanent_superadmin(only_when_no_superadmin=True)
            if created is None:
                self.stdout.write(
                    self.style.SUCCESS("SuperAdmin already exists; no changes made.")
                )
            else:
                self.stdout.write(
                    self.style.SUCCESS("Permanent built-in SuperAdmin is ready.")
                )
            return

        try:
            email = normalize_gmail_address(os.environ["SUPERADMIN_EMAIL"])
            username = normalize_username(os.environ["SUPERADMIN_USERNAME"])
            password = os.environ["SUPERADMIN_PASSWORD"]
        except KeyError as exc:
            raise CommandError(f"Missing required environment variable: {exc.args[0]}") from exc
        except ValidationError as exc:
            raise CommandError("; ".join(exc.messages)) from exc

        if len(password) < 14:
            raise CommandError("SUPERADMIN_PASSWORD must be at least 14 characters long.")

        existing_admins = User.objects.filter(role=User.Role.SUPERADMIN)
        if existing_admins.count() > 1:
            raise CommandError("More than one SuperAdmin exists; refusing to alter accounts.")
        existing = existing_admins.first()
        if existing:
            if (
                existing.email.casefold() != email.casefold()
                or existing.username.casefold() != username.casefold()
                or not existing.is_staff
                or not existing.is_superuser
            ):
                raise CommandError(
                    "A different or incomplete SuperAdmin already exists; refusing to alter accounts."
                )
            self.stdout.write(self.style.SUCCESS("SuperAdmin already exists; no changes made."))
            return

        candidate = User(
            email=email,
            username=username,
            full_name=username,
            role=User.Role.SUPERADMIN,
            is_staff=True,
            is_superuser=True,
        )
        try:
            validate_password(password, user=candidate)
        except ValidationError as exc:
            raise CommandError("; ".join(exc.messages)) from exc

        if User.objects.filter(email__iexact=email).exists():
            raise CommandError("The configured SuperAdmin email is already used by another account.")
        if User.objects.filter(username__iexact=username).exists():
            raise CommandError("The configured SuperAdmin username is already used by another account.")

        try:
            with transaction.atomic():
                User.objects.create_superuser(
                    email=email,
                    username=username,
                    full_name=username,
                    password=password,
                    must_change_password=False,
                    login_otp_exempt=email.casefold() == PERMANENT_SUPERADMIN_EMAIL.casefold(),
                )
        except (IntegrityError, ValidationError) as exc:
            raise CommandError(
                "The SuperAdmin could not be created because the identity conflicts with an existing account."
            ) from exc

        self.stdout.write(self.style.SUCCESS("SuperAdmin created successfully."))
