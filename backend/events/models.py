"""Event publishing and host support records for Pune Scenes."""

from django.conf import settings
from django.core.validators import FileExtensionValidator, MinValueValidator
from django.db import models
from django.utils import timezone


class Event(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending verification'
        APPROVED = 'approved', 'Approved'
        REJECTED = 'rejected', 'Rejected'
        CHANGES_REQUESTED = 'changes_requested', 'Changes requested'

    host = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='hosted_events')
    title = models.CharField(max_length=180)
    description = models.TextField(max_length=5000)
    category = models.CharField(max_length=80, db_index=True)
    starts_at = models.DateTimeField(db_index=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    venue = models.CharField(max_length=180)
    area = models.CharField(max_length=120, db_index=True)
    address = models.CharField(max_length=300, blank=True)
    price = models.DecimalField(max_digits=9, decimal_places=2, validators=[MinValueValidator(0)])
    poster = models.ImageField(upload_to='event-posters/', blank=True, validators=[FileExtensionValidator(['jpg', 'jpeg', 'png', 'webp'])])
    registration_url = models.URLField(blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True)
    admin_remark = models.TextField(blank=True)
    submitted_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ('starts_at',)
        indexes = [
            models.Index(fields=['host', 'status'], name='evt_host_status_idx'),
            models.Index(fields=['status', 'starts_at'], name='evt_status_start_idx'),
        ]

    def __str__(self):
        return self.title

    @property
    def has_started(self):
        return self.starts_at <= timezone.now()


class SupportRequest(models.Model):
    class Status(models.TextChoices):
        OPEN = 'open', 'Open'
        IN_PROGRESS = 'in_progress', 'In progress'
        RESOLVED = 'resolved', 'Resolved'

    host = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='support_requests')
    event = models.ForeignKey(Event, null=True, blank=True, on_delete=models.SET_NULL, related_name='support_requests')
    subject = models.CharField(max_length=160)
    message = models.TextField(max_length=5000)
    admin_reply = models.TextField(blank=True)
    replied_at = models.DateTimeField(null=True, blank=True)
    reply_viewed_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=16, choices=Status.choices, default=Status.OPEN)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ('-created_at',)

    def __str__(self):
        return f'{self.subject} ({self.get_status_display()})'


class PushDevice(models.Model):
    """One browser's FCM registration token, owned by its signed-in account."""
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='push_devices')
    token = models.CharField(max_length=4096, unique=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'Push device for user {self.user_id}'


class Notification(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notifications')
    title = models.CharField(max_length=180)
    body = models.TextField()
    url = models.CharField(max_length=500, default='/')
    created_at = models.DateTimeField(auto_now_add=True)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ('-created_at',)
        indexes = [models.Index(fields=['user', '-created_at'], name='notif_user_created_idx')]

    def __str__(self):
        return f'{self.title} ({self.user_id})'


class EventLike(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='event_likes')
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name='likes')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['user', 'event'], name='unique_user_event_like')]


class EventReminder(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='event_reminders')
    event = models.ForeignKey(Event, on_delete=models.CASCADE, related_name='reminders')
    remind_at = models.DateTimeField(db_index=True)
    sent_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['user', 'event'], name='unique_user_event_reminder')]


class UserItinerary(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='itineraries')
    start_date = models.DateField()
    end_date = models.DateField()
    categories = models.JSONField(default=list, blank=True)
    availability = models.JSONField(default=dict)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ('-updated_at',)


class ItineraryEvent(models.Model):
    itinerary = models.ForeignKey(UserItinerary, on_delete=models.CASCADE, related_name='items')
    event = models.ForeignKey(Event, on_delete=models.PROTECT, related_name='itinerary_items')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=['itinerary', 'event'], name='unique_itinerary_event')]
        ordering = ('event__starts_at',)
