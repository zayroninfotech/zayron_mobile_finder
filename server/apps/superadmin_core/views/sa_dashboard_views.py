from math import ceil

from django.db.models import Q
from django.utils import timezone
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.user_core.models import LocationUpdate, RegisteredDevice, User
from apps.superadmin_core.audit import record_audit_event
from apps.superadmin_core.models import AuditEvent
from shared.authentication import SuperAdminCookieJWTAuthentication
from shared.permissions import SuperAdminRolePermission


def _serialize_audit_events(events):
    event_list = list(events)
    username_ids = {event.username_id for event in event_list if event.username_id}
    users_by_id = User.objects.in_bulk(username_ids) if username_ids else {}
    rows = []
    for event in event_list:
        username_obj = users_by_id.get(event.username_id) if event.username_id else None
        rows.append(
            {
                "id": str(event.pk),
                "type": event.action,
                "action": event.action,
                "username_id": str(event.username_id) if event.username_id else None,
                "username_role": event.username_role,
                "username_email": username_obj.email if username_obj else None,
                "username_full_name": username_obj.full_name if username_obj else None,
                "target_type": event.target_type,
                "target_id": event.target_id or None,
                "metadata": event.metadata or {},
                "ip_address": event.ip_address,
                "timestamp": event.created_at,
            }
        )
    return rows


class SuperAdminAPIView(APIView):
    authentication_classes = [SuperAdminCookieJWTAuthentication]
    permission_classes = [IsAuthenticated, SuperAdminRolePermission]


def build_dashboard_snapshot_data():
    users = User.objects.filter(role=User.Role.USER)
    superadmins = User.objects.filter(role=User.Role.SUPERADMIN, is_active=True)
    locations = LocationUpdate.objects.filter(
        user__location_consent=True,
        user__location_admin_disabled=False,
        latitude__isnull=False,
        longitude__isnull=False,
    )
    recent_activity = _serialize_audit_events(AuditEvent.objects.all()[:10])
    return {
        "stats": {
            "total_users": users.count(),
            "active_users": users.filter(is_active=True).count(),
            "total_superadmins": superadmins.count(),
            "phone_verified_users": users.filter(phone_verified=True).count(),
            "phone_unverified_users": users.filter(phone_verified=False).count(),
            "total_devices": RegisteredDevice.objects.count(),
            "active_devices": RegisteredDevice.objects.filter(is_active=True).count(),
            "total_locations": locations.count(),
            "locations_today": locations.filter(
                created_at__date=timezone.localdate()
            ).count(),
            "total_audit_events": AuditEvent.objects.count(),
        },
        "recent_activity": recent_activity,
    }


class SuperAdminDashboardView(SuperAdminAPIView):
    def get(self, request):
        return Response({"success": True, "data": build_dashboard_snapshot_data()})


def _filter_audit_events(request):
    action_filter = request.query_params.get("action", "").strip()
    status_filter = request.query_params.get("status", "").strip().upper()
    query = request.query_params.get("q", "").strip()

    queryset = AuditEvent.objects.all()
    if action_filter and action_filter != "all":
        queryset = queryset.filter(action=action_filter)
    if status_filter == "OFFLINE":
        queryset = queryset.filter(
            Q(action="user.device.ring.requested") | Q(metadata__status="OFFLINE")
        )
    elif status_filter == "SUCCESS":
        queryset = queryset.exclude(action="user.device.ring.requested").exclude(
            Q(metadata__has_key="status") & Q(metadata__status="OFFLINE")
        )
    if query:
        matching_username_ids = list(
            User.objects.filter(
                Q(email__icontains=query)
                | Q(username__icontains=query)
                | Q(full_name__icontains=query)
            ).values_list("pk", flat=True)[:200]
        )
        queryset = queryset.filter(
            Q(action__icontains=query)
            | Q(target_type__icontains=query)
            | Q(target_id__icontains=query)
            | Q(username_id__in=matching_username_ids)
        )
    return queryset


class SuperAdminAuditLogListView(SuperAdminAPIView):
    def get(self, request):
        try:
            page = max(1, int(request.query_params.get("page", "1")))
            limit = min(100, max(1, int(request.query_params.get("limit", "20"))))
        except ValueError as exc:
            raise ValidationError({"page": "Page and limit must be integers."}) from exc

        queryset = _filter_audit_events(request)
        total = queryset.count()
        total_pages = max(1, ceil(total / limit)) if total else 1
        page = min(page, total_pages)
        start = (page - 1) * limit
        events = _serialize_audit_events(queryset[start : start + limit])
        return Response(
            {
                "success": True,
                "data": {
                    "events": events,
                    "total": total,
                    "page": page,
                    "limit": limit,
                    "total_pages": total_pages,
                },
            }
        )


class SuperAdminAuditLogExportView(SuperAdminAPIView):
    def get(self, request):
        queryset = _filter_audit_events(request)
        events = _serialize_audit_events(queryset)
        record_audit_event(
            request=request,
            action="superadmin.audit_logs.exported",
            username=request.user,
            metadata={"exported_count": len(events)},
        )
        return Response(
            {
                "success": True,
                "data": {
                    "events": events,
                    "total": len(events),
                },
            }
        )
