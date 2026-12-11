from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from rest_framework import serializers, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.superadmin_core.audit import record_audit_event
from apps.superadmin_core.map_key_security import validate_google_maps_api_key_format
from apps.superadmin_core.models import SystemMapConfiguration
from shared.authentication import (
    MultiRoleCookieJWTAuthentication,
    SuperAdminCookieJWTAuthentication,
)
from shared.permissions import SuperAdminRolePermission


def _serialize_admin_map_config(config: SystemMapConfiguration) -> dict:
    return {
        "activeProvider": config.active_provider,
        "customApiKey": config.google_api_key,
        "googleKeyStatus": config.google_key_status,
        "googleStatusMessage": config.google_status_message,
        "googleRuntimeError": config.google_runtime_error,
        "updatedAt": int(config.updated_at.timestamp() * 1000) if config.updated_at else 0,
    }


def _serialize_portal_map_config(config: SystemMapConfiguration) -> dict:
    google_ready = (
        config.active_provider == SystemMapConfiguration.Provider.GOOGLE
        and config.google_key_status == SystemMapConfiguration.KeyStatus.VERIFIED
        and not config.google_runtime_error
        and bool(config.google_api_key.strip())
    )
    if google_ready:
        try:
            validate_google_maps_api_key_format(config.google_api_key)
        except DjangoValidationError:
            google_ready = False

    return {
        "activeProvider": "google" if google_ready else "leaflet",
        "customApiKey": config.google_api_key if google_ready else "",
        "googleKeyStatus": config.google_key_status if google_ready else (
            SystemMapConfiguration.KeyStatus.ERROR
            if config.google_runtime_error
            else SystemMapConfiguration.KeyStatus.UNVERIFIED
        ),
        "googleStatusMessage": config.google_status_message,
        "googleRuntimeError": config.google_runtime_error,
        "updatedAt": int(config.updated_at.timestamp() * 1000) if config.updated_at else 0,
    }


class SuperAdminMapConfigSerializer(serializers.Serializer):
    activeProvider = serializers.ChoiceField(
        choices=SystemMapConfiguration.Provider.values,
        required=False,
    )
    customApiKey = serializers.CharField(
        max_length=128,
        required=False,
        allow_blank=True,
        trim_whitespace=True,
    )
    googleKeyStatus = serializers.ChoiceField(
        choices=SystemMapConfiguration.KeyStatus.values,
        required=False,
    )
    googleStatusMessage = serializers.CharField(
        max_length=255,
        required=False,
        allow_blank=True,
        allow_null=True,
    )
    googleRuntimeError = serializers.CharField(
        max_length=255,
        required=False,
        allow_blank=True,
        allow_null=True,
    )
    reset = serializers.BooleanField(required=False, default=False)


class MapRuntimeErrorSerializer(serializers.Serializer):
    message = serializers.CharField(max_length=255, required=True, trim_whitespace=True)


class SuperAdminMapConfigView(APIView):
    authentication_classes = [SuperAdminCookieJWTAuthentication]
    permission_classes = [IsAuthenticated, SuperAdminRolePermission]
    throttle_classes = [ScopedRateThrottle]

    def get_throttles(self):
        self.throttle_scope = (
            "map_config_read" if self.request.method in ("GET", "HEAD", "OPTIONS") else "map_config_write"
        )
        return super().get_throttles()

    def get(self, request):
        config = SystemMapConfiguration.get_solo()
        return Response({"success": True, "data": _serialize_admin_map_config(config)})

    def put(self, request):
        serializer = SuperAdminMapConfigSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        payload = serializer.validated_data

        with transaction.atomic():
            config = SystemMapConfiguration.objects.select_for_update().filter(pk=1).first()
            if config is None:
                config = SystemMapConfiguration.objects.create(pk=1)

            if payload.get("reset"):
                config.active_provider = SystemMapConfiguration.Provider.LEAFLET
                config.google_api_key = ""
                config.google_key_status = SystemMapConfiguration.KeyStatus.UNVERIFIED
                config.google_status_message = None
                config.google_runtime_error = None
                config.updated_by_id = request.user.pk
                config.save()
                record_audit_event(
                    request=request,
                    action="superadmin.map_config.reset",
                    username=request.user,
                    target_type="system_config",
                    target_id="map",
                )
                return Response({"success": True, "data": _serialize_admin_map_config(config)})

            next_key = (
                payload["customApiKey"].strip()
                if "customApiKey" in payload
                else config.google_api_key
            )
            next_provider = payload.get("activeProvider", config.active_provider)
            next_status = payload.get("googleKeyStatus", config.google_key_status)
            next_message = payload.get("googleStatusMessage", config.google_status_message)
            next_error = payload.get("googleRuntimeError", config.google_runtime_error)

            if next_key:
                try:
                    next_key = validate_google_maps_api_key_format(next_key)
                except DjangoValidationError as exc:
                    return Response(
                        {
                            "success": False,
                            "error": {
                                "code": "invalid_google_api_key",
                                "message": "; ".join(exc.messages),
                            },
                        },
                        status=status.HTTP_400_BAD_REQUEST,
                    )
            else:
                if next_provider == SystemMapConfiguration.Provider.GOOGLE:
                    return Response(
                        {
                            "success": False,
                            "error": {
                                "code": "missing_google_api_key",
                                "message": "Enter and verify a valid Google Maps API key before enabling Google Maps.",
                            },
                        },
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                next_status = SystemMapConfiguration.KeyStatus.UNVERIFIED
                next_error = None

            if next_provider == SystemMapConfiguration.Provider.GOOGLE and (
                next_status != SystemMapConfiguration.KeyStatus.VERIFIED or bool(next_error)
            ):
                return Response(
                    {
                        "success": False,
                        "error": {
                            "code": "unverified_google_api_key",
                            "message": "Google Maps can only be enabled after frontend key verification succeeds.",
                        },
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            config.active_provider = next_provider
            config.google_api_key = next_key
            config.google_key_status = next_status
            config.google_status_message = next_message or None
            config.google_runtime_error = next_error or None
            config.updated_by_id = request.user.pk
            config.save()

            record_audit_event(
                request=request,
                action="superadmin.map_config.updated",
                username=request.user,
                target_type="system_config",
                target_id="map",
                metadata={
                    "active_provider": config.active_provider,
                    "google_key_status": config.google_key_status,
                },
            )

        return Response({"success": True, "data": _serialize_admin_map_config(config)})

    def patch(self, request):
        return self.put(request)


class AuthenticatedMapConfigView(APIView):
    authentication_classes = [MultiRoleCookieJWTAuthentication]
    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "map_config_read"

    def get(self, request):
        config = SystemMapConfiguration.get_solo()
        return Response({"success": True, "data": _serialize_portal_map_config(config)})


class MapRuntimeErrorReportView(APIView):
    authentication_classes = [MultiRoleCookieJWTAuthentication]
    permission_classes = [IsAuthenticated]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "map_config_write"

    def post(self, request):
        serializer = MapRuntimeErrorSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        safe_message = serializer.validated_data["message"]

        with transaction.atomic():
            config = SystemMapConfiguration.objects.select_for_update().filter(pk=1).first()
            if config is None:
                config = SystemMapConfiguration.objects.create(pk=1)
            config.active_provider = SystemMapConfiguration.Provider.LEAFLET
            config.google_key_status = SystemMapConfiguration.KeyStatus.ERROR
            config.google_runtime_error = safe_message
            config.google_status_message = safe_message
            config.updated_by_id = request.user.pk
            config.save()

            record_audit_event(
                request=request,
                action="map_config.runtime_error_fallback",
                username=request.user,
                target_type="system_config",
                target_id="map",
                metadata={"reason": safe_message[:120]},
            )

        return Response({"success": True, "data": _serialize_portal_map_config(config)})
