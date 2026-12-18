"""Small FCM sender shared by event review signals and scheduled reminders."""

import logging
import os
from functools import lru_cache

from .models import Notification, PushDevice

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


def send_to_users(users, title, body, url='/', persist_inbox=True):
    """Persist an inbox notification and send it to the users' registered browsers."""
    recipients = list(users.values_list('id', flat=True)) if hasattr(users, 'values_list') else [
        user.pk for user in users
    ]
    recipients = list(dict.fromkeys(recipients))
    if not recipients:
        return 0

    if persist_inbox:
        try:
            Notification.objects.bulk_create([
                Notification(user_id=user_id, title=title, body=body, url=url)
                for user_id in recipients
            ])
        except Exception:
            logger.exception('Could not save an in-app notification.')

    app = _firebase_app()
    if app is None:
        logger.info('Skipped push message because Firebase Admin credentials are not configured.')
        return 0
    tokens = list(PushDevice.objects.filter(user_id__in=recipients).values_list('token', flat=True).distinct())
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
                data={'title': title, 'body': body, 'url': url},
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
    try:
        return send_to_users(get_user_model().objects.filter(role=role, is_active=True), title, body, url)
    except Exception:
        logger.exception('Could not send role notification; the main workflow will continue.')
        return 0


def notify_user(user, title, body, url='/', persist_inbox=True):
    try:
        return send_to_users([user], title, body, url, persist_inbox=persist_inbox)
    except Exception:
        logger.exception('Could not send user notification; the main workflow will continue.')
        return 0
