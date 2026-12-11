from django.shortcuts import get_object_or_404
from django.db import transaction
from rest_framework import status
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle

from apps.superadmin_core.audit import record_audit_event
from apps.superadmin_core.serializers import LocationOverrideSerializer
from apps.superadmin_core.views.sa_dashboard_views import SuperAdminAPIView
from apps.user_core.models import LocationUpdate, User
from apps.user_core.serializers import LocationUpdateSerializer


class SuperAdminLiveLocationsView(SuperAdminAPIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "live_location"

    def get(self, request):
        try:
            page = max(1, int(request.query_params.get("page", "1")))
            limit = min(100, max(1, int(request.query_params.get("limit", "50"))))
            user_id = request.query_params.get("user_id")
        except ValueError as exc:
            from rest_framework.exceptions import ValidationError

            raise ValidationError({"page": "Page and limit must be integers."}) from exc

        users = User.objects.order_by("pk")
        if user_id:
            if not user_id.isdigit():
                from rest_framework.exceptions import ValidationError

                raise ValidationError({"user_id": "User ID must be an integer."})
            users = users.filter(pk=int(user_id))
        total = users.count()
        selected_users = users[(page - 1) * limit : page * limit]
        user_rows = []
        locations = []
        for user in selected_users:
            updates = LocationUpdate.objects.filter(user=user)[:5]
            visible_updates = (
                updates
                if user.location_consent and not user.location_admin_disabled
                else LocationUpdate.objects.none()
            )
            serialized_updates = LocationUpdateSerializer(visible_updates, many=True).data
            user_rows.append(
                {
                    "user_id": str(user.pk),
                    "full_name": user.full_name,
                    "username": user.username,
                    "role": user.role,
                    "location_consent": user.location_consent,
                    "admin_disabled": user.location_admin_disabled,
                    "locations": serialized_updates,
                }
            )
            locations.extend(
                {
                    **location,
                    "user_id": str(user.pk),
                    "user_name": user.full_name,
                    "user_role": user.role,
                    "admin_disabled": user.location_admin_disabled,
                }
                for location in serialized_updates
            )

        record_audit_event(
            request=request,
            action="superadmin.live_locations.viewed",
            username=request.user,
            metadata={
                "page": page,
                "limit": limit,
                "user_filter_supplied": bool(user_id),
                "returned_users": len(user_rows),
            },
        )
        return Response(
            {
                "success": True,
                "data": {
                    "users": user_rows,
                    "locations": locations,
                    "total": total,
                    "page": page,
                    "limit": limit,
                },
            }
        )

    def delete(self, request):
        user_id = request.query_params.get("user_id")
        target = request.user
        if user_id:
            if not user_id.isdigit():
                from rest_framework.exceptions import ValidationError

                raise ValidationError({"user_id": "User ID must be an integer."})
            target = get_object_or_404(User, pk=int(user_id))
        with transaction.atomic():
            cleared_count, _ = LocationUpdate.objects.filter(user=target).delete()
            record_audit_event(
                request=request,
                action="superadmin.location_history.cleared",
                username=request.user,
                target_type="user",
                target_id=target.pk,
                metadata={"cleared_count": cleared_count, "target_email": target.email},
            )
        return Response({"success": True, "data": {"cleared": cleared_count}})


class SuperAdminLiveLocationOverrideView(SuperAdminAPIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "live_location_override"

    def patch(self, request, user_id):
        target = get_object_or_404(User, pk=user_id)
        serializer = LocationOverrideSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        admin_disabled = serializer.validated_data["admin_disabled"]

        with transaction.atomic():
            target = User.objects.select_for_update().get(pk=target.pk)
            target.location_admin_disabled = admin_disabled
            target.save(update_fields=["location_admin_disabled"])
            record_audit_event(
                request=request,
                action="superadmin.live_location.policy_changed",
                username=request.user,
                target_type="user",
                target_id=target.pk,
                metadata={
                    "admin_disabled": admin_disabled,
                    "reason": serializer.validated_data["reason"],
                },
            )

        return Response(
            {
                "success": True,
                "data": {
                    "user_id": str(target.pk),
                    "location_consent": target.location_consent,
                    "admin_disabled": target.location_admin_disabled,
                    "sharing_enabled": target.location_consent
                    and not target.location_admin_disabled,
                },
            },
            status=status.HTTP_200_OK,
        )
