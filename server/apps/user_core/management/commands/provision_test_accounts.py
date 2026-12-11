import json
import secrets
import string
import sys

from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import IntegrityError, transaction

from apps.user_core.models import User
from shared.validators import normalize_gmail_address, normalize_username


ADMIN_COUNT = 5
TARGET_USER_COUNT = 10
PASSWORD_SYMBOLS = "!@#$%^&*()-_=+[]{}:,.?"


def generate_password():
    required_characters = [
        secrets.choice(string.ascii_uppercase),
        secrets.choice(string.ascii_lowercase),
        secrets.choice(string.digits),
        secrets.choice(PASSWORD_SYMBOLS),
    ]
    alphabet = string.ascii_letters + string.digits + PASSWORD_SYMBOLS
    required_characters.extend(secrets.choice(alphabet) for _ in range(28))
    secrets.SystemRandom().shuffle(required_characters)
    return "".join(required_characters)


def generate_user_details(index, existing_names, existing_emails):
    while True:
        suffix = secrets.token_hex(6)
        details = {
            "username": f"zfqa{suffix}",
            "email": f"zayrofinderqa{suffix}@gmail.com",
            "full_name": f"ZayroFinder QA User {index:02d}-{suffix.upper()}",
            "password": generate_password(),
        }
        username = details["username"].casefold()
        email = details["email"].casefold()
        if (
            username not in existing_names
            and email not in existing_emails
            and not User.objects.filter(username__iexact=username).exists()
            and not User.objects.filter(email__iexact=email).exists()
        ):
            existing_names.add(username)
            existing_emails.add(email)
            return details


class Command(BaseCommand):
    help = (
        "Provision five SuperAdmins and ten test users from JSON on stdin; "
        "generate any missing user records without deleting other data."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--stdin",
            action="store_true",
            help="Read account identities and supplied passwords from standard input.",
        )
        parser.add_argument(
            "--confirm-test-data",
            action="store_true",
            help="Confirm that the target database is intended for test accounts.",
        )

    def handle(self, *args, **options):
        if not options["confirm_test_data"]:
            raise CommandError("Pass --confirm-test-data to provision test accounts.")
        if not options["stdin"]:
            raise CommandError(
                "Pass --stdin so passwords are not placed in command-line arguments."
            )
        try:
            payload = json.load(sys.stdin)
        except (json.JSONDecodeError, UnicodeDecodeError) as exc:
            raise CommandError("Standard input must contain valid UTF-8 JSON.") from exc

        if not isinstance(payload, dict):
            raise CommandError("Input must be a JSON object with admins and users arrays.")
        admins = payload.get("admins")
        users = payload.get("users")
        if not isinstance(admins, list) or len(admins) != ADMIN_COUNT:
            raise CommandError(f"Provide exactly {ADMIN_COUNT} SuperAdmin records.")
        if not isinstance(users, list) or not 1 <= len(users) <= TARGET_USER_COUNT:
            raise CommandError(
                f"Provide between one and {TARGET_USER_COUNT} normal-user records."
            )

        normalized_admins = [
            self.normalize_record(record, User.Role.SUPERADMIN) for record in admins
        ]
        normalized_users = [
            self.normalize_record(record, User.Role.USER) for record in users
        ]
        names = {
            record["username"].casefold()
            for record in normalized_admins + normalized_users
        }
        emails = {
            record["email"].casefold()
            for record in normalized_admins + normalized_users
        }
        if len(names) != len(normalized_admins) + len(normalized_users):
            raise CommandError("Input contains duplicate usernames.")
        if len(emails) != len(normalized_admins) + len(normalized_users):
            raise CommandError("Input contains duplicate email addresses.")

        remaining_user_count = TARGET_USER_COUNT - len(normalized_users)
        existing_generated_users = [
            user
            for user in User.objects.filter(
                role=User.Role.USER,
                username__startswith="zfqa",
            ).order_by("username")
            if user.username.casefold() not in names
            and user.email.casefold() not in emails
        ]
        if len(existing_generated_users) > remaining_user_count:
            raise CommandError(
                "More generated QA users already exist than this request needs."
            )
        for generated_user in existing_generated_users:
            generated_record = {
                "username": generated_user.username,
                "email": generated_user.email,
                "full_name": generated_user.full_name,
                "password": generate_password(),
            }
            normalized_users.append(self.normalize_record(generated_record, User.Role.USER))
            names.add(generated_user.username.casefold())
            emails.add(generated_user.email.casefold())

        while len(normalized_users) < TARGET_USER_COUNT:
            generated = generate_user_details(len(normalized_users) + 1, names, emails)
            normalized_users.append(self.normalize_record(generated, User.Role.USER))

        all_records = normalized_admins + normalized_users
        if len({record["username"].casefold() for record in all_records}) != len(all_records):
            raise CommandError("The complete account set contains duplicate usernames.")
        if len({record["email"].casefold() for record in all_records}) != len(all_records):
            raise CommandError("The complete account set contains duplicate email addresses.")

        records = [(User.Role.SUPERADMIN, record) for record in normalized_admins] + [
            (User.Role.USER, record) for record in normalized_users
        ]
        self.validate_identity_conflicts(records)

        provisioned = []
        try:
            with transaction.atomic():
                for role, record in records:
                    user = self.provision(role, record)
                    provisioned.append(
                        {
                            "role": user.role,
                            "full_name": user.full_name,
                            "username": user.username,
                            "email": user.email,
                            "phone": user.phone,
                            "phone_verified": user.phone_verified,
                            "password": record["password"],
                        }
                    )
        except (IntegrityError, ValidationError) as exc:
            raise CommandError(
                "Provisioning failed because an account identity conflicts with existing data."
            ) from exc

        self.stdout.write(
            json.dumps(
                {
                    "message": "Test accounts provisioned. Save these passwords securely.",
                    "accounts": provisioned,
                },
                indent=2,
            )
        )

    def normalize_record(self, record, role):
        if not isinstance(record, dict):
            raise CommandError("Each account record must be a JSON object.")
        required_fields = {"email", "username", "full_name", "password"}
        if set(record) != required_fields:
            raise CommandError(
                "Each account record must contain exactly email, username, full_name, and password."
            )
        if not isinstance(record["email"], str) or not isinstance(record["username"], str):
            raise CommandError("Account email and username values must be strings.")
        try:
            email = normalize_gmail_address(record["email"])
            username = normalize_username(record["username"])
        except ValidationError as exc:
            raise CommandError("An account email or username is invalid.") from exc

        full_name = record["full_name"]
        password = record["password"]
        if not isinstance(full_name, str) or not full_name.strip():
            raise CommandError("Account full_name values must not be empty.")
        if not isinstance(password, str):
            raise CommandError("Account password values must be strings.")
        if role == User.Role.SUPERADMIN and len(password) < 14:
            raise CommandError("SuperAdmin passwords must be at least 14 characters.")

        candidate = User(email=email, username=username, full_name=full_name.strip())
        try:
            validate_password(password, user=candidate)
        except ValidationError as exc:
            raise CommandError(
                "An account password does not meet the password policy."
            ) from exc
        return {
            "email": email,
            "username": username,
            "full_name": full_name.strip(),
            "password": password,
        }

    def validate_identity_conflicts(self, records):
        for role, record in records:
            by_email = User.objects.filter(email__iexact=record["email"]).first()
            by_username = User.objects.filter(username__iexact=record["username"]).first()
            if by_email and by_username and by_email.pk != by_username.pk:
                raise CommandError("An account email and username belong to different records.")
            existing = by_email or by_username
            if existing and existing.role != role:
                raise CommandError(
                    f"Cannot change the role of existing account {record['email']}."
                )

    def provision(self, role, record):
        user = User.objects.filter(email__iexact=record["email"]).first()
        if user is None:
            user = User.objects.filter(username__iexact=record["username"]).first()

        if user is None:
            manager = (
                User.objects.create_superuser
                if role == User.Role.SUPERADMIN
                else User.objects.create_user
            )
            return manager(
                email=record["email"],
                username=record["username"],
                full_name=record["full_name"],
                password=record["password"],
                phone=None,
                phone_verified=False,
                must_change_password=False,
            )

        user.email = record["email"]
        user.username = record["username"]
        user.full_name = record["full_name"]
        user.role = role
        user.is_active = True
        user.is_staff = role == User.Role.SUPERADMIN
        user.is_superuser = role == User.Role.SUPERADMIN
        user.must_change_password = False
        user.auth_version += 1
        user.set_password(record["password"])
        user.full_clean()
        user.save(
            update_fields=[
                "email",
                "username",
                "full_name",
                "role",
                "is_active",
                "is_staff",
                "is_superuser",
                "must_change_password",
                "auth_version",
                "password",
            ]
        )
        return user
