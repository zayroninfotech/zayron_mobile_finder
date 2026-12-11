import secrets

from django.core.exceptions import ValidationError as DjangoValidationError
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from shared.validators import (
    normalize_gmail_address,
    normalize_username,
    validate_phone_number,
    validate_signup_username,
)

from .models import LocationUpdate, RegisteredDevice, User

class StrictFieldsMixin:
    def to_internal_value(self, data):
        unknown = set(data) - set(self.fields) if isinstance(data, dict) else set()
        if unknown:
            raise serializers.ValidationError(
                {"non_field_errors": f"Unexpected field(s): {', '.join(sorted(unknown))}."}
            )
        return super().to_internal_value(data)
class SignupSerializer(StrictFieldsMixin, serializers.Serializer):
    full_name = serializers.CharField(max_length=160, trim_whitespace=True)
    username = serializers.CharField(min_length=3, max_length=30)
    email = serializers.EmailField()
    phone = serializers.CharField(
        max_length=32,
        required=False,
        allow_blank=True,
        allow_null=True,
    )
    password = serializers.CharField(
        min_length=12,
        max_length=128,
        write_only=True,
        trim_whitespace=False,
    )

    def validate_email(self, value):
        try:
            email = normalize_gmail_address(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return email

    def validate_username(self, value):
        try:
            username = validate_signup_username(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
        if User.objects.filter(username__iexact=username).exists():
            raise serializers.ValidationError("This username is already in use.")
        return username

    def validate_phone(self, value):
        if value in ("", None):
            return None
        phone = value.replace(" ", "").replace("-", "").replace("(", "").replace(")", "")
        try:
            validate_phone_number(phone)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
        if User.objects.filter(phone=phone).exists():
            raise serializers.ValidationError("This phone number is already in use.")
        return phone

    def validate(self, attrs):
        if not attrs["full_name"]:
            raise serializers.ValidationError({"full_name": "Enter your full name."})
        candidate = User(
            email=attrs["email"],
            username=attrs["username"],
            full_name=attrs["full_name"],
        )
        try:
            validate_password(attrs["password"], user=candidate)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"password": exc.messages}) from exc
        return attrs
class UsernameAvailabilitySerializer(StrictFieldsMixin, serializers.Serializer):
    username = serializers.CharField(min_length=5, max_length=30)

    def validate_username(self, value):
        try:
            return validate_signup_username(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc


class EmailAvailabilitySerializer(StrictFieldsMixin, serializers.Serializer):
    email = serializers.EmailField()

    def validate_email(self, value):
        try:
            return normalize_gmail_address(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
class LoginSerializer(StrictFieldsMixin, serializers.Serializer):
    identifier = serializers.CharField(max_length=254, trim_whitespace=True)
    password = serializers.CharField(write_only=True, trim_whitespace=False)
    role = serializers.ChoiceField(
        choices=User.Role.choices,
        required=False,
        allow_null=True,
        default=None,
    )
class GoogleLoginSerializer(serializers.Serializer):
    id_token = serializers.CharField(write_only=True, trim_whitespace=True)
class EmailOTPRequestSerializer(StrictFieldsMixin, serializers.Serializer):
    email = serializers.EmailField()

    def validate_email(self, value):
        try:
            return normalize_gmail_address(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
class SignupVerificationSerializer(EmailOTPRequestSerializer):
    code = serializers.RegexField(r"^\d{6}$", write_only=True)
class PasswordResetRequestSerializer(StrictFieldsMixin, serializers.Serializer):
    email = serializers.EmailField()
    role = serializers.ChoiceField(
        choices=User.Role.choices,
        required=False,
        allow_null=True,
        default=None,
    )

    def validate_email(self, value):
        try:
            return normalize_gmail_address(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
class PasswordResetConfirmSerializer(StrictFieldsMixin, serializers.Serializer):
    email = serializers.EmailField()
    code = serializers.RegexField(r"^\d{6}$", write_only=True)
    new_password = serializers.CharField(
        min_length=12,
        max_length=128,
        write_only=True,
        trim_whitespace=False,
    )
    role = serializers.ChoiceField(
        choices=User.Role.choices,
        required=False,
        allow_null=True,
        default=None,
    )

    def validate_email(self, value):
        try:
            return normalize_gmail_address(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
class UserProfileUpdateSerializer(StrictFieldsMixin, serializers.ModelSerializer):
    email = serializers.EmailField(required=False)
    phone = serializers.CharField(max_length=32, required=False, allow_blank=True, allow_null=True)
    phone_verified = serializers.BooleanField(required=False)
    acoustic_alerts_enabled = serializers.BooleanField(required=False)
    sms_alerts_enabled = serializers.BooleanField(required=False)

    class Meta:
        model = User
        fields = (
            "full_name",
            "username",
            "email",
            "phone",
            "phone_verified",
            "acoustic_alerts_enabled",
            "sms_alerts_enabled",
        )

    def validate_email(self, value):
        try:
            email = normalize_gmail_address(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
        if User.objects.filter(email__iexact=email).exclude(pk=self.instance.pk).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return email

    def validate_username(self, value):
        try:
            username = normalize_username(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
        if User.objects.filter(username__iexact=username).exclude(pk=self.instance.pk).exists():
            raise serializers.ValidationError("This username is already in use.")
        return username

    def validate_phone(self, value):
        if value in ("", None):
            return None
        phone = value.replace(" ", "").replace("-", "").replace("(", "").replace(")", "")
        try:
            validate_phone_number(phone)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc
        if User.objects.filter(phone=phone).exclude(pk=self.instance.pk).exists():
            raise serializers.ValidationError("This phone number is already in use.")
        return phone

    def validate_full_name(self, value):
        full_name = value.strip()
        if not full_name:
            raise serializers.ValidationError("Enter your full name.")
        return full_name
class AccountSettingsSerializer(StrictFieldsMixin, serializers.Serializer):
    location_consent = serializers.BooleanField(required=False)

    def validate(self, attrs):
        if not attrs:
            raise serializers.ValidationError("Provide at least one setting to update.")
        return attrs
class ProfilePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
        required=False,
        allow_blank=True,
    )
    new_password = serializers.CharField(
        min_length=12,
        max_length=128,
        write_only=True,
        trim_whitespace=False,
    )

    def validate(self, attrs):
        user = self.context["request"].user
        if user.has_usable_password() and not user.check_password(attrs.get("current_password", "")):
            raise serializers.ValidationError(
                {"current_password": "The current password is incorrect."}
            )
        if user.role == User.Role.SUPERADMIN and len(attrs["new_password"]) < 14:
            raise serializers.ValidationError(
                {"new_password": "SuperAdmin passwords must be at least 14 characters long."}
            )
        try:
            validate_password(attrs["new_password"], user=user)
        except DjangoValidationError as exc:
            raise serializers.ValidationError({"new_password": exc.messages}) from exc
        return attrs
LOCATION_PERMISSION_MODES = (
    "until_close",
    "24_hours",
    "1_week",
    "forever",
    "browser_disabled",
)


class LocationConsentSerializer(serializers.Serializer):
    consented = serializers.BooleanField(required=False)
    role = serializers.ChoiceField(
        choices=(User.Role.USER, User.Role.SUPERADMIN),
        required=False,
        write_only=True,
    )
    permission_mode = serializers.ChoiceField(
        choices=LOCATION_PERMISSION_MODES,
        required=False,
    )
    browser_disabled = serializers.BooleanField(required=False, default=False)

    def validate(self, attrs):
        if (
            attrs.get("consented") is None
            and not attrs.get("permission_mode")
            and not attrs.get("browser_disabled")
        ):
            raise serializers.ValidationError(
                "Either consented or permission_mode is required."
            )
        return attrs


class LoginLocationCaptureSerializer(StrictFieldsMixin, serializers.Serializer):
    class Status:
        DECLINED = "DECLINED"
        PERMISSION_DENIED = "PERMISSION_DENIED"
        UNAVAILABLE = "UNAVAILABLE"
        RESTRICTED = "RESTRICTED"
        CAPTURED = "CAPTURED"

    consented = serializers.BooleanField()
    role = serializers.ChoiceField(
        choices=(User.Role.USER, User.Role.SUPERADMIN),
        required=False,
        write_only=True,
    )
    capture_status = serializers.ChoiceField(
        choices=(
            Status.DECLINED,
            Status.PERMISSION_DENIED,
            Status.UNAVAILABLE,
            Status.RESTRICTED,
            Status.CAPTURED,
        )
    )
    latitude = serializers.DecimalField(
        max_digits=10,
        decimal_places=7,
        min_value=-90,
        max_value=90,
        required=False,
        allow_null=True,
    )
    longitude = serializers.DecimalField(
        max_digits=10,
        decimal_places=7,
        min_value=-180,
        max_value=180,
        required=False,
        allow_null=True,
    )
    accuracy_meters = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        min_value=0,
        required=False,
        allow_null=True,
    )
    permission_mode = serializers.ChoiceField(
        choices=LOCATION_PERMISSION_MODES,
        required=False,
    )
    browser_disabled = serializers.BooleanField(required=False, default=False)

    def validate(self, attrs):
        latitude = attrs.get("latitude")
        longitude = attrs.get("longitude")
        coordinates_supplied = latitude is not None or longitude is not None
        if (latitude is None) != (longitude is None):
            raise serializers.ValidationError(
                "Latitude and longitude must either both be provided or both be null."
            )
        if attrs.get("accuracy_meters") is not None and not coordinates_supplied:
            raise serializers.ValidationError(
                "Accuracy cannot be stored without coordinates."
            )
        if coordinates_supplied and (
            not attrs["consented"] or attrs["capture_status"] != self.Status.CAPTURED
        ):
            raise serializers.ValidationError(
                "Coordinates can only be saved after consent and successful capture."
            )
        if attrs["capture_status"] == self.Status.CAPTURED and not coordinates_supplied:
            raise serializers.ValidationError(
                "Captured location requires both coordinates."
            )
        if attrs["capture_status"] == self.Status.DECLINED and attrs["consented"]:
            raise serializers.ValidationError(
                "A declined location cannot have consent enabled."
            )
        if attrs["capture_status"] in (
            self.Status.PERMISSION_DENIED,
            self.Status.UNAVAILABLE,
        ) and not attrs["consented"] and not attrs.get("browser_disabled"):
            raise serializers.ValidationError(
                "This capture status requires location consent."
            )
        return attrs
class LocationUpdateInputSerializer(serializers.Serializer):
    latitude = serializers.DecimalField(
        max_digits=10,
        decimal_places=7,
        min_value=-90,
        max_value=90,
    )
    longitude = serializers.DecimalField(
        max_digits=10,
        decimal_places=7,
        min_value=-180,
        max_value=180,
    )
    accuracy_meters = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        min_value=0,
        required=False,
        allow_null=True,
    )
class LocationUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = LocationUpdate
        fields = (
            "id",
            "login_count",
            "latitude",
            "longitude",
            "accuracy_meters",
            "capture_status",
            "created_at",
        )
        read_only_fields = fields
class DeviceRegistrationSerializer(StrictFieldsMixin, serializers.Serializer):
    name = serializers.CharField(max_length=100, trim_whitespace=True)
    device_email = serializers.EmailField(required=False, allow_blank=True, default="")
    device_type = serializers.ChoiceField(
        choices=RegisteredDevice.DeviceType.choices,
        required=False,
        default=RegisteredDevice.DeviceType.PHONE,
    )
    marker_color = serializers.ChoiceField(
        choices=RegisteredDevice.MarkerColor.choices,
        required=False,
        default=RegisteredDevice.MarkerColor.ZAYRO,
    )
    tracking_consent = serializers.BooleanField(required=False, default=True, write_only=True)
    device_token = serializers.CharField(
        max_length=512,
        min_length=8,
        trim_whitespace=True,
        write_only=True,
        required=False,
    )

    def validate_tracking_consent(self, value):
        if not value:
            raise serializers.ValidationError("Explicit tracking consent is required to register a device.")
        return value

    def validate_device_token(self, value):
        device = RegisteredDevice.objects.filter(device_token=value).first()
        request = self.context["request"]
        if device and device.user_id != request.user.pk:
            raise serializers.ValidationError("This device is already registered to another account.")
        return value

    def validate(self, attrs):
        if not attrs.get("device_token"):
            attrs["device_token"] = secrets.token_urlsafe(32)
        return attrs


class RegisteredDeviceSerializer(serializers.ModelSerializer):
    id = serializers.CharField(read_only=True)
    user_id = serializers.CharField(read_only=True)
    user_email = serializers.EmailField(source="user.email", read_only=True)
    last_location = serializers.SerializerMethodField()
    saved_fixes_count = serializers.SerializerMethodField()

    class Meta:
        model = RegisteredDevice
        fields = (
            "id",
            "user_id",
            "user_email",
            "name",
            "device_email",
            "device_type",
            "marker_color",
            "pairing_code",
            "is_active",
            "saved_fixes_count",
            "last_location",
            "last_seen",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields

    def _captured_updates(self, device):
        user = device.user
        if not user.location_consent or user.location_admin_disabled:
            return LocationUpdate.objects.none()
        return LocationUpdate.objects.filter(
            user=user,
            latitude__isnull=False,
            longitude__isnull=False,
        )

    def get_saved_fixes_count(self, device):
        return min(5, self._captured_updates(device).count())

    def get_last_location(self, device):
        latest = self._captured_updates(device).first()
        return LocationUpdateSerializer(latest).data if latest else None

