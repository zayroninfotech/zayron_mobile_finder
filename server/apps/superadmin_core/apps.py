import os
import sys

from django.apps import AppConfig
from django.db.models.signals import post_migrate


def _auto_seed_permanent_superadmin(sender, **kwargs):
    if (
        "test" in sys.argv
        or "pytest" in sys.modules
        or os.environ.get("ZAYROFINDER_SKIP_AUTO_SEED_SUPERADMIN") == "1"
    ):
        return
    from apps.user_core.permanent_superadmin import ensure_permanent_superadmin

    ensure_permanent_superadmin(only_when_no_superadmin=True)


class SuperAdminCoreConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.superadmin_core"

    def ready(self):
        post_migrate.connect(_auto_seed_permanent_superadmin, sender=self)
