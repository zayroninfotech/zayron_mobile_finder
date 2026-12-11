import logging
import smtplib
from datetime import timedelta
from math import ceil

from django.db import transaction
from django.db.models import Count, Max, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.superadmin_core.audit import record_audit_event
from apps.superadmin_core.views.sa_dashboard_views import SuperAdminAPIView
from apps.user_core.email_otp import issue_email_otp
from apps.user_core.models import EmailOTP, User
from apps.user_core.serializers import LocationUpdateSerializer
from apps.user_core.views import account_payload
from shared.tokens import revoke_all_user_refresh_tokens


logger = logging.getLogger(__name__)
RESET_EMAIL_COOLDOWN = timedelta(minutes=10)


def _active_reset_cooldowns(users, now):
    cutoff = now - RESET_EMAIL_COOLDOWN
    rows = (
        EmailOTP.objects.filter(
            user__in=users,
            purpose=EmailOTP.Purpose.PASSWORD_RESET,
            created_at__gt=cutoff,
        )
        .values("user_id")
        .annotate(last_sent=Max("created_at"))
    )
    cooldowns = {}
    for row in rows:
        cooldown_until = row["last_sent"] + RESET_EMAIL_COOLDOWN
        remaining = max(0, ceil((cooldown_until - now).total_seconds()))
        if remaining > 0:
            cooldowns[row["user_id"]] = (cooldown_until, remaining)
    return cooldowns


class SuperAdminUserListView(SuperAdminAPIView):
    def get(self, request):
        try:
            page = max(1, int(request.query_params.get("page", "1")))
            limit = min(100, max(1, int(request.query_params.get("limit", "20"))))
        except ValueError as exc:
            from rest_framework.exceptions import ValidationError

            raise ValidationError({"page": "Page and limit must be integers."}) from exc
        query = request.query_params.get("search", "").strip()
        role_filter = request.query_params.get("role", "").strip().upper()
        status_filter = request.query_params.get("status", "").strip().lower()
        users = User.objects.annotate(device_count=Count("devices")).order_by("-date_joined", "-pk")
        if query:
            users = users.filter(
                Q(email__icontains=query)
                | Q(username__icontains=query)
                | Q(full_name__icontains=query)
                | Q(phone__icontains=query)
            )
        if role_filter in (User.Role.USER, User.Role.SUPERADMIN):
            users = users.filter(role=role_filter)
        if status_filter == "active":
            users = users.filter(is_active=True)
        elif status_filter == "suspended":
            users = users.filter(is_active=False)
        total = users.count()
        selected = list(users[(page - 1) * limit : page * limit])
        now = timezone.now()
        cooldowns = _active_reset_cooldowns(selected, now)
        rows = []
        for user in selected:
            cooldown_info = cooldowns.get(user.pk)
            rows.append(
                account_payload(user)
                | {
                    "is_active": user.is_active,
                    "device_count": user.device_count,
                    "password_reset_cooldown_until": (
                        cooldown_info[0].isoformat() if cooldown_info else None
                    ),
                    "password_reset_cooldown_seconds": (
                        cooldown_info[1] if cooldown_info else 0
                    ),
                }
            )
        return Response(
            {
                "success": True,
                "data": {
                    "users": rows,
                    "total": total,
                    "page": page,
                    "total_pages": (total + limit - 1) // limit,
                    "server_time": now.isoformat(),
                },
            }
        )


class SuperAdminUserDetailView(SuperAdminAPIView):
    def get(self, request, user_id):
        user = get_object_or_404(User, pk=user_id)
        return Response(
            {
                "success": True,
                "data": {
                    "user": account_payload(user)
                    | {
                        "is_active": user.is_active,
                        "date_joined": user.date_joined,
                        "location_admin_disabled": user.location_admin_disabled,
                        "device_count": user.devices.count(),
                        "recent_locations": LocationUpdateSerializer(
                            user.location_updates.all()[:5],
                            many=True,
                        ).data
                        if user.location_consent
                        and not user.location_admin_disabled
                        else [],
                    }
                },
            }
        )

    def patch(self, request, user_id):
        if "is_active" not in request.data:
            raise ValidationError({"is_active": "Provide the target account status."})
        raw_active = request.data.get("is_active")
        if not isinstance(raw_active, bool):
            raise ValidationError({"is_active": "Account active status must be a boolean."})
        with transaction.atomic():
            target = get_object_or_404(User.objects.select_for_update(), pk=user_id)
            if target.pk == request.user.pk and not raw_active:
                return Response(
                    {
                        "success": False,
                        "error": {
                            "code": "cannot_suspend_self",
                            "message": "You cannot suspend your own active operator session.",
                        },
                    },
                    status=status.HTTP_409_CONFLICT,
                )
            target.is_active = raw_active
            update_fields = ["is_active"]
            if not raw_active:
                target.auth_version += 1
                update_fields.append("auth_version")
                revoke_all_user_refresh_tokens(target)
            target.save(update_fields=update_fields)
            record_audit_event(
                request=request,
                action="superadmin.user.activated" if raw_active else "superadmin.user.suspended",
                username=request.user,
                target_type="user",
                target_id=target.pk,
                metadata={"target_email": target.email, "is_active": raw_active},
            )
        return Response(
            {
                "success": True,
                "data": {
                    "user": account_payload(target)
                    | {"is_active": target.is_active, "device_count": target.devices.count()}
                },
            }
        )


class SuperAdminUserPasswordResetView(SuperAdminAPIView):
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "password_reset"

    def post(self, request, user_id):
        user = get_object_or_404(User, pk=user_id, is_active=True)
        if user.role == User.Role.SUPERADMIN:
            return Response(
                {
                    "success": False,
                    "error": {
                        "code": "superadmin_reset_disabled",
                        "message": "Password reset emails cannot be sent to SuperAdmin accounts from User Management.",
                    },
                },
                status=status.HTTP_403_FORBIDDEN,
            )
        now = timezone.now()
        latest_otp = (
            EmailOTP.objects.filter(
                user=user,
                purpose=EmailOTP.Purpose.PASSWORD_RESET,
                created_at__gt=now - RESET_EMAIL_COOLDOWN,
            )
            .order_by("-created_at", "-pk")
            .first()
        )
        if latest_otp is not None:
            cooldown_until = latest_otp.created_at + RESET_EMAIL_COOLDOWN
            retry_after = max(1, ceil((cooldown_until - now).total_seconds()))
            return Response(
                {
                    "success": False,
                    "error": {
                        "code": "reset_email_cooldown",
                        "message": f"Password reset email already sent. Enable in {retry_after} second(s).",
                        "retry_after_seconds": retry_after,
                        "server_time": now.isoformat(),
                        "cooldown_until": cooldown_until.isoformat(),
                    },
                },
                status=status.HTTP_429_TOO_MANY_REQUESTS,
                headers={"Retry-After": str(retry_after)},
            )
        record_audit_event(
            request=request,
            action="superadmin.user_password_reset.requested",
            username=request.user,
            target_type="user",
            target_id=user.pk,
        )
        if not user.email_verified:
            return Response(
                {
                    "success": False,
                    "error": {
                        "code": "email_not_verified",
                        "message": "A reset code cannot be sent to an unverified email address.",
                    },
                },
                status=status.HTTP_409_CONFLICT,
            )
        try:
            issue_email_otp(user, EmailOTP.Purpose.PASSWORD_RESET)
        except (OSError, smtplib.SMTPException):
            logger.exception("Administrator-requested password reset email failed for user %s.", user.pk)
            return Response(
                {
                    "success": False,
                    "error": {
                        "code": "email_delivery_failed",
                        "message": "The reset email could not be sent. Please try again later.",
                    },
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )
        sent_at = timezone.now()
        cooldown_until = sent_at + RESET_EMAIL_COOLDOWN
        return Response(
            {
                "success": True,
                "data": {
                    "reset_email_sent": True,
                    "server_time": sent_at.isoformat(),
                    "cooldown_until": cooldown_until.isoformat(),
                    "cooldown_seconds": int(RESET_EMAIL_COOLDOWN.total_seconds()),
                },
            },
            status=status.HTTP_202_ACCEPTED,
        )
