from django.shortcuts import get_object_or_404
from rest_framework.permissions import IsAuthenticated
from rest_framework.views import APIView

from common.api.responses import error_response, success_response

from .models import LocationPing, TrackedDevice
from .serializers import LocationPingSerializer, TrackedDeviceSerializer


class DeviceListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        devices = TrackedDevice.objects.filter(owner=request.user).prefetch_related("pings")
        return success_response(
            "Registered devices.",
            TrackedDeviceSerializer(devices, many=True).data,
        )

    def post(self, request):
        serializer = TrackedDeviceSerializer(
            data=request.data,
            context={"request": request},
        )
        if not serializer.is_valid():
            return error_response("Please correct the highlighted fields.", serializer.errors, 400)
        try:
            device = serializer.save()
        except Exception:
            return error_response(
                "Consent is required to enroll a device.",
                {"consent_granted": ["Explicit consent is required."]},
                400,
            )
        return success_response(
            "Device enrolled.",
            TrackedDeviceSerializer(device).data,
            201,
        )


class DeviceDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get_object(self, request, device_uuid):
        return get_object_or_404(
            TrackedDevice,
            device_uuid=device_uuid,
            owner=request.user,
        )

    def get(self, request, device_uuid):
        device = self.get_object(request, device_uuid)
        return success_response(
            "Device details.",
            TrackedDeviceSerializer(device).data,
        )

    def patch(self, request, device_uuid):
        device = self.get_object(request, device_uuid)
        allowed = {
            "is_playing_sound",
            "is_locked",
            "lost_mode",
        }
        updates = {key: value for key, value in request.data.items() if key in allowed}
        if not updates:
            return error_response("No supported device controls were provided.", 400)
        for key, value in updates.items():
            if not isinstance(value, bool):
                return error_response("Device controls must be boolean values.", {key: ["A boolean is required."]}, 400)
            setattr(device, key, value)
        device.save(update_fields=[*updates.keys(), "updated_at"])
        return success_response(
            "Device controls updated.",
            TrackedDeviceSerializer(device).data,
        )

    def delete(self, request, device_uuid):
        device = self.get_object(request, device_uuid)
        device.delete()
        return success_response("Device unpaired.", {"device_uuid": str(device_uuid)})


class LocationView(APIView):
    permission_classes = [IsAuthenticated]

    def get_device(self, request, device_uuid):
        return get_object_or_404(
            TrackedDevice,
            device_uuid=device_uuid,
            owner=request.user,
            consent_granted=True,
        )

    def get(self, request, device_uuid):
        device = self.get_device(request, device_uuid)
        pings = device.pings.order_by("-recorded_at")[:100]
        return success_response(
            "Location history.",
            LocationPingSerializer(pings, many=True).data,
        )

    def post(self, request, device_uuid):
        device = self.get_device(request, device_uuid)
        serializer = LocationPingSerializer(data=request.data)
        if not serializer.is_valid():
            return error_response("Please correct the highlighted fields.", serializer.errors, 400)
        ping = LocationPing.objects.create(device=device, **serializer.validated_data)
        return success_response(
            "Location ping recorded.",
            LocationPingSerializer(ping).data,
            201,
        )
