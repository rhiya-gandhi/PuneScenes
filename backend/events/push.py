"""Small FCM sender shared by event review signals and scheduled reminders."""

import logging
import os
from functools import lru_cache

from .models import PushDevice

logger = logging.getLogger(__name__)


@lru_cache(maxsize=1)
def _firebase_app():
    credentials_path = os.getenv('FIREBASE_ADMIN_CREDENTIALS', '')
    project_id = os.getenv('FIREBASE_PROJECT_ID', '')
    if not credentials_path or not project_id:
        return None
    try:
        import firebase_admin
        from firebase_admin import credentials
        try:
            return firebase_admin.get_app()
        except ValueError:
            return firebase_admin.initialize_app(credentials.Certificate(credentials_path), {'projectId': project_id})
    except Exception:
        logger.exception('FCM initialization failed; push notifications are disabled.')
        return None


def send_to_users(users, title, body, url='/'):
    """Send a notification to all registered browsers for the supplied user queryset."""
    app = _firebase_app()
    if app is None:
        logger.info('Skipped push message because Firebase Admin credentials are not configured.')
        return 0
    tokens = list(PushDevice.objects.filter(user__in=users).values_list('token', flat=True).distinct())
    if not tokens:
        return 0
    from firebase_admin import messaging
    sent = 0
    # FCM multicast accepts registration tokens, in batches of at most 500.
    for start in range(0, len(tokens), 500):
        batch = tokens[start:start + 500]
        try:
            result = messaging.send_each_for_multicast(messaging.MulticastMessage(
                tokens=batch,
                notification=messaging.Notification(title=title, body=body),
                data={'url': url},
                webpush=messaging.WebpushConfig(fcm_options=messaging.WebpushFCMOptions(link=f"{os.getenv('PUBLIC_APP_URL', 'http://localhost:5173').rstrip('/')}{url}")),
            ), app=app)
            sent += result.success_count
            stale = [batch[index] for index, response in enumerate(result.responses)
                     if not response.success and getattr(response.exception, 'code', '') in ('messaging/registration-token-not-registered', 'messaging/invalid-registration-token')]
            if stale:
                PushDevice.objects.filter(token__in=stale).delete()
        except Exception:
            logger.exception('FCM send failed for a notification batch.')
    return sent


def notify_role(role, title, body, url='/'):
    from django.contrib.auth import get_user_model
    return send_to_users(get_user_model().objects.filter(role=role, is_active=True), title, body, url)


def notify_user(user, title, body, url='/'):
    return send_to_users([user], title, body, url)
