import uuid

from django.conf import settings
from django.db import models


class TrackedDevice(models.Model):
    CLASSIFICATIONS = (
        ("tag", "Tag"),
        ("phone", "Phone"),
        ("laptop", "Laptop"),
        ("vehicle", "Vehicle"),
    )
    STATUSES = (
        ("online", "Online"),
        ("warning", "Warning"),
        ("offline", "Offline"),
    )

    device_uuid = models.UUIDField(default=uuid.uuid4, unique=True, db_index=True)
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="devices",
    )
    title = models.CharField(max_length=150)
    classification = models.CharField(max_length=16, choices=CLASSIFICATIONS)
    chip = models.CharField(max_length=100)
    asset_tag = models.CharField(max_length=100)
    pin_color = models.CharField(max_length=32)
    notification_email = models.EmailField()
    alert_phone = models.CharField(max_length=32, blank=True)
    consent_granted = models.BooleanField(default=False)
    consent_granted_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=16, choices=STATUSES, default="offline")
    battery_percent = models.PositiveSmallIntegerField(default=100)
    battery_health = models.CharField(max_length=32, default="Optimal")
    cycle_count = models.PositiveIntegerField(default=0)
    battery_temp_c = models.FloatField(default=28.0)
    power_source = models.CharField(max_length=32, default="Battery")
    voltage_text = models.CharField(max_length=32, default="3.85 V")
    is_playing_sound = models.BooleanField(default=False)
    is_locked = models.BooleanField(default=False)
    lost_mode = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class LocationPing(models.Model):
    device = models.ForeignKey(
        TrackedDevice,
        on_delete=models.CASCADE,
        related_name="pings",
    )
    latitude = models.FloatField()
    longitude = models.FloatField()
    accuracy_meters = models.FloatField()
    source = models.CharField(max_length=64, default="device_checkin")
    address_label = models.CharField(max_length=255, blank=True)
    elevation_meters = models.FloatField(null=True, blank=True)
    recorded_at = models.DateTimeField(auto_now_add=True, db_index=True)
