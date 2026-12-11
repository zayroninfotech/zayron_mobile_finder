from rest_framework import serializers

from apps.user_core.serializers import StrictFieldsMixin

class LocationOverrideSerializer(StrictFieldsMixin, serializers.Serializer):
    admin_disabled = serializers.BooleanField()
    reason = serializers.CharField(min_length=10, max_length=500, trim_whitespace=True)
