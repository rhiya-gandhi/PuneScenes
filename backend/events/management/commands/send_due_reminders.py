"""Send due Viewer event reminders; schedule this command to run every minute."""

from django.core.management.base import BaseCommand
from django.conf import settings
from django.utils import timezone
from events.models import Event, EventReminder
from events.push import notify_user
import logging

logger = logging.getLogger(__name__)


class Command(BaseCommand):
    help = 'Deliver due reminders for liked, approved upcoming events.'

    def handle(self, *args, **options):
        if not settings.FIREBASE_PROJECT_ID or not settings.FIREBASE_ADMIN_CREDENTIALS:
            self.stdout.write('FCM credentials are not configured; no reminders were sent.')
            return
        now = timezone.now()
        logger.info('[REMINDER] Reminder execution started.')
        reminders = EventReminder.objects.filter(
            sent_at__isnull=True,
            remind_at__lte=now,
            event__status=Event.Status.APPROVED,
            event__starts_at__gt=now,
        ).filter(user__push_devices__isnull=False).select_related('user', 'event').distinct()
        delivered = 0
        for reminder in reminders.iterator(chunk_size=200):
            # sent_at records FCM acceptance, not delivery to the device.
            sent = notify_user(
                reminder.user,
                'Your Pune event reminder',
                f'{reminder.event.title} starts at {timezone.localtime(reminder.event.starts_at).strftime("%b %d, %I:%M %p")}.',
                f'/events/{reminder.event_id}',
                persist_inbox=False,
            )
            if sent:
                reminder.sent_at = now
                reminder.save(update_fields=['sent_at'])
                delivered += 1
                logger.info('[REMINDER] FCM accepted reminder for user %s, event %s.', reminder.user_id, reminder.event_id)
            else:
                logger.warning('[REMINDER] No FCM acceptance for user %s, event %s; it will retry.', reminder.user_id, reminder.event_id)
        self.stdout.write(self.style.SUCCESS(f'FCM accepted {delivered} reminder(s).'))
