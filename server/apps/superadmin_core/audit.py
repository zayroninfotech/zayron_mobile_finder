from apps.superadmin_core.models import AuditEvent

def record_audit_event(
    *,
    request,
    action,
    username=None,
    target_type="",
    target_id="",
    metadata=None,
):
    remote_address = request.META.get("REMOTE_ADDR")
    return AuditEvent.objects.create(
        username_id=username.pk if username else None,
        username_role=username.role if username else "",
        action=action,
        target_type=target_type,
        target_id=str(target_id) if target_id else "",
        metadata=metadata or {},
        ip_address=remote_address or None,
    )
