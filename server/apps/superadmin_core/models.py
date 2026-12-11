from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone

class AuditEventQuerySet(models.QuerySet):
    def update(self, **kwargs):
        raise ValidationError("Audit events are immutable.")

    def delete(self):
        raise ValidationError("Audit events are immutable.")


class AuditEventManager(models.Manager):
    def get_queryset(self):
        return AuditEventQuerySet(self.model, using=self._db)


class AuditEvent(models.Model):
    username_id = models.PositiveBigIntegerField(null=True, blank=True)
    username_role = models.CharField(max_length=16, blank=True)
    action = models.CharField(max_length=80)
    target_type = models.CharField(max_length=80, blank=True)
    target_id = models.CharField(max_length=80, blank=True)
    metadata = models.JSONField(default=dict)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(default=timezone.now, editable=False)

    objects = AuditEventManager()

    class Meta:
        ordering = ["-created_at", "-pk"]

    def save(self, *args, **kwargs):
        if self.pk and type(self).objects.filter(pk=self.pk).exists():
            raise ValidationError("Audit events are immutable.")
        return super().save(*args, **kwargs)

    def delete(self, *args, **kwargs):
        raise ValidationError("Audit events are immutable.")

    def __str__(self):
        return f"{self.action} at {self.created_at.isoformat()}"


class SystemMapConfiguration(models.Model):
    class Provider(models.TextChoices):
        LEAFLET = "leaflet", "OpenStreetMap (Leaflet)"
        GOOGLE = "google", "Google Maps"

    class KeyStatus(models.TextChoices):
        UNVERIFIED = "unverified", "Unverified"
        VERIFIED = "verified", "Verified"
        ERROR = "error", "Error"

    active_provider = models.CharField(
        max_length=16,
        choices=Provider.choices,
        default=Provider.LEAFLET,
    )
    google_api_key = models.CharField(max_length=128, blank=True, default="")
    google_key_status = models.CharField(
        max_length=16,
        choices=KeyStatus.choices,
        default=KeyStatus.UNVERIFIED,
    )
    google_status_message = models.CharField(max_length=255, blank=True, null=True)
    google_runtime_error = models.CharField(max_length=255, blank=True, null=True)
    updated_by_id = models.PositiveBigIntegerField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    @classmethod
    def get_solo(cls):
        config, _ = cls.objects.get_or_create(pk=1)
        return config

    def __str__(self):
        return f"MapConfig(provider={self.active_provider}, status={self.google_key_status})"
