from django.db.models import Q
from django.db.models import Prefetch
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from apps.superadmin_core.audit import record_audit_event
from apps.superadmin_core.views.sa_dashboard_views import (
    SuperAdminAPIView,
    build_dashboard_snapshot_data,
)
from apps.user_core.models import LocationUpdate, RegisteredDevice
from apps.user_core.serializers import RegisteredDeviceSerializer


def build_superadmin_devices_payload(query=""):
    devices = RegisteredDevice.objects.select_related("user").prefetch_related(
        Prefetch(
            "user__location_updates",
            queryset=LocationUpdate.objects.filter(
                latitude__isnull=False,
                longitude__isnull=False,
            ).order_by("-created_at")[:1],
            to_attr="latest_location",
        )
    )
    if query:
        filters = Q(name__icontains=query) | Q(user__email__icontains=query) | Q(
            user__username__icontains=query
        )
        if query.isdigit():
            filters |= Q(pk=int(query))
        devices = devices.filter(filters)
    total = devices.count()
    selected_devices = list(devices[:100])
    serialized = RegisteredDeviceSerializer(selected_devices, many=True).data
    rows = [
        {
            **device,
            "user_email": selected_devices[index].user.email,
            "last_location": (
                {
                    "id": str(location.pk),
                    "login_count": location.login_count,
                    "latitude": str(location.latitude),
                    "longitude": str(location.longitude),
                    "accuracy_meters": (
                        str(location.accuracy_meters)
                        if location.accuracy_meters is not None
                        else None
                    ),
                    "created_at": location.created_at,
                    "capture_status": location.capture_status,
                }
                if selected_devices[index].user.location_consent
                and not selected_devices[index].user.location_admin_disabled
                and (
                    location := selected_devices[index].user.latest_location[0]
                    if selected_devices[index].user.latest_location
                    else None
                )
                else None
            ),
        }
        for index, device in enumerate(serialized)
    ]
    return rows, total


class SuperAdminDeviceListView(SuperAdminAPIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "device_lookup"

    def get(self, request):
        query = request.query_params.get("q", "").strip()
        rows, total = build_superadmin_devices_payload(query)
        record_audit_event(
            request=request,
            action="superadmin.devices.searched",
            username=request.user,
            metadata={"query_supplied": bool(query), "result_count": total},
        )
        return Response(
            {
                "success": True,
                "data": {"devices": rows, "total": total, "truncated": total > len(rows)},
            }
        )


class SuperAdminRefreshSnapshotView(SuperAdminAPIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "device_lookup"

    def get(self, request):
        rows, total = build_superadmin_devices_payload()
        record_audit_event(
            request=request,
            action="superadmin.snapshot.refreshed",
            username=request.user,
            metadata={"result_count": total},
        )
        snapshot_data = build_dashboard_snapshot_data()
        return Response(
            {
                "success": True,
                "data": {
                    **snapshot_data,
                    "devices": rows,
                    "total": total,
                    "truncated": total > len(rows),
                },
            }
        )
