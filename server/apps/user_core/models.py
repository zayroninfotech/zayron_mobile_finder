import secrets

from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.contrib.auth.models import PermissionsMixin
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q
from django.db.models.functions import Lower
from django.utils import timezone

from shared.validators import (
    normalize_gmail_address,
    normalize_username,
    validate_phone_number,
)


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create_user(self, email, username, full_name, password, **extra_fields):
        if not email:
            raise ValueError("An email address is required.")
        if not username:
            raise ValueError("A username is required.")
        if not full_name:
            raise ValueError("A full name is required.")

        user = self.model(
            email=normalize_gmail_address(email),
            username=normalize_username(username),
            full_name=full_name.strip(),
            **extra_fields,
        )
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.full_clean()
        user.save(using=self._db)
        return user

    def create_user(self, email, username, full_name, password=None, **extra_fields):
        extra_fields.setdefault("role", User.Role.USER)
        extra_fields.setdefault("is_staff", False)
        extra_fields.setdefault("is_superuser", False)
        return self._create_user(email, username, full_name, password, **extra_fields)

    def create_superuser(self, email, username, full_name, password=None, **extra_fields):
        extra_fields.setdefault("role", User.Role.SUPERADMIN)
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        if extra_fields["role"] != User.Role.SUPERADMIN:
            raise ValueError("A superuser must have the SuperAdmin role.")
        if not extra_fields["is_staff"] or not extra_fields["is_superuser"]:
            raise ValueError("A SuperAdmin must be staff and a superuser.")
        return self._create_user(email, username, full_name, password, **extra_fields)


class User(AbstractBaseUser, PermissionsMixin):
    class Role(models.TextChoices):
        USER = "USER", "Normal User"
        SUPERADMIN = "SUPERADMIN", "SuperAdmin"

    email = models.EmailField(unique=True)
    email_verified = models.BooleanField(default=True)
    username = models.CharField(max_length=30)
    full_name = models.CharField(max_length=160)
    phone = models.CharField(max_length=16, unique=True, null=True, blank=True)
    phone_verified = models.BooleanField(default=False)
    google_sub = models.CharField(max_length=255, unique=True, null=True, blank=True)
    role = models.CharField(max_length=16, choices=Role.choices, default=Role.USER)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    must_change_password = models.BooleanField(default=False)
    login_otp_exempt = models.BooleanField(default=False)
    location_consent = models.BooleanField(default=False)
    location_consent_updated_at = models.DateTimeField(null=True, blank=True)
    location_allow_until_close = models.BooleanField(default=False)
    location_allow_24h = models.BooleanField(default=False)
    location_allow_24h_expires_at = models.DateTimeField(null=True, blank=True)
    location_allow_1w = models.BooleanField(default=False)
    location_allow_1w_expires_at = models.DateTimeField(null=True, blank=True)
    location_allow_forever = models.BooleanField(default=False)
    location_reask_after = models.DateTimeField(null=True, blank=True)
    location_admin_disabled = models.BooleanField(default=False)
    login_count = models.PositiveIntegerField(default=0)
    auth_version = models.PositiveIntegerField(default=0)
    acoustic_alerts_enabled = models.BooleanField(default=True)
    sms_alerts_enabled = models.BooleanField(default=False)
    date_joined = models.DateTimeField(default=timezone.now)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username", "full_name"]

    class Meta:
        constraints = [
            models.UniqueConstraint(Lower("email"), name="user_email_case_insensitive_unique"),
            models.UniqueConstraint(
                Lower("username"), name="user_username_case_insensitive_unique"
            ),
        ]

    def clean(self):
        super().clean()
        self.email = normalize_gmail_address(self.email)
        self.username = normalize_username(self.username)
        self.full_name = self.full_name.strip()
        if self.phone:
            self.phone = (
                self.phone.replace(" ", "")
                .replace("-", "")
                .replace("(", "")
                .replace(")", "")
            )
            validate_phone_number(self.phone)
        if self.role == self.Role.SUPERADMIN and not (self.is_staff and self.is_superuser):
            raise ValidationError("A SuperAdmin must be staff and a superuser.")

    def save(self, *args, **kwargs):
        self.email = normalize_gmail_address(self.email)
        self.username = normalize_username(self.username)
        if self.phone:
            self.phone = (
                self.phone.replace(" ", "")
                .replace("-", "")
                .replace("(", "")
                .replace(")", "")
            )
            validate_phone_number(self.phone)
        return super().save(*args, **kwargs)

    def __str__(self):
        return self.email


class EmailOTP(models.Model):
    class Purpose(models.TextChoices):
        SIGNUP = "SIGNUP", "Signup verification"
        PASSWORD_RESET = "PASSWORD_RESET", "Password reset"

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="email_otps")
    purpose = models.CharField(max_length=20, choices=Purpose.choices)
    code_digest = models.CharField(max_length=64)
    attempts = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(default=timezone.now, editable=False)
    expires_at = models.DateTimeField()
    consumed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-pk"]
        indexes = [
            models.Index(
                fields=["user", "purpose", "-created_at"],
                name="email_otp_user_purpose_idx",
            ),
        ]


class LocationUpdate(models.Model):
    class CaptureStatus(models.TextChoices):
        PENDING = "PENDING", "Awaiting location decision"
        CAPTURED = "CAPTURED", "Coordinates captured"
        DECLINED = "DECLINED", "Location sharing declined"
        PERMISSION_DENIED = "PERMISSION_DENIED", "Browser permission denied"
        UNAVAILABLE = "UNAVAILABLE", "Location unavailable"
        RESTRICTED = "RESTRICTED", "Sharing restricted by account policy"
        REVOKED = "REVOKED", "Location history cleared after consent revocation"

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="location_updates")
    login_count = models.PositiveIntegerField(null=True, blank=True)
    latitude = models.DecimalField(max_digits=10, decimal_places=7, null=True, blank=True)
    longitude = models.DecimalField(max_digits=10, decimal_places=7, null=True, blank=True)
    accuracy_meters = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
    )
    capture_status = models.CharField(
        max_length=20,
        choices=CaptureStatus.choices,
        default=CaptureStatus.CAPTURED,
    )
    created_at = models.DateTimeField(default=timezone.now, editable=False)

    class Meta:
        ordering = ["-created_at", "-pk"]
        indexes = [
            models.Index(fields=["user", "-created_at"], name="userloc_user_created_idx"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(latitude__gte=-90) & Q(latitude__lte=90),
                name="user_location_lat_range",
            ),
            models.CheckConstraint(
                condition=Q(longitude__gte=-180) & Q(longitude__lte=180),
                name="user_location_lon_range",
            ),
            models.CheckConstraint(
                condition=Q(accuracy_meters__isnull=True) | Q(accuracy_meters__gte=0),
                name="user_location_accuracy_nonnegative",
            ),
            models.CheckConstraint(
                condition=(
                    Q(latitude__isnull=True, longitude__isnull=True)
                    | Q(latitude__isnull=False, longitude__isnull=False)
                ),
                name="user_location_coordinates_pair",
            ),
            models.UniqueConstraint(
                fields=["user", "login_count"],
                condition=Q(login_count__isnull=False),
                name="user_location_login_unique",
            ),
        ]


def generate_pairing_code():
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    first = "".join(secrets.choice(alphabet) for _ in range(4))
    second = "".join(secrets.choice(alphabet) for _ in range(2))
    return f"ZF-{first}-{second}"


class RegisteredDevice(models.Model):
    class DeviceType(models.TextChoices):
        PHONE = "PHONE", "Phone"
        LAPTOP = "LAPTOP", "Laptop"
        TABLET = "TABLET", "Tablet"

    class MarkerColor(models.TextChoices):
        ZAYRO = "zayro", "Zayro"
        SKY = "sky", "Sky"
        EMERALD = "emerald", "Emerald"
        AMBER = "amber", "Amber"
        CRIMSON = "crimson", "Crimson"

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="devices")
    name = models.CharField(max_length=100)
    device_email = models.EmailField(blank=True, default="")
    device_type = models.CharField(
        max_length=16,
        choices=DeviceType.choices,
        default=DeviceType.PHONE,
    )
    marker_color = models.CharField(
        max_length=16,
        choices=MarkerColor.choices,
        default=MarkerColor.ZAYRO,
    )
    pairing_code = models.CharField(max_length=16, unique=True, editable=False)
    device_token = models.CharField(max_length=512, unique=True)
    is_active = models.BooleanField(default=True)
    last_seen = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now, editable=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-pk"]

    def save(self, *args, **kwargs):
        if not self.pairing_code:
            candidate = generate_pairing_code()
            while RegisteredDevice.objects.filter(pairing_code=candidate).exists():
                candidate = generate_pairing_code()
            self.pairing_code = candidate
        if not self.device_email and self.user_id:
            self.device_email = self.user.email
        return super().save(*args, **kwargs)

    def __str__(self):
        return self.name
