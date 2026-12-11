from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone

from apps.devices.models import TrackedDevice


class Command(BaseCommand):
    help = "Seed an idempotent verified demo fleet"

    def handle(self, *args, **options):
        User = get_user_model()
        user, _ = User.objects.get_or_create(
            username="demo@zayrofinder.local",
            defaults={
                "email": "demo@zayrofinder.local",
                "first_name": "ZayroFinder Demo",
                "is_active": True,
            },
        )
        if not user.has_usable_password():
            user.set_password("Demo-Password-123!")
            user.save(update_fields=["password"])

        demo_devices = (
            ("Demo Laptop", "laptop", "ZF-ASSET-DEMO-LT"),
            ("Demo Phone", "phone", "ZF-ASSET-DEMO-PH"),
            ("Demo Tag", "tag", "ZF-ASSET-DEMO-TG"),
        )
        for title, classification, asset_tag in demo_devices:
            device, created = TrackedDevice.objects.get_or_create(
                owner=user,
                asset_tag=asset_tag,
                defaults={
                    "title": title,
                    "classification": classification,
                    "chip": "Demo",
                    "pin_color": "Indigo",
                    "notification_email": "demo@zayrofinder.local",
                    "consent_granted": True,
                    "consent_granted_at": timezone.now(),
                    "status": "online",
                },
            )
            device.pings.all().delete()
        self.stdout.write(self.style.SUCCESS("Demo fleet seeded."))
