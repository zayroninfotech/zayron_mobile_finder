from django.utils import timezone
from rest_framework import serializers

from .models import LocationPing, TrackedDevice


class LocationPingSerializer(serializers.ModelSerializer):
    class Meta:
        model = LocationPing
        fields = (
            "latitude",
            "longitude",
            "accuracy_meters",
            "source",
            "address_label",
            "elevation_meters",
            "recorded_at",
        )


class TrackedDeviceSerializer(serializers.ModelSerializer):
    latest_location = serializers.SerializerMethodField()

    class Meta:
        model = TrackedDevice
        fields = (
            "device_uuid",
            "title",
            "classification",
            "chip",
            "asset_tag",
            "pin_color",
            "notification_email",
            "alert_phone",
            "consent_granted",
            "consent_granted_at",
            "status",
            "battery_percent",
            "battery_health",
            "cycle_count",
            "battery_temp_c",
            "power_source",
            "voltage_text",
            "is_playing_sound",
            "is_locked",
            "lost_mode",
            "latest_location",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "device_uuid",
            "consent_granted_at",
            "created_at",
            "updated_at",
            "latest_location",
        )

    def get_latest_location(self, obj):
        ping = obj.pings.order_by("-recorded_at").first()
        return LocationPingSerializer(ping).data if ping else None

    def validate_title(self, value):
        if not value.strip():
            raise serializers.ValidationError("A device title is required.")
        return value.strip()

    def validate_asset_tag(self, value):
        if not value.strip():
            raise serializers.ValidationError("An asset tag is required.")
        return value.strip()

    def validate_consent_granted(self, value):
        if value is not True:
            raise serializers.ValidationError(
                "Explicit consent is required to enroll a device."
            )
        return value

    def create(self, validated_data):
        consent = validated_data.get("consent_granted", False)
        if not consent:
            raise serializers.ValidationError(
                {"consent_granted": "Explicit consent is required to enroll a device."}
            )
        validated_data["consent_granted_at"] = timezone.now()
        validated_data["owner"] = self.context["request"].user
        return super().create(validated_data)
