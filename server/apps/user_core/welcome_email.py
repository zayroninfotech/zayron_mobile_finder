from datetime import timezone as datetime_timezone

from shared.email import send_transactional_email


def send_welcome_notification(user):
    """Send one welcome message when registration is first completed."""
    registered_at = user.last_login.astimezone(datetime_timezone.utc)
    timestamp = registered_at.strftime("%Y-%m-%d %H:%M UTC")
    return send_transactional_email(
        subject="Welcome to ZayroFinder",
        message=(
            f"Welcome {user.username},\n\n"
            f"Your account has been registered on ZayroFinder at {timestamp}.\n\n"
            "If this was not you, reset your password immediately. "
            "If you used Google sign-in, also review your Google account security."
        ),
        recipient_list=[user.email],
    )
